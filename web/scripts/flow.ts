// End-to-end Conclave flow: one council of three signers, one proposal that passes and pays,
// one proposal that fails and pays nothing. Every step is a real transaction.
//
//   Local (cleartext FHEVM stack from `npx hardhat node` in contracts/):
//     node scripts/flow.ts --network localhost
//   BSC testnet (real FHE, Zama relayer):
//     node scripts/flow.ts --network bscTestnet
//
// On BSC testnet the keys come from CONCLAVE_SECRETS (a testnet-only env file kept outside
// the repo). The script records every tx hash in src/data/replay.<network>.json, which
// the app's Replay mode reads.
import { readFileSync, writeFileSync, existsSync, appendFileSync } from "node:fs";
import {
  createPublicClient,
  createWalletClient,
  http,
  parseEther,
  formatEther,
  type Abi,
  type Address,
  type Chain,
  type Hex,
} from "viem";
import { privateKeyToAccount, generatePrivateKey } from "viem/accounts";
import { bscTestnet as bscTestnetViem, hardhat as hardhatViem } from "viem/chains";
import { ZamaSDK, cleartext } from "@zama-fhe/sdk";
import { createConfig } from "@zama-fhe/sdk/viem";
import { node } from "@zama-fhe/sdk/node";
import { bscTestnet as bscTestnetFhe, hardhat as hardhatFhe } from "@zama-fhe/sdk/chains";
import * as conclave from "../src/lib/chain/client.ts";

const networkName = process.argv.includes("--network") ? process.argv[process.argv.indexOf("--network") + 1] : "localhost";
if (networkName !== "localhost" && networkName !== "bscTestnet") throw new Error(`Unknown network ${networkName}`);
const isLocal = networkName === "localhost";

const ARTIFACTS = new URL("../../contracts/artifacts/contracts/", import.meta.url);
const artifact = (path: string) => JSON.parse(readFileSync(new URL(path, ARTIFACTS), "utf8")) as { abi: Abi; bytecode: Hex };

// Zama protocol registry, BNB_CONFIDENTIAL_USDC_MOCK. See docs/RESEARCH.md.
const CUSDC_MOCK_BSC_TESTNET: Address = "0xbD875FBC6048461f703691793049Da082CeF9e78";
const USDC_MOCK_BSC_TESTNET: Address = "0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC"; // cUSDCMock.underlying()

// Hardhat's well-known development keys (public, local chain only).
const HARDHAT_KEYS: Hex[] = [
  "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80",
  "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d",
  "0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a",
  "0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6",
];

function loadSecrets(): Record<string, string> {
  const file = process.env.CONCLAVE_SECRETS;
  if (!file || !existsSync(file)) throw new Error("Set CONCLAVE_SECRETS to the testnet-only env file.");
  const out: Record<string, string> = {};
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) out[m[1]] = m[2].trim();
  }
  // Signer and recipient keys are made once and kept in the same file, never printed.
  for (const k of ["TESTNET_SIGNER_B_KEY", "TESTNET_SIGNER_C_KEY", "TESTNET_RECIPIENT_KEY"]) {
    if (!out[k]) {
      out[k] = generatePrivateKey();
      appendFileSync(file, `${k}=${out[k]}\n`);
    }
  }
  return out;
}

const chain: Chain = isLocal ? hardhatViem : bscTestnetViem;
const rpcUrl = isLocal ? "http://127.0.0.1:8545" : (process.env.BSC_TESTNET_RPC_URL ?? bscTestnetFhe.network);
const publicClient = createPublicClient({ chain, transport: http(rpcUrl) });

const secrets = isLocal ? undefined : loadSecrets();
const keys: Hex[] = isLocal
  ? HARDHAT_KEYS
  : [secrets!.TESTNET_DEPLOYER_KEY, secrets!.TESTNET_SIGNER_B_KEY, secrets!.TESTNET_SIGNER_C_KEY, secrets!.TESTNET_RECIPIENT_KEY].map(
      (k) => k as Hex,
    );
