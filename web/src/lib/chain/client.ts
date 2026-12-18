// Thin client for the Conclave contracts. Used by Live mode in the browser and by the
// flow script in Node, so both send exactly the same transactions.
//
// Encryption and decryption go through @zama-fhe/sdk. Nothing here ever sees a vote
// in the clear except the voter's own browser before it is encrypted.
import type { Account, Address, Chain, Hex, PublicClient, Transport, WalletClient } from "viem";
import { decodeEventLog } from "viem";
import type { ZamaSDK } from "@zama-fhe/sdk";
import { conclaveAbi, conclaveFactoryAbi } from "./abi.ts";

export type Ctx = {
  publicClient: PublicClient;
  walletClient: WalletClient<Transport, Chain, Account>;
  sdk: ZamaSDK;
  /** Called once a transaction is signed and sent, before it is mined. */
  onSent?: (hash: Hex) => void;
};

/** Zama's confidential USDC mock on BSC testnet and its public ERC-20 underlying (open mint, test only). */
export const BSC_TESTNET_TOKENS = {
  cusdc: "0xbD875FBC6048461f703691793049Da082CeF9e78" as Address,
  usdc: "0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC" as Address,
};

export const STAGES = ["none", "voting", "decrypting", "executed", "rejected"] as const;
export type ChainStage = (typeof STAGES)[number];

export type ChainProposal = {
  id: bigint;
  proposer: Address;
  to: Address;
  deadline: bigint;
  stage: ChainStage;
  voters: number;
  amountHandle: Hex;
  passedHandle: Hex;
  transferredHandle: Hex;
  memo: string;
};

export const ZERO_HANDLE = `0x${"0".repeat(64)}` as Hex;

