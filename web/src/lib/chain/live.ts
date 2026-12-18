// Live mode session: a browser wallet on BSC testnet plus the Zama SDK's web relayer.
// Encryption runs in a Web Worker in this tab; the relayer only sees ciphertext and proofs.
import { createPublicClient, createWalletClient, custom, http, type Address, type EIP1193Provider, type PublicClient } from "viem";
import { bscTestnet } from "viem/chains";
import type { Ctx } from "./client";

export const RPC_URL = "https://bsc-testnet.bnbchain.org";
export const CHAIN_ID = 97;

declare global {
  interface Window {
    ethereum?: EIP1193Provider;
  }
}

export function hasWallet() {
  return typeof window !== "undefined" && !!window.ethereum;
}

let reader: PublicClient | null = null;
export function readClient(): PublicClient {
  reader ??= createPublicClient({ chain: bscTestnet, transport: http(RPC_URL, { timeout: 15_000, retryCount: 2 }) }) as PublicClient;
  return reader;
}

async function ensureChain(eth: EIP1193Provider) {
  const current = Number(await eth.request({ method: "eth_chainId" }));
  if (current === CHAIN_ID) return;
  try {
    await eth.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0x61" }] });
  } catch (e) {
    const code = (e as { code?: number }).code;
    if (code !== 4902) throw e;
    await eth.request({
      method: "wallet_addEthereumChain",
      params: [
        {
          chainId: "0x61",
          chainName: "BNB Smart Chain Testnet",
          nativeCurrency: { name: "tBNB", symbol: "tBNB", decimals: 18 },
          rpcUrls: [RPC_URL],
          blockExplorerUrls: ["https://testnet.bscscan.com"],
        },
      ],
    });
  }
}

/** Asks the wallet for an account on BSC testnet and builds the SDK around it. */
export async function connectWallet(): Promise<{ address: Address; ctx: Ctx }> {
  const eth = window.ethereum;
  if (!eth) throw new Error("No browser wallet found.");
  const accounts = (await eth.request({ method: "eth_requestAccounts" })) as Address[];
  if (!accounts?.[0]) throw new Error("The wallet returned no account.");
  await ensureChain(eth);

  const [{ ZamaSDK }, { createConfig }, { web }, { bscTestnet: bscTestnetFhe }] = await Promise.all([
    import("@zama-fhe/sdk"),
    import("@zama-fhe/sdk/viem"),
    import("@zama-fhe/sdk/web"),
    import("@zama-fhe/sdk/chains"),
  ]);

  const address = accounts[0];
  const publicClient = readClient();
  const walletClient = createWalletClient({ account: address, chain: bscTestnet, transport: custom(eth) });
  const config = createConfig({
    chains: [{ ...bscTestnetFhe, network: RPC_URL }],
    publicClient: publicClient as never,
    walletClient: walletClient as never,
    relayers: { [CHAIN_ID]: web() } as never,
    telemetry: "off",
  });
  return { address, ctx: { publicClient, walletClient: walletClient as never, sdk: new ZamaSDK(config) } };
}

/** Calls `onChange` when the wallet switches account or network, so the page can reconnect. */
export function watchWallet(onChange: () => void) {
  const eth = window.ethereum as (EIP1193Provider & { removeListener?: (e: string, f: () => void) => void }) | undefined;
  if (!eth?.on) return () => {};
  eth.on("accountsChanged", onChange as never);
  eth.on("chainChanged", onChange as never);
  return () => {
    eth.removeListener?.("accountsChanged", onChange);
    eth.removeListener?.("chainChanged", onChange);
  };
}

const SAVED = "conclave.live.councils";
export type SavedCouncil = { address: Address; name: string };
export function savedCouncils(): SavedCouncil[] {
  try {
    return JSON.parse(localStorage.getItem(SAVED) ?? "[]") as SavedCouncil[];
  } catch {
    return [];
  }
}
export function saveCouncil(c: SavedCouncil) {
  const list = [c, ...savedCouncils().filter((x) => x.address.toLowerCase() !== c.address.toLowerCase())].slice(0, 8);
  localStorage.setItem(SAVED, JSON.stringify(list));
}

/** Turns wallet and contract errors into one plain sentence. */
export function explainError(e: unknown): string {
  const err = e as { shortMessage?: string; message?: string; code?: number; name?: string; cause?: { code?: number } };
  if (err?.code === 4001 || err?.cause?.code === 4001 || /user rejected|denied/i.test(err?.message ?? "")) return "You declined in your wallet.";
  const msg = err?.shortMessage ?? err?.message ?? String(e);
  const named = msg.match(/reverted with the following reason:\s*\n?\s*(.+)|Error: (\w+)\(/);
  if (/VotingStillOpen/.test(msg)) return "Voting is still open. Counting opens after the deadline.";
  if (/VotingEnded/.test(msg)) return "Voting has ended for this proposal.";
  if (/AlreadyVoted/.test(msg)) return "You already voted on this proposal. Votes can't be changed.";
  if (/NotSigner/.test(msg)) return "This wallet is not a signer of this council.";
  if (/insufficient funds/i.test(msg)) return "This wallet needs a little tBNB for gas.";
  if (named) return (named[1] ?? named[2]).trim();
  return msg.split("\n")[0].slice(0, 240);
}