const [ana, ben, chen, recipient] = keys.map((k) => privateKeyToAccount(k));

function ctxFor(account: ReturnType<typeof privateKeyToAccount>): conclave.Ctx {
  const walletClient = createWalletClient({ account, chain, transport: http(rpcUrl) });
  const fheChain = isLocal ? hardhatFhe : { ...bscTestnetFhe, network: rpcUrl };
  const config = createConfig({
    chains: [fheChain],
    publicClient: publicClient as never,
    walletClient: walletClient as never,
    relayers: { [fheChain.id]: isLocal ? cleartext() : node() } as never,
    telemetry: "off",
  });
  return { publicClient: publicClient as never, walletClient: walletClient as never, sdk: new ZamaSDK(config) };
}

const ctx = { ana: ctxFor(ana), ben: ctxFor(ben), chen: ctxFor(chen) };
const log: { step: string; hash: Hex; from: Address }[] = [];
const record = (step: string, hash: Hex, from: Address) => {
  log.push({ step, hash, from });
  console.log(`${step.padEnd(34)} ${hash}`);
};

async function deploy(path: string, args: unknown[]) {
  const a = artifact(path);
  const hash = await ctx.ana.walletClient.deployContract({ abi: a.abi, bytecode: a.bytecode, args } as never);
  const r = await publicClient.waitForTransactionReceipt({ hash });
  if (!r.contractAddress) throw new Error(`deploy ${path} failed`);
  return { address: r.contractAddress, hash };
}

async function write(c: conclave.Ctx, address: Address, abi: Abi, functionName: string, args: unknown[], value?: bigint) {
  const hash = await c.walletClient.writeContract({ address, abi, functionName, args, value } as never);
  const r = await publicClient.waitForTransactionReceipt({ hash });
  if (r.status !== "success") throw new Error(`${functionName} reverted (${hash})`);
  return hash;
}

async function waitPastDeadline(address: Address, id: bigint) {
  const p = await conclave.readProposal(publicClient as never, address, id);
  if (isLocal) {
    await publicClient.request({ method: "evm_increaseTime" as never, params: [3700] as never });
    await publicClient.request({ method: "evm_mine" as never, params: [] as never });
    return;
  }
  for (;;) {
    const block = await publicClient.getBlock();
    if (block.timestamp > p.deadline) return;
    const left = Number(p.deadline - block.timestamp);
    console.log(`  waiting ${left}s for the voting deadline`);
    await new Promise((r) => setTimeout(r, Math.min(left + 3, 20) * 1000));
  }
}