export const erc7984Abi = [
  {
    type: "function",
    name: "confidentialBalanceOf",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ name: "", type: "bytes32" }],
  },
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
  {
    type: "function",
    name: "wrap",
    stateMutability: "nonpayable",
    inputs: [
      { name: "to", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [],
  },
] as const;

export const usdcMockAbi = [
  { type: "function", name: "mint", stateMutability: "nonpayable", inputs: [{ name: "to", type: "address" }, { name: "amount", type: "uint256" }], outputs: [] },
  { type: "function", name: "approve", stateMutability: "nonpayable", inputs: [{ name: "spender", type: "address" }, { name: "amount", type: "uint256" }], outputs: [{ name: "", type: "bool" }] },
] as const;

export async function send(ctx: Ctx, request: Parameters<WalletClient<Transport, Chain, Account>["writeContract"]>[0]) {
  const hash = await ctx.walletClient.writeContract(request);
  ctx.onSent?.(hash);
  const receipt = await ctx.publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") throw new Error(`Transaction ${hash} reverted`);
  return receipt;
}

export async function createConclave(ctx: Ctx, factory: Address, signers: Address[], threshold: number, name: string) {
  const receipt = await send(ctx, {
    address: factory,
    abi: conclaveFactoryAbi,
    functionName: "create",
    args: [signers, threshold, name],
  } as never);
  for (const log of receipt.logs) {
    try {
      const ev = decodeEventLog({ abi: conclaveFactoryAbi, data: log.data, topics: log.topics });
      if (ev.eventName === "Created") return { address: (ev.args as { conclave: Address }).conclave, hash: receipt.transactionHash };
    } catch {
      // not a factory event
    }
  }
  throw new Error("Created event not found");
}

export async function propose(
  ctx: Ctx,
  conclave: Address,
  input: { to: Address; amount: bigint; memo: string; votingPeriodSeconds: number },
) {
  const user = ctx.walletClient.account.address;
  const { encryptedValues, inputProof } = await ctx.sdk.encrypt({
    values: [{ type: "euint64", value: input.amount }],
    contractAddress: conclave,
    userAddress: user,
  });
  const receipt = await send(ctx, {
    address: conclave,
    abi: conclaveAbi,
    functionName: "propose",
    args: [input.to, encryptedValues[0], inputProof, input.memo, BigInt(input.votingPeriodSeconds)],
  } as never);
  let id: bigint | undefined;
  for (const log of receipt.logs) {
    try {
      const ev = decodeEventLog({ abi: conclaveAbi, data: log.data, topics: log.topics });
      if (ev.eventName === "Proposed") id = (ev.args as { id: bigint }).id;
    } catch {
      // not ours
    }
  }
  if (id === undefined) throw new Error("Proposed event not found");
  return { id, hash: receipt.transactionHash };
}

export async function vote(ctx: Ctx, conclave: Address, id: bigint, approve: boolean) {
  const { encryptedValues, inputProof } = await ctx.sdk.encrypt({
    values: [{ type: "ebool", value: approve }],
    contractAddress: conclave,
    userAddress: ctx.walletClient.account.address,
  });
  const receipt = await send(ctx, {
    address: conclave,
    abi: conclaveAbi,
    functionName: "vote",
    args: [id, encryptedValues[0], inputProof],
  } as never);
  return { hash: receipt.transactionHash };
}

export async function close(ctx: Ctx, conclave: Address, id: bigint) {
  const receipt = await send(ctx, { address: conclave, abi: conclaveAbi, functionName: "close", args: [id] } as never);
  return { hash: receipt.transactionHash };
}

/** Asks the relayer for the KMS-signed decryption of this proposal's pass/fail bit, then settles on chain. */
export async function finalize(ctx: Ctx, conclave: Address, id: bigint) {
  const p = await readProposal(ctx.publicClient, conclave, id);
  if (p.stage !== "decrypting") throw new Error(`Proposal ${id} is ${p.stage}, not ready to finalize`);
  const { clearValues, abiEncodedClearValues, decryptionProof } = await ctx.sdk.decryption.decryptPublicValues([p.passedHandle]);
  const receipt = await send(ctx, {
    address: conclave,
    abi: conclaveAbi,
    functionName: "finalize",
    args: [id, abiEncodedClearValues, decryptionProof],
  } as never);
  const passed = clearValues[p.passedHandle];
  return { hash: receipt.transactionHash, passed: passed === true || passed === 1n };
}

export async function readProposal(client: PublicClient, conclave: Address, id: bigint): Promise<ChainProposal> {
  const r = (await client.readContract({ address: conclave, abi: conclaveAbi, functionName: "getProposal", args: [id] })) as readonly [
    Address,
    Address,
    bigint,
    number,
    number,
    Hex,
    Hex,
    Hex,
    string,
  ];
  return {
    id,
    proposer: r[0],
    to: r[1],
    deadline: r[2],
    stage: STAGES[r[3]] ?? "none",
    voters: r[4],
    amountHandle: r[5],
    passedHandle: r[6],
    transferredHandle: r[7],
    memo: r[8],
  };
}

export async function readCouncil(client: PublicClient, conclave: Address) {
  const read = (functionName: string, args: unknown[] = []) =>
    client.readContract({ address: conclave, abi: conclaveAbi, functionName, args } as never) as Promise<unknown>;
  const [name, threshold, signers, count, token] = await Promise.all([
    read("name"),
    read("threshold"),
    read("signers"),
    read("proposalCount"),
    read("token"),
  ]);
  return {
    address: conclave,
    name: name as string,
    threshold: Number(threshold),
    signers: signers as Address[],
    proposalCount: count as bigint,
    token: token as Address,
  };
}

/** Decrypts handles the connected signer is allowed to read (amounts, own vote). Signs a permit on first use. */
export async function decryptForMe(ctx: Ctx, items: { handle: Hex; contract: Address }[]) {
  const live = items.filter((i) => i.handle !== ZERO_HANDLE);
  if (live.length === 0) return {} as Record<Hex, unknown>;
  return ctx.sdk.decryption.decryptValues(live.map((i) => ({ encryptedValue: i.handle, contractAddress: i.contract })));
}

export async function myVoteHandle(client: PublicClient, conclave: Address, id: bigint, signer: Address) {
  return (await client.readContract({ address: conclave, abi: conclaveAbi, functionName: "voteOf", args: [id, signer] })) as Hex;
}

/** Grants the caller access to the treasury's current balance handle, then decrypts it. */
export async function revealBalance(ctx: Ctx, conclave: Address, token: Address) {
  await send(ctx, { address: conclave, abi: conclaveAbi, functionName: "shareBalance", args: [] } as never);
  const handle = (await ctx.publicClient.readContract({
    address: token,
    abi: erc7984Abi,
    functionName: "confidentialBalanceOf",
    args: [conclave],
  })) as Hex;
  if (handle === ZERO_HANDLE) return 0n;
  const values = await decryptForMe(ctx, [{ handle, contract: token }]);
  return values[handle] as bigint;
}

/** Mints public test USDC from Zama's mock and wraps it into confidential cUSDC for the caller. Wrapping is public. */
export async function getTestCusdc(ctx: Ctx, amount: bigint) {
  const me = ctx.walletClient.account.address;
  const { usdc, cusdc } = BSC_TESTNET_TOKENS;
  await send(ctx, { address: usdc, abi: usdcMockAbi, functionName: "mint", args: [me, amount] } as never);
  await send(ctx, { address: usdc, abi: usdcMockAbi, functionName: "approve", args: [cusdc, amount] } as never);
  const receipt = await send(ctx, { address: cusdc, abi: erc7984Abi, functionName: "wrap", args: [me, amount] } as never);
  return { hash: receipt.transactionHash };
}

/** Sends cUSDC to the council with the amount encrypted in the browser. */
export async function fundTreasury(ctx: Ctx, token: Address, conclave: Address, amount: bigint) {
  const { encryptedValues, inputProof } = await ctx.sdk.encrypt({
    values: [{ type: "euint64", value: amount }],
    contractAddress: token,
    userAddress: ctx.walletClient.account.address,
  });
  const receipt = await send(ctx, {
    address: token,
    abi: erc7984Abi,
    functionName: "confidentialTransfer",
    args: [conclave, encryptedValues[0], inputProof],
  } as never);
  return { hash: receipt.transactionHash };
}

/** The caller's own cUSDC balance, decrypted for them only. Zero handle means no balance yet. */
export async function myTokenBalance(ctx: Ctx, token: Address) {
  const me = ctx.walletClient.account.address;
  const handle = (await ctx.publicClient.readContract({ address: token, abi: erc7984Abi, functionName: "confidentialBalanceOf", args: [me] })) as Hex;
  if (handle === ZERO_HANDLE) return 0n;
  const clear = await ctx.sdk.decryption.decryptValues([{ encryptedValue: handle, contractAddress: token }]);
  return BigInt(clear[handle] as bigint);
}

export async function hasVoted(client: PublicClient, conclave: Address, id: bigint, signer: Address) {
  return (await client.readContract({ address: conclave, abi: conclaveAbi, functionName: "hasVoted", args: [id, signer] } as never)) as boolean;
}
