import { expect } from "chai";
import { network } from "hardhat";

const { ethers, fhevm, networkHelpers } = await network.create();

const HOUR = 3600n;
const ACL_ADDRESS = "0x50157CFfD6bBFA2DECe204a89ec419c23ef5755D"; // local mock ACL from ZamaConfig
const KMS_VERIFIER_ADDRESS = "0x901F8942346f7AB3a01F6D7613119Bca447Bb030"; // local mock KMS verifier
// The KMS verifier rejects a signature that does not match the handle and cleartext it is checked against.
const kmsErrors = new ethers.Contract(KMS_VERIFIER_ADDRESS, ["error KMSInvalidSigner(address invalidSigner)"]);
const aclAbi = [
  "function isAllowed(bytes32 handle, address account) view returns (bool)",
  "function isAllowedForDecryption(bytes32 handle) view returns (bool)",
];

enum Stage {
  None,
  Voting,
  Decrypting,
  Executed,
  Rejected,
}

async function deployFixture() {
  const [deployer, alice, bob, carol, dave, recipient, outsider] = await ethers.getSigners();

  const usdc = await ethers.deployContract("TestUSDC");
  const cusdc = await ethers.deployContract("TestConfidentialUSDC", [await usdc.getAddress()]);
  const factory = await ethers.deployContract("ConclaveFactory", [await cusdc.getAddress()]);
  const acl = new ethers.Contract(ACL_ADDRESS, aclAbi, deployer);

  return { deployer, alice, bob, carol, dave, recipient, outsider, usdc, cusdc, factory, acl };
}

async function createConclave(
  ctx: Awaited<ReturnType<typeof deployFixture>>,
  signers: string[],
  threshold: number,
  fundAmount = 1_000_000_000n, // 1,000 cUSDC (6 decimals)
) {
  const tx = await ctx.factory.create(signers, threshold, "Test council");
  const receipt = await tx.wait();
  const log = receipt!.logs
    .map((l) => {
      try {
        return ctx.factory.interface.parseLog(l);
      } catch {
        return null;
      }
    })
    .find((l) => l?.name === "Created");
  const conclave = await ethers.getContractAt("Conclave", log!.args.conclave);
  const conclaveAddress = await conclave.getAddress();

  if (fundAmount > 0n) {
    // Fund: mint test USDC, wrap it into the confidential token, send it to the treasury encrypted.
    const funder = ctx.deployer;
    await (await ctx.usdc.mint(funder.address, fundAmount)).wait();
    await (await ctx.usdc.connect(funder).approve(await ctx.cusdc.getAddress(), fundAmount)).wait();
    await (await ctx.cusdc.connect(funder).wrap(funder.address, fundAmount)).wait();
    const enc = await fhevm.helpers.encryptUint64({
      value: fundAmount,
      contractAddress: await ctx.cusdc.getAddress(),
      userAddress: funder.address,
    });
    await (
      await ctx.cusdc
        .connect(funder)
        ["confidentialTransfer(address,bytes32,bytes)"](conclaveAddress, enc.externalEuint64, enc.inputProof)
    ).wait();
  }

  return { conclave, conclaveAddress };
}

async function propose(
  conclave: any,
  conclaveAddress: string,
  proposer: any,
  to: string,
  amount: bigint,
  votingPeriod = HOUR,
) {
  const enc = await fhevm.helpers.encryptUint64({ value: amount, contractAddress: conclaveAddress, userAddress: proposer.address });
  await (await conclave.connect(proposer).propose(to, enc.externalEuint64, enc.inputProof, "Pay invoice #12", votingPeriod)).wait();
  return await conclave.proposalCount();
}

async function castVote(conclave: any, conclaveAddress: string, signer: any, id: bigint, approve: boolean) {
  const enc = await fhevm.helpers.encryptBool({ value: approve, contractAddress: conclaveAddress, userAddress: signer.address });
  return conclave.connect(signer).vote(id, enc.externalEbool, enc.inputProof);
}

async function closeAndDecrypt(conclave: any, id: bigint) {
  await networkHelpers.time.increase(HOUR + 1n);
  await (await conclave.close(id)).wait();
  const p = await conclave.getProposal(id);
  return fhevm.helpers.decryptPublicBoolWithSignatures({ ebool: p.passed });
}