async function main() {
  const balance = await publicClient.getBalance({ address: ana.address });
  console.log(`Network ${networkName}, deployer ${ana.address}, ${formatEther(balance)} BNB`);

  // 1. Token and factory.
  let token: Address;
  let factory: Address;
  if (isLocal) {
    const usdc = await deploy("test/TestConfidentialToken.sol/TestUSDC.json", []);
    const cusdc = await deploy("test/TestConfidentialToken.sol/TestConfidentialUSDC.json", [usdc.address]);
    token = cusdc.address;
    const f = await deploy("ConclaveFactory.sol/ConclaveFactory.json", [token]);
    factory = f.address;
    record("deploy ConclaveFactory", f.hash, ana.address);
    // Fund Ana with test cUSDC: mint, approve, wrap.
    const usdcAbi = artifact("test/TestConfidentialToken.sol/TestUSDC.json").abi;
    const cusdcAbi = artifact("test/TestConfidentialToken.sol/TestConfidentialUSDC.json").abi;
    await write(ctx.ana, usdc.address, usdcAbi, "mint", [ana.address, 100_000_000_000n]);
    await write(ctx.ana, usdc.address, usdcAbi, "approve", [token, 100_000_000_000n]);
    await write(ctx.ana, token, cusdcAbi, "wrap", [ana.address, 100_000_000_000n]);
  } else {
    token = CUSDC_MOCK_BSC_TESTNET;
    const deployments = new URL("../../contracts/deployments/bscTestnet.json", import.meta.url);
    if (existsSync(deployments)) {
      factory = JSON.parse(readFileSync(deployments, "utf8")).factory;
      console.log(`Using ConclaveFactory ${factory}`);
    } else {
      const f = await deploy("ConclaveFactory.sol/ConclaveFactory.json", [token]);
      factory = f.address;
      record("deploy ConclaveFactory", f.hash, ana.address);
    }
    // Gas for the other two signers.
    for (const s of [ben, chen]) {
      const have = await publicClient.getBalance({ address: s.address });
      if (have < parseEther("0.005")) {
        const hash = await ctx.ana.walletClient.sendTransaction({ to: s.address, value: parseEther("0.01") } as never);
        await publicClient.waitForTransactionReceipt({ hash });
      }
    }
    // Test cUSDC for Ana: Zama's USDCMock has an open mint; wrap it 1:1 into cUSDCMock.
    // Wrapping is public: the wrapped amount shows on chain. Payments after that are sealed.
    const mockAbi = [
      { type: "function", name: "mint", stateMutability: "nonpayable", inputs: [{ name: "to", type: "address" }, { name: "amount", type: "uint256" }], outputs: [] },
      { type: "function", name: "approve", stateMutability: "nonpayable", inputs: [{ name: "spender", type: "address" }, { name: "amount", type: "uint256" }], outputs: [{ name: "", type: "bool" }] },
      { type: "function", name: "wrap", stateMutability: "nonpayable", inputs: [{ name: "to", type: "address" }, { name: "amount", type: "uint256" }], outputs: [] },
    ] as const satisfies Abi;
    await write(ctx.ana, USDC_MOCK_BSC_TESTNET, mockAbi, "mint", [ana.address, 100_000_000n]);
    await write(ctx.ana, USDC_MOCK_BSC_TESTNET, mockAbi, "approve", [token, 100_000_000n]);
    await write(ctx.ana, token, mockAbi, "wrap", [ana.address, 100_000_000n]);
  }

  // 2. Council: Ana, Ben, Chen. Two of three must approve.
  const created = await conclave.createConclave(ctx.ana, factory, [ana.address, ben.address, chen.address], 2, "Demo treasury");
  record("create council (2 of 3)", created.hash, ana.address);
  const council = created.address;

  // 3. Fund the treasury with an encrypted transfer.
  const fund = 50_000_000n; // 50 cUSDC
  const enc = await ctx.ana.sdk.encrypt({ values: [{ type: "euint64", value: fund }], contractAddress: token, userAddress: ana.address });
  const tokenAbi = [
    {
      type: "function",
      name: "confidentialTransfer",
      stateMutability: "nonpayable",
      inputs: [
        { name: "to", type: "address" },
        { name: "encryptedAmount", type: "bytes32" },
        { name: "inputProof", type: "bytes" },
      ],
      outputs: [{ name: "", type: "bytes32" }],
    },
  ] as const satisfies Abi;
  record("fund treasury (amount sealed)", await write(ctx.ana, token, tokenAbi, "confidentialTransfer", [council, enc.encryptedValues[0], enc.inputProof]), ana.address);

  const period = isLocal ? 3600 : 75;

  // 4. Proposal 1: 12.5 cUSDC. Ana and Ben approve, Chen rejects. Passes and pays.
  // Proposal 1 gets a one-day window; it closes early because every signer votes.
  const p1 = await conclave.propose(ctx.ana, council, { to: recipient.address, amount: 12_500_000n, memo: "Design work, invoice 12", votingPeriodSeconds: isLocal ? period : 86_400 });
  record("propose #1", p1.hash, ana.address);
  record("vote #1 (Ana, sealed)", (await conclave.vote(ctx.ana, council, p1.id, true)).hash, ana.address);
  record("vote #1 (Ben, sealed)", (await conclave.vote(ctx.ben, council, p1.id, true)).hash, ben.address);
  record("vote #1 (Chen, sealed)", (await conclave.vote(ctx.chen, council, p1.id, false)).hash, chen.address);
  // All three signers voted, so #1 can be counted now, well before its one-day deadline.
  record(`close #${p1.id} (all voted)`, (await conclave.close(ctx.chen, council, p1.id)).hash, chen.address);
  const fin1 = await conclave.finalize(ctx.chen, council, p1.id);
  record(`finalize #${p1.id} (${fin1.passed ? "passed" : "rejected"})`, fin1.hash, chen.address);

  // 5. Proposal 2: 30 cUSDC. Only Ana approves, Ben rejects, Chen does not vote. Fails, pays nothing.
  const p2 = await conclave.propose(ctx.ben, council, { to: recipient.address, amount: 30_000_000n, memo: "Conference booth", votingPeriodSeconds: period });
  record("propose #2", p2.hash, ben.address);
  record("vote #2 (Ana, sealed)", (await conclave.vote(ctx.ana, council, p2.id, true)).hash, ana.address);
  record("vote #2 (Ben, sealed)", (await conclave.vote(ctx.ben, council, p2.id, false)).hash, ben.address);

  // A signer can read back their own vote, and nobody else's.
  const myVote = await conclave.myVoteHandle(publicClient as never, council, p1.id, chen.address);
  const mine = await conclave.decryptForMe(ctx.chen, [{ handle: myVote, contract: council }]);
  console.log(`  Chen reads own vote on #1: ${mine[myVote] ? "approve" : "reject"}`);

  // 6. #2: Chen never votes, so counting waits for the deadline. Then finalize with the KMS-signed result.
  await waitPastDeadline(council, p2.id);
  record(`close #${p2.id} (deadline passed)`, (await conclave.close(ctx.chen, council, p2.id)).hash, chen.address);
  const fin2 = await conclave.finalize(ctx.chen, council, p2.id);
  record(`finalize #${p2.id} (${fin2.passed ? "passed" : "rejected"})`, fin2.hash, chen.address);

  // 7. What each signer can see afterwards.
  const r1 = await conclave.readProposal(publicClient as never, council, p1.id);
  const r2 = await conclave.readProposal(publicClient as never, council, p2.id);
  const amounts = await conclave.decryptForMe(ctx.ana, [
    { handle: r1.amountHandle, contract: council },
    { handle: r1.transferredHandle, contract: council },
  ]);
  const treasury = await conclave.revealBalance(ctx.ana, council, token);
  console.log(`  #1 ${r1.stage}, amount ${amounts[r1.amountHandle]}, moved ${amounts[r1.transferredHandle]}`);
  console.log(`  #2 ${r2.stage}`);
  console.log(`  treasury balance seen by Ana: ${treasury}`);

  const expectOk = r1.stage === "executed" && r2.stage === "rejected" && treasury === fund - 12_500_000n;
  if (!expectOk) throw new Error("Unexpected end state");

  const out = {
    network: networkName,
    chainId: chain.id,
    token,
    factory,
    council,
    signers: { ana: ana.address, ben: ben.address, chen: chen.address },
    recipient: recipient.address,
    threshold: 2,
    proposals: [
      { id: Number(p1.id), memo: "Design work, invoice 12", result: "passed" },
      { id: Number(p2.id), memo: "Conference booth", result: "rejected" },
    ],
    // What signer Ana decrypted after the run (6 decimals). Never shown to non-signers on chain.
    signerView: {
      funded: fund.toString(),
      proposal1Amount: String(amounts[r1.amountHandle]),
      proposal1Moved: String(amounts[r1.transferredHandle]),
      treasuryAfter: String(treasury),
    },
    txs: log,
    recordedAt: new Date().toISOString(),
  };
  const file = new URL(`../src/data/replay.${networkName}.json`, import.meta.url);
  writeFileSync(file, JSON.stringify(out, null, 2) + "\n");
  console.log(`OK. Wrote ${file.pathname}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
