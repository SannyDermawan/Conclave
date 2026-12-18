// Quick run: one visitor with one wallet runs a whole council on BSC testnet.
//
// A council needs at least two signers, so this tab makes two labelled test signers ("Ben" and "Chen")
// with fresh keys kept in this browser's localStorage. They are testnet only and hold a few cents of
// tBNB the visitor sends them; whatever is left goes back to the visitor at the end.
// Their votes are encrypted in this tab exactly like the visitor's, and the page never shows them.
import { createWalletClient, http, parseEther, type Address, type Hex } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";
import * as chain from "./client";
import { readClient, RPC_URL } from "./live";

export const FUND_HELPERS = parseEther("0.003");
export const CHEN_SHARE = parseEther("0.0008");
export const TEST_MINT = 100_000_000n; // 100 cUSDC, 6 decimals
export const TREASURY_FUND = 50_000_000n; // 50 cUSDC into the council

export type QuickTx = { label: string; by: "you" | "Ben" | "Chen"; hash: Hex };
export type Helper = { name: "Ben" | "Chen"; key: Hex; address: Address };

export type QuickState = {
  owner: Address;
  helpers: Helper[];
  startedAt: number;
  txs: QuickTx[];
  funded?: boolean;
  chenFunded?: boolean;
  council?: Address;
  minted?: boolean;
  treasuryFunded?: boolean;
  proposalId?: string;
  payTo?: Address;
  amount?: string;
  iVoted?: boolean;
  benVoted?: boolean;
  chenVoted?: boolean;
  closed?: boolean;
  passed?: boolean;
  refunded?: boolean;
  finishedAt?: number;
};

const KEY = "conclave.quick.v1";

export function loadQuick(owner: Address): QuickState | null {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "null") as QuickState | null;
    return s && s.owner.toLowerCase() === owner.toLowerCase() ? s : null;
  } catch {
    return null;
  }
}

export function saveQuick(s: QuickState) {
  localStorage.setItem(KEY, JSON.stringify(s));
}

export function newQuick(owner: Address): QuickState {
  const mk = (name: Helper["name"]): Helper => {
    const key = generatePrivateKey();
    return { name, key, address: privateKeyToAccount(key).address };
  };
  return { owner, helpers: [mk("Ben"), mk("Chen")], startedAt: Date.now(), txs: [] };
}

/** A Ctx that signs as one of the test signers. Encryption reuses the visitor's SDK; proofs are bound to the signer's address. */
export function helperCtx(h: Helper, sdk: chain.Ctx["sdk"], onSent?: (hash: Hex) => void): chain.Ctx {
  const walletClient = createWalletClient({ account: privateKeyToAccount(h.key), chain: bscTestnet, transport: http(RPC_URL) });
  return { publicClient: readClient(), walletClient: walletClient as never, sdk, onSent };
}

export async function sendTbnb(ctx: chain.Ctx, to: Address, value: bigint) {
  const hash = await ctx.walletClient.sendTransaction({ to, value } as never);
  ctx.onSent?.(hash);
  const r = await ctx.publicClient.waitForTransactionReceipt({ hash });
  if (r.status !== "success") throw new Error("The transfer failed on chain.");
  return hash;
}

/** Sends a test signer's leftover tBNB back to the visitor. Returns null when there is nothing worth sending. */
export async function refund(h: Helper, to: Address, sdk: chain.Ctx["sdk"], onSent?: (hash: Hex) => void) {
  const ctx = helperCtx(h, sdk, onSent);
  const [bal, price] = await Promise.all([ctx.publicClient.getBalance({ address: h.address }), ctx.publicClient.getGasPrice()]);
  const fee = 21_000n * price * 2n;
  if (bal <= fee * 2n) return null;
  return sendTbnb(ctx, to, bal - fee);
}

export async function tbnbBalance(a: Address) {
  return readClient().getBalance({ address: a });
}

/** Ben mints public test USDC from Zama's open mock, wraps it into confidential cUSDC, then sends 50 into the council encrypted. */
export async function mintAndFund(ben: chain.Ctx, council: Address, onStep: (label: string) => void, s: QuickState, save: (s: QuickState) => void) {
  const { usdc, cusdc } = chain.BSC_TESTNET_TOKENS;
  const me = ben.walletClient.account.address;
  if (!s.minted) {
    onStep("Ben gets free test USDC");
    await chain.send(ben, { address: usdc, abi: chain.usdcMockAbi, functionName: "mint", args: [me, TEST_MINT] } as never);
    onStep("Ben approves the wrap");
    await chain.send(ben, { address: usdc, abi: chain.usdcMockAbi, functionName: "approve", args: [cusdc, TEST_MINT] } as never);
    onStep("Ben wraps it into confidential cUSDC");
    await chain.send(ben, { address: cusdc, abi: chain.erc7984Abi, functionName: "wrap", args: [me, TEST_MINT] } as never);
    s = { ...s, minted: true };
    save(s);
  }
  if (!s.treasuryFunded) {
    onStep("Ben funds the treasury, amount encrypted");
    await chain.fundTreasury(ben, cusdc, council, TREASURY_FUND);
    s = { ...s, treasuryFunded: true };
    save(s);
  }
  return s;
}