async function balanceOf(ctx: Awaited<ReturnType<typeof deployFixture>>, account: any) {
  const handle = await ctx.cusdc.confidentialBalanceOf(account.address);
  if (handle === ethers.ZeroHash) return 0n;
  return fhevm.helpers.decryptUint64({ euint64: handle, contractAddress: await ctx.cusdc.getAddress(), userAddress: account.address });
}

describe("ConclaveFactory", function () {
  it("creates a council and indexes it by signer", async function () {
    const ctx = await networkHelpers.loadFixture(deployFixture);
    const { conclaveAddress, conclave } = await createConclave(ctx, [ctx.alice.address, ctx.bob.address, ctx.carol.address], 2, 0n);
    expect(await ctx.factory.conclaveCount()).to.eq(1n);
    expect(await ctx.factory.conclavesOf(ctx.bob.address)).to.deep.eq([conclaveAddress]);
    expect(await conclave.threshold()).to.eq(2n);
    expect(await conclave.signers()).to.deep.eq([ctx.alice.address, ctx.bob.address, ctx.carol.address]);
  });

  it("rejects fewer than 2 or more than 7 signers", async function () {
    const ctx = await networkHelpers.loadFixture(deployFixture);
    const C = await ethers.getContractFactory("Conclave");
    const eight = (await ethers.getSigners()).slice(0, 8).map((s) => s.address);
    await expect(ctx.factory.create([ctx.alice.address], 1, "x")).to.be.revertedWithCustomError(C, "InvalidSignerCount");
    await expect(ctx.factory.create(eight, 2, "x")).to.be.revertedWithCustomError(C, "InvalidSignerCount");
  });

  it("rejects duplicate or zero signers and a threshold outside 1..n", async function () {
    const ctx = await networkHelpers.loadFixture(deployFixture);
    const C = await ethers.getContractFactory("Conclave");
    await expect(ctx.factory.create([ctx.alice.address, ctx.alice.address], 1, "x")).to.be.revertedWithCustomError(C, "DuplicateSigner");
    await expect(ctx.factory.create([ctx.alice.address, ethers.ZeroAddress], 1, "x")).to.be.revertedWithCustomError(C, "InvalidSigner");
    await expect(ctx.factory.create([ctx.alice.address, ctx.bob.address], 0, "x")).to.be.revertedWithCustomError(C, "InvalidThreshold");
    await expect(ctx.factory.create([ctx.alice.address, ctx.bob.address], 3, "x")).to.be.revertedWithCustomError(C, "InvalidThreshold");
  });
});

