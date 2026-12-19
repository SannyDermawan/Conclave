// Test councils: one visitor, one wallet, a real 2 of 3 council on BSC testnet.
//
// A council needs at least two signers, so this browser makes two labelled test co-signers,
// Ben and Chen, with fresh testnet-only keys kept in localStorage. The visitor sends them a few
// cents of tBNB for gas. They set the council up, fund it with free test cUSDC, and later vote
// on their own. Their votes are encrypted in this tab like the visitor's and are never shown.
import type { Address, Hex } from "viem";
import * as chain from "./client";
import { CHEN_SHARE, FUND_HELPERS, helperCtx, mintAndFund, newQuick, refund, sendTbnb, type Helper, type QuickState } from "./quick";

export type TestCouncil = QuickState & { name: string };
const KEY = "conclave.testcouncils.v1";
const LEGACY = "conclave.quick.v1";

function readAll(): TestCouncil[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? "[]") as TestCouncil[];
    // Carry over a council made by the earlier guided run, so it still shows its co-signers.
    const old = JSON.parse(localStorage.getItem(LEGACY) ?? "null") as QuickState | null;
    if (old?.council && !list.some((t) => t.council?.toLowerCase() === old.council!.toLowerCase())) list.push({ ...old, name: "Quick test council" });
    return list;
  } catch {
    return [];
  }
}

function writeAll(list: TestCouncil[]) {
  localStorage.setItem(KEY, JSON.stringify(list.slice(-12)));
}

export function testCouncilsOf(owner: Address) {
  return readAll().filter((t) => t.owner.toLowerCase() === owner.toLowerCase());
}

/** The test council living at this address, if this browser made it for this owner. */
export function testCouncilAt(owner: Address, council: Address) {
  return testCouncilsOf(owner).find((t) => t.council?.toLowerCase() === council.toLowerCase()) ?? null;
}

/** A setup that started but did not finish, for example after a reload. */
export function pendingSetup(owner: Address) {
  return testCouncilsOf(owner).find((t) => !t.treasuryFunded) ?? null;
}

export function saveTest(t: TestCouncil) {
  const list = readAll().filter((x) => x.startedAt !== t.startedAt || x.owner.toLowerCase() !== t.owner.toLowerCase());
  list.push(t);
  writeAll(list);
}

export function dropTest(t: TestCouncil) {
  writeAll(readAll().filter((x) => x.startedAt !== t.startedAt || x.owner.toLowerCase() !== t.owner.toLowerCase()));
}

export function newTest(owner: Address, name: string): TestCouncil {
  return { ...newQuick(owner), name };
}

export type SetupStep = "gas" | "share" | "create" | "mint" | "fund";
export const SETUP_STEPS: { id: SetupStep; label: string; by: string }[] = [
  { id: "gas", label: "Send 0.003 tBNB gas to your test co-signers", by: "you" },
  { id: "share", label: "Ben shares gas with Chen", by: "Ben" },
  { id: "create", label: "Create the council: you, Ben and Chen, 2 of 3", by: "Ben" },
  { id: "mint", label: "Get free test cUSDC", by: "Ben" },
  { id: "fund", label: "Put 50 cUSDC in the treasury, amount encrypted", by: "Ben" },
];

export function setupDone(t: TestCouncil): Record<SetupStep, boolean> {
  return { gas: !!t.funded, share: !!t.chenFunded, create: !!t.council, mint: !!t.minted, fund: !!t.treasuryFunded };
}

/**
 * Runs or resumes the setup. `you` signs the one transfer; Ben signs the rest from this tab.
 * Every finished step is saved first, so a reload continues where it stopped.
 */
export async function runSetup(
  t: TestCouncil,
  you: chain.Ctx,
  onProgress: (t: TestCouncil, now: SetupStep | null, hash?: Hex) => void,
): Promise<TestCouncil> {
  const save = (patch: Partial<TestCouncil>) => {
    t = { ...t, ...patch };
    saveTest(t);
    onProgress(t, null);
    return t;
  };
  const sent = (step: SetupStep) => (hash: Hex) => onProgress(t, step, hash);
  const [benH, chenH] = t.helpers;

  if (!t.funded) {
    onProgress(t, "gas");
    await sendTbnb({ ...you, onSent: sent("gas") }, benH.address, FUND_HELPERS);
    save({ funded: true });
  }
  const ben = (step: SetupStep) => helperCtx(benH, you.sdk, sent(step));
  if (!t.chenFunded) {
    onProgress(t, "share");
    await sendTbnb(ben("share"), chenH.address, CHEN_SHARE);
    save({ chenFunded: true });
  }
  if (!t.council) {
    onProgress(t, "create");
    const { address } = await chain.createConclave(ben("create"), chainFactory(), [t.owner, benH.address, chenH.address], 2, t.name);
    save({ council: address });
  }
  if (!t.minted || !t.treasuryFunded) {
    onProgress(t, t.minted ? "fund" : "mint");
    await mintAndFund(
      helperCtx(benH, you.sdk, (h) => onProgress(t, t.minted ? "fund" : "mint", h)),
      t.council!,
      (label) => onProgress(t, /funds/.test(label) ? "fund" : "mint"),
      t,
      (s) => save({ minted: s.minted, treasuryFunded: s.treasuryFunded }),
    );
  }
  return t;
}

let factory: Address | null = null;
/** Set once by the app from the deploy record. */
export function setFactory(a: Address) {
  factory = a;
}
function chainFactory() {
  if (!factory) throw new Error("Factory address not set.");
  return factory;
}

/** Each test co-signer that has not voted yet votes on its own, at random, sealed in this tab. */
export async function coSignersVote(
  t: TestCouncil,
  sdk: chain.Ctx["sdk"],
  id: bigint,
  pending: Helper[],
  track: <T>(label: string, by: string, fn: (onSent: (h: Hex) => void) => Promise<T>) => Promise<T | undefined>,
) {
  for (const h of pending) {
    const ok = await track(`${h.name} votes on #${id}, sealed`, `${h.name}, test co-signer`, (onSent) =>
      chain.vote(helperCtx(h, sdk, onSent), t.council!, id, Math.random() < 0.7),
    );
    if (!ok) return false;
  }
  return true;
}

/** Ben counts on ciphertext and settles, so the visitor does not have to sign twice more. */
export async function coSignerSettle(
  t: TestCouncil,
  sdk: chain.Ctx["sdk"],
  id: bigint,
  needsClose: boolean,
  track: <T>(label: string, by: string, fn: (onSent: (h: Hex) => void) => Promise<T>) => Promise<T | undefined>,
) {
  const benH = t.helpers[0];
  if (needsClose) {
    const ok = await track(`Count #${id} on ciphertext`, "Ben, test co-signer", (onSent) => chain.close(helperCtx(benH, sdk, onSent), t.council!, id));
    if (!ok) return false;
  }
  const out = await track(`Decrypt the result of #${id} and settle`, "Ben, test co-signer", (onSent) =>
    chain.finalize(helperCtx(benH, sdk, onSent), t.council!, id),
  );
  return !!out;
}

/** Sends what is left of the co-signers' gas back to the visitor. */
export async function returnLeftovers(
  t: TestCouncil,
  sdk: chain.Ctx["sdk"],
  track: <T>(label: string, by: string, fn: (onSent: (h: Hex) => void) => Promise<T>) => Promise<T | undefined>,
) {
  for (const h of t.helpers) {
    await track(`${h.name} returns leftover tBNB to you`, `${h.name}, test co-signer`, (onSent) => refund(h, t.owner, sdk, onSent));
  }
}