describe("Conclave", function () {
  describe("access and timing", function () {
    it("rejects a non-signer proposing, voting or reading the balance", async function () {
      const ctx = await networkHelpers.loadFixture(deployFixture);
      const { conclave, conclaveAddress } = await createConclave(ctx, [ctx.alice.address, ctx.bob.address, ctx.carol.address], 2);
      const enc = await fhevm.helpers.encryptUint64({ value: 5n, contractAddress: conclaveAddress, userAddress: ctx.outsider.address });
      await expect(
        conclave.connect(ctx.outsider).propose(ctx.recipient.address, enc.externalEuint64, enc.inputProof, "", HOUR),
      ).to.be.revertedWithCustomError(conclave, "NotSigner");

      const id = await propose(conclave, conclaveAddress, ctx.alice, ctx.recipient.address, 5n);
      await expect(castVote(conclave, conclaveAddress, ctx.outsider, id, true)).to.be.revertedWithCustomError(conclave, "NotSigner");
      await expect(conclave.connect(ctx.outsider).shareBalance()).to.be.revertedWithCustomError(conclave, "NotSigner");
    });

    it("rejects a second vote from the same signer", async function () {
      const ctx = await networkHelpers.loadFixture(deployFixture);
      const { conclave, conclaveAddress } = await createConclave(ctx, [ctx.alice.address, ctx.bob.address, ctx.carol.address], 2);
      const id = await propose(conclave, conclaveAddress, ctx.alice, ctx.recipient.address, 5n);
      await (await castVote(conclave, conclaveAddress, ctx.bob, id, true)).wait();
      await expect(castVote(conclave, conclaveAddress, ctx.bob, id, false)).to.be.revertedWithCustomError(conclave, "AlreadyVoted");
    });

    it("rejects a vote after the deadline", async function () {
      const ctx = await networkHelpers.loadFixture(deployFixture);
      const { conclave, conclaveAddress } = await createConclave(ctx, [ctx.alice.address, ctx.bob.address, ctx.carol.address], 2);
      const id = await propose(conclave, conclaveAddress, ctx.alice, ctx.recipient.address, 5n);
      await networkHelpers.time.increase(HOUR + 1n);
      await expect(castVote(conclave, conclaveAddress, ctx.bob, id, true)).to.be.revertedWithCustomError(conclave, "VotingEnded");
    });

    it("rejects closing before the deadline while a signer has not voted", async function () {
      const ctx = await networkHelpers.loadFixture(deployFixture);
      const { conclave, conclaveAddress } = await createConclave(ctx, [ctx.alice.address, ctx.bob.address, ctx.carol.address], 2);
      const id = await propose(conclave, conclaveAddress, ctx.alice, ctx.recipient.address, 5n);
      await expect(conclave.close(id)).to.be.revertedWithCustomError(conclave, "VotingStillOpen");
      await (await castVote(conclave, conclaveAddress, ctx.alice, id, true)).wait();
      await (await castVote(conclave, conclaveAddress, ctx.bob, id, true)).wait();
      // Two of three approvals already meet the threshold, but Carol can still vote, so counting stays closed.
      await expect(conclave.close(id)).to.be.revertedWithCustomError(conclave, "VotingStillOpen");
    });

    it("lets anyone close before the deadline once every signer voted, and only once", async function () {
      const ctx = await networkHelpers.loadFixture(deployFixture);
      const { conclave, conclaveAddress } = await createConclave(ctx, [ctx.alice.address, ctx.bob.address], 2);
      const id = await propose(conclave, conclaveAddress, ctx.alice, ctx.recipient.address, 5n);
      await (await castVote(conclave, conclaveAddress, ctx.alice, id, true)).wait();
      await (await castVote(conclave, conclaveAddress, ctx.bob, id, true)).wait();
      await expect(conclave.connect(ctx.outsider).close(id)).to.emit(conclave, "Closed");
      expect((await conclave.getProposal(id)).stage).to.eq(Stage.Decrypting);
      await expect(conclave.close(id)).to.be.revertedWithCustomError(conclave, "WrongStage");
      expect(await fhevm.helpers.decryptPublicBool({ ebool: (await conclave.getProposal(id)).passed })).to.eq(true);
    });

    it("rejects a voting period outside 1 minute to 30 days and a zero recipient", async function () {
      const ctx = await networkHelpers.loadFixture(deployFixture);
      const { conclave, conclaveAddress } = await createConclave(ctx, [ctx.alice.address, ctx.bob.address], 1, 0n);
      const enc = await fhevm.helpers.encryptUint64({ value: 5n, contractAddress: conclaveAddress, userAddress: ctx.alice.address });
      await expect(
        conclave.connect(ctx.alice).propose(ctx.recipient.address, enc.externalEuint64, enc.inputProof, "", 59n),
      ).to.be.revertedWithCustomError(conclave, "InvalidVotingPeriod");
      await expect(
        conclave.connect(ctx.alice).propose(ethers.ZeroAddress, enc.externalEuint64, enc.inputProof, "", HOUR),
      ).to.be.revertedWithCustomError(conclave, "InvalidRecipient");
    });

    it("rejects finalize before close", async function () {
      const ctx = await networkHelpers.loadFixture(deployFixture);
      const { conclave, conclaveAddress } = await createConclave(ctx, [ctx.alice.address, ctx.bob.address], 1);
      const id = await propose(conclave, conclaveAddress, ctx.alice, ctx.recipient.address, 5n);
      await expect(conclave.finalize(id, "0x", "0x")).to.be.revertedWithCustomError(conclave, "WrongStage");
    });
  });

  describe("tally and settlement", function () {
    it("passes with threshold 1 and pays the recipient", async function () {
      const ctx = await networkHelpers.loadFixture(deployFixture);
      const { conclave, conclaveAddress } = await createConclave(ctx, [ctx.alice.address, ctx.bob.address, ctx.carol.address], 1);
      const id = await propose(conclave, conclaveAddress, ctx.alice, ctx.recipient.address, 250_000_000n);
      await (await castVote(conclave, conclaveAddress, ctx.bob, id, true)).wait();
      await (await castVote(conclave, conclaveAddress, ctx.carol, id, false)).wait();

      const { clearValue, checkSignaturesArgs } = await closeAndDecrypt(conclave, id);
      expect(clearValue).to.eq(true);
      await expect(conclave.finalize(id, checkSignaturesArgs.abiEncodedCleartexts, checkSignaturesArgs.decryptionProof))
        .to.emit(conclave, "Finalized")
        .withArgs(id, true);

      expect((await conclave.getProposal(id)).stage).to.eq(Stage.Executed);
      expect(await balanceOf(ctx, ctx.recipient)).to.eq(250_000_000n);
    });

    it("needs all n approvals when threshold is n", async function () {
      const ctx = await networkHelpers.loadFixture(deployFixture);
      const signers = [ctx.alice, ctx.bob, ctx.carol];
      const { conclave, conclaveAddress } = await createConclave(ctx, signers.map((s) => s.address), 3);

      const a = await propose(conclave, conclaveAddress, ctx.alice, ctx.recipient.address, 10n);
      for (const s of signers) await (await castVote(conclave, conclaveAddress, s, a, true)).wait();
      const b = await propose(conclave, conclaveAddress, ctx.alice, ctx.recipient.address, 10n);
      await (await castVote(conclave, conclaveAddress, ctx.alice, b, true)).wait();
      await (await castVote(conclave, conclaveAddress, ctx.bob, b, true)).wait();
      await (await castVote(conclave, conclaveAddress, ctx.carol, b, false)).wait();

      await networkHelpers.time.increase(HOUR + 1n);
      await (await conclave.close(a)).wait();
      await (await conclave.close(b)).wait();
      const pa = await fhevm.helpers.decryptPublicBool({ ebool: (await conclave.getProposal(a)).passed });
      const pb = await fhevm.helpers.decryptPublicBool({ ebool: (await conclave.getProposal(b)).passed });
      expect(pa).to.eq(true);
      expect(pb).to.eq(false);
    });

    it("rejects when everyone votes Reject and pays nothing", async function () {
      const ctx = await networkHelpers.loadFixture(deployFixture);
      const { conclave, conclaveAddress } = await createConclave(ctx, [ctx.alice.address, ctx.bob.address, ctx.carol.address], 2);
      const id = await propose(conclave, conclaveAddress, ctx.alice, ctx.recipient.address, 100n);
      for (const s of [ctx.alice, ctx.bob, ctx.carol]) await (await castVote(conclave, conclaveAddress, s, id, false)).wait();

      const { clearValue, checkSignaturesArgs } = await closeAndDecrypt(conclave, id);
      expect(clearValue).to.eq(false);
      await expect(conclave.finalize(id, checkSignaturesArgs.abiEncodedCleartexts, checkSignaturesArgs.decryptionProof))
        .to.emit(conclave, "Finalized")
        .withArgs(id, false);
      expect((await conclave.getProposal(id)).stage).to.eq(Stage.Rejected);
      expect(await balanceOf(ctx, ctx.recipient)).to.eq(0n);
    });

    it("counts signers who never voted as Reject", async function () {
      const ctx = await networkHelpers.loadFixture(deployFixture);
      const { conclave, conclaveAddress } = await createConclave(ctx, [ctx.alice.address, ctx.bob.address, ctx.carol.address], 2);
      const id = await propose(conclave, conclaveAddress, ctx.alice, ctx.recipient.address, 100n);
      await (await castVote(conclave, conclaveAddress, ctx.alice, id, true)).wait();
      const { clearValue } = await closeAndDecrypt(conclave, id);
      expect(clearValue).to.eq(false);
    });

    it("rejects a proof that belongs to another proposal", async function () {
      const ctx = await networkHelpers.loadFixture(deployFixture);
      const { conclave, conclaveAddress } = await createConclave(ctx, [ctx.alice.address, ctx.bob.address], 1);
      const a = await propose(conclave, conclaveAddress, ctx.alice, ctx.recipient.address, 10n);
      const b = await propose(conclave, conclaveAddress, ctx.alice, ctx.recipient.address, 10n);
      await (await castVote(conclave, conclaveAddress, ctx.alice, a, false)).wait();
      await (await castVote(conclave, conclaveAddress, ctx.alice, b, true)).wait();
      await networkHelpers.time.increase(HOUR + 1n);
      await (await conclave.close(a)).wait();
      await (await conclave.close(b)).wait();

      const proofB = await fhevm.helpers.decryptPublicBoolWithSignatures({ ebool: (await conclave.getProposal(b)).passed });
      expect(proofB.clearValue).to.eq(true);
      await expect(
        conclave.finalize(a, proofB.checkSignaturesArgs.abiEncodedCleartexts, proofB.checkSignaturesArgs.decryptionProof),
      ).to.be.revertedWithCustomError(kmsErrors, "KMSInvalidSigner");
      expect((await conclave.getProposal(a)).stage).to.eq(Stage.Decrypting);
    });

    it("rejects a tampered result with a valid-looking proof", async function () {
      const ctx = await networkHelpers.loadFixture(deployFixture);
      const { conclave, conclaveAddress } = await createConclave(ctx, [ctx.alice.address, ctx.bob.address], 1);
      const id = await propose(conclave, conclaveAddress, ctx.alice, ctx.recipient.address, 10n);
      await (await castVote(conclave, conclaveAddress, ctx.alice, id, false)).wait();
      const { clearValue, checkSignaturesArgs } = await closeAndDecrypt(conclave, id);
      expect(clearValue).to.eq(false);
      const forged = ethers.AbiCoder.defaultAbiCoder().encode(["bool"], [true]);
      await expect(conclave.finalize(id, forged, checkSignaturesArgs.decryptionProof)).to.be.revertedWithCustomError(
        kmsErrors,
        "KMSInvalidSigner",
      );
      await expect(conclave.finalize(id, checkSignaturesArgs.abiEncodedCleartexts, "0x")).to.revert(ethers);
      expect(await balanceOf(ctx, ctx.recipient)).to.eq(0n);
    });

    it("rejects finalizing twice", async function () {
      const ctx = await networkHelpers.loadFixture(deployFixture);
      const { conclave, conclaveAddress } = await createConclave(ctx, [ctx.alice.address, ctx.bob.address], 1);
      const id = await propose(conclave, conclaveAddress, ctx.alice, ctx.recipient.address, 40n);
      await (await castVote(conclave, conclaveAddress, ctx.bob, id, true)).wait();
      const { checkSignaturesArgs } = await closeAndDecrypt(conclave, id);
      await (await conclave.finalize(id, checkSignaturesArgs.abiEncodedCleartexts, checkSignaturesArgs.decryptionProof)).wait();
      await expect(
        conclave.finalize(id, checkSignaturesArgs.abiEncodedCleartexts, checkSignaturesArgs.decryptionProof),
      ).to.be.revertedWithCustomError(conclave, "WrongStage");
      expect(await balanceOf(ctx, ctx.recipient)).to.eq(40n);
    });

    it("moves zero, without reverting, when the treasury cannot cover a passed payment", async function () {
      const ctx = await networkHelpers.loadFixture(deployFixture);
      const { conclave, conclaveAddress } = await createConclave(ctx, [ctx.alice.address, ctx.bob.address], 1, 100n);
      const id = await propose(conclave, conclaveAddress, ctx.alice, ctx.recipient.address, 101n);
      await (await castVote(conclave, conclaveAddress, ctx.alice, id, true)).wait();
      const { checkSignaturesArgs } = await closeAndDecrypt(conclave, id);
      await (await conclave.finalize(id, checkSignaturesArgs.abiEncodedCleartexts, checkSignaturesArgs.decryptionProof)).wait();

      const p = await conclave.getProposal(id);
      expect(p.stage).to.eq(Stage.Executed);
      const transferred = await fhevm.helpers.decryptUint64({ euint64: p.transferred, contractAddress: conclaveAddress, userAddress: ctx.alice.address });
      expect(transferred).to.eq(0n);
      expect(await balanceOf(ctx, ctx.recipient)).to.eq(0n);
    });
  });

  describe("who can decrypt what", function () {
    it("never lets anyone decrypt the tally, signers included", async function () {
      const ctx = await networkHelpers.loadFixture(deployFixture);
      const signers = [ctx.alice, ctx.bob, ctx.carol];
      const { conclave, conclaveAddress } = await createConclave(ctx, signers.map((s) => s.address), 2);
      const id = await propose(conclave, conclaveAddress, ctx.alice, ctx.recipient.address, 10n);
      for (const s of signers) await (await castVote(conclave, conclaveAddress, s, id, true)).wait();
      await networkHelpers.time.increase(HOUR + 1n);
      await (await conclave.close(id)).wait();

      const tally = await conclave.tallyHandle(id);
      for (const account of [...signers, ctx.recipient, ctx.outsider, ctx.deployer]) {
        expect(await ctx.acl.isAllowed(tally, account.address)).to.eq(false);
      }
      expect(await ctx.acl.isAllowedForDecryption(tally)).to.eq(false);
      await expect(
        fhevm.helpers.decryptUint8({ euint8: tally, contractAddress: conclaveAddress, userAddress: ctx.alice.address }),
      ).to.be.rejected;

      // Only the pass/fail bit is public.
      expect(await ctx.acl.isAllowedForDecryption((await conclave.getProposal(id)).passed)).to.eq(true);
    });

    it("lets only the contract and signers decrypt the amount", async function () {
      const ctx = await networkHelpers.loadFixture(deployFixture);
      const signers = [ctx.alice, ctx.bob, ctx.carol];
      const { conclave, conclaveAddress } = await createConclave(ctx, signers.map((s) => s.address), 2);
      const id = await propose(conclave, conclaveAddress, ctx.alice, ctx.recipient.address, 77n);
      const { amount } = await conclave.getProposal(id);

      for (const s of signers) {
        expect(await ctx.acl.isAllowed(amount, s.address)).to.eq(true);
      }
      expect(await ctx.acl.isAllowed(amount, conclaveAddress)).to.eq(true);
      for (const account of [ctx.recipient, ctx.outsider, ctx.deployer]) {
        expect(await ctx.acl.isAllowed(amount, account.address)).to.eq(false);
      }
      expect(await ctx.acl.isAllowedForDecryption(amount)).to.eq(false);
      expect(
        await fhevm.helpers.decryptUint64({ euint64: amount, contractAddress: conclaveAddress, userAddress: ctx.bob.address }),
      ).to.eq(77n);
      await expect(
        fhevm.helpers.decryptUint64({ euint64: amount, contractAddress: conclaveAddress, userAddress: ctx.outsider.address }),
      ).to.be.rejected;
    });

    it("lets a signer read back only their own vote", async function () {
      const ctx = await networkHelpers.loadFixture(deployFixture);
      const { conclave, conclaveAddress } = await createConclave(ctx, [ctx.alice.address, ctx.bob.address, ctx.carol.address], 2);
      const id = await propose(conclave, conclaveAddress, ctx.alice, ctx.recipient.address, 10n);
      await (await castVote(conclave, conclaveAddress, ctx.bob, id, false)).wait();
      const bobVote = await conclave.voteOf(id, ctx.bob.address);

      expect(await fhevm.helpers.decryptBool({ ebool: bobVote, contractAddress: conclaveAddress, userAddress: ctx.bob.address })).to.eq(false);
      for (const account of [ctx.alice, ctx.carol, ctx.recipient, ctx.outsider]) {
        expect(await ctx.acl.isAllowed(bobVote, account.address)).to.eq(false);
      }
      expect(await ctx.acl.isAllowedForDecryption(bobVote)).to.eq(false);
    });

    it("shares the treasury balance with a signer on request", async function () {
      const ctx = await networkHelpers.loadFixture(deployFixture);
      const { conclave, conclaveAddress } = await createConclave(ctx, [ctx.alice.address, ctx.bob.address], 2, 500n);
      await (await conclave.connect(ctx.bob).shareBalance()).wait();
      const handle = await ctx.cusdc.confidentialBalanceOf(conclaveAddress);
      expect(
        await fhevm.helpers.decryptUint64({ euint64: handle, contractAddress: await ctx.cusdc.getAddress(), userAddress: ctx.bob.address }),
      ).to.eq(500n);
      expect(await ctx.acl.isAllowed(handle, ctx.outsider.address)).to.eq(false);
    });
  });
});
