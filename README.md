# Conclave

**Decide together. Vote alone.**
Amounts sealed. Votes sealed. Only the result comes out.

Conclave is a multisig treasury on BSC testnet built with Zama's FHEVM. Signers propose payments with an encrypted amount and vote Approve or Reject with an encrypted ballot. Once every signer has voted, or the deadline has passed, the contract counts the votes on ciphertext and reveals one bit: passed or not. If it passed, the treasury pays the recipient in confidential cUSDC.

- App: https://conclave-eight-delta.vercel.app
- Contracts: BSC testnet (chain 97), addresses below
- Built for the BNB Privacy Hackathon, Zama track

## Why

An ordinary multisig shows every approval as it lands. That invites pressure: the last signer sees two approvals and feels pushed to follow, and anyone watching the chain learns how each member voted and how much the group is paying whom. Conclave keeps the decision collective and the ballot private.

## How it works

1. **Create.** A factory deploys a council with 2 to 7 signers and a fixed rule, for example 2 of 3. There is no admin, no upgrade and no way to change members or the rule later.
2. **Fund.** Anyone can send cUSDC (Zama's ERC-7984 confidential USDC mock on BSC testnet) to the council. The amount is encrypted.
3. **Propose.** A signer proposes a payment: recipient, a public note, a voting period, and the amount encrypted in the browser as `euint64`.
4. **Vote.** Each signer sends an encrypted `ebool`. The contract adds it to an encrypted counter with `FHE.select`. A signer can vote once and cannot change the vote.
5. **Count.** Once every signer has voted, or the deadline has passed, anyone can call `close`. The contract computes `FHE.ge(yes, threshold)` and marks only that result bit as publicly decryptable. Signers who did not vote count as Reject. Counting before the deadline reverts while any signer has not voted. Who voted is already public, so closing early when everyone has voted reveals nothing new.
6. **Settle.** Anyone fetches the KMS-signed decryption of that bit from Zama's relayer and calls `finalize`. The contract checks the signature against this proposal's own handle with `FHE.checkSignatures`, then pays the encrypted amount if it passed. `finalize` runs once.

## Confidentiality design

| Data | On chain as | Who can decrypt |
| --- | --- | --- |
| Payment amount | `euint64` | The council contract and its signers |
| Each signer's vote | `ebool` | Only that signer, to read back their own vote. The contract holds it only to add it to the count |
| Approve count | `euint8` | Nobody. It is never made decryptable, not even to signers |
| Pass or fail | `ebool`, made public at `close` | Everyone, after counting, through the KMS |
| Amount actually paid | `euint64` returned by the token | The council contract and its signers |
| Treasury balance | ERC-7984 balance | Signers, after calling `shareBalance` |

### What leaks

Public on chain:

- That a proposal exists, its recipient and its note
- Who proposed it, who voted and when, so also how many voted
- The deadline and the threshold rule
- The final result: passed or not
- That the token moved something to the recipient
- Deposit amounts when USDC is wrapped into cUSDC. Wrapping is public; transfers after that are sealed

Limits worth knowing:

- ERC-7984 does not revert on insufficient balance. A passed proposal larger than the treasury moves an encrypted zero. The contract stores the handle of what actually moved so signers can check it.
- With a small council, the result plus who voted can narrow down how people voted. For example, in a 2 of 2 council a pass means both approved.
- Not audited. Testnet only.

## On BSC testnet

| What | Address |
| --- | --- |
| ConclaveFactory | [`0xc694C672a1d4cFC3EEeaA23979f75B1941a369DF`](https://testnet.bscscan.com/address/0xc694C672a1d4cFC3EEeaA23979f75B1941a369DF) |
| Demo council, 2 of 3 | [`0x08eaDCe87f5CFb03349773Eb869360147DAac576`](https://testnet.bscscan.com/address/0x08eaDCe87f5CFb03349773Eb869360147DAac576) |
| cUSDCMock (Zama) | [`0xbD875FBC6048461f703691793049Da082CeF9e78`](https://testnet.bscscan.com/address/0xbD875FBC6048461f703691793049Da082CeF9e78) |

The demo run, recorded with `web/scripts/flow.ts` on Dec 18, 2026. Proposal 1 (12.5 cUSDC, two approvals, one rejection) had a one-day window, but all three signers voted, so it was counted at once; it passed and paid. Proposal 2 (30 cUSDC, one approval, one rejection, one signer silent) could only be counted after its deadline; it was rejected and paid nothing. Afterwards a signer decrypted the treasury: funded with 50 cUSDC, left with 37.5.

| Step | Transaction |
| --- | --- |
| create council (2 of 3) | [`0x180195cb…c94f`](https://testnet.bscscan.com/tx/0x180195cbed1abcf783c9a3dc588b23cda986906ad9ccc0af27650d319000c94f) |
| fund treasury (amount sealed) | [`0xc8f66f9c…b658`](https://testnet.bscscan.com/tx/0xc8f66f9cd2620d23ff35946f7f8c4eac3c604516eced8f4018caa1e29e71b658) |
| propose #1 | [`0x40723cec…2beb`](https://testnet.bscscan.com/tx/0x40723cecb0df888d0b5a75623e41111531a72970835e7754794e3f44c4002beb) |
| vote #1 (Ana, sealed) | [`0x8dc8a5e3…98aa`](https://testnet.bscscan.com/tx/0x8dc8a5e335a961d057bc83fbe50a18085eafd6dd94e263b2a1d402209b1f98aa) |
| vote #1 (Ben, sealed) | [`0x91950d8e…9fe6`](https://testnet.bscscan.com/tx/0x91950d8e9c81190189ed238624d06e296d135e31ec775ece21008393406b9fe6) |
| vote #1 (Chen, sealed) | [`0x79e6c1ec…3ee5`](https://testnet.bscscan.com/tx/0x79e6c1ecbb739e11b17c1b3e9b55509dca4c2c5c3adda5d587aceeb0f2ae3ee5) |
| close #1 (all signers voted, before the deadline) | [`0x06063640…8a8d`](https://testnet.bscscan.com/tx/0x06063640b5f3ece0ba8276f064d8a0a0d3797fcfa68ddad8078ddf8f54e68a8d) |
| finalize #1, passed | [`0xaf0dceb2…ac48`](https://testnet.bscscan.com/tx/0xaf0dceb24decce6637ec75fe9fbce24661f5705624da236e69774a6d63bcac48) |
| propose #2 | [`0xd1aa6059…db22`](https://testnet.bscscan.com/tx/0xd1aa605994d3a874a96abd62db16b2a68cfe504a7cbe8d50118a592b8786db22) |
| vote #2 (Ana, sealed) | [`0x860df152…167e`](https://testnet.bscscan.com/tx/0x860df15290d9333320dc6bb5b0fae2765d4985b8436d27cfd46845e0a9ce167e) |
| vote #2 (Ben, sealed) | [`0x14641349…6ae5`](https://testnet.bscscan.com/tx/0x14641349659a7419b2699d9575fa4149a24bbb789ee36c0940973efffd8c6ae5) |
| close #2 (after the deadline) | [`0x2b96a96e…bb0b`](https://testnet.bscscan.com/tx/0x2b96a96e29ebc4dd2d4fd19a980f43cf040980bb1d50789d59d1043b6c8ebb0b) |
| finalize #2, rejected | [`0x526c463e…f085`](https://testnet.bscscan.com/tx/0x526c463eb6d772a1a8f6456cd4b4ac238a45a1807371fec586419e0133fff085) |

## The app

`/app` has three modes:

- **Replay** walks through the demo run above, step by step, with every transaction linked to BscScan. "Read contract" reads the council from BSC testnet in your browser and shows the ciphertext handles for the amounts, the approve count and the result bit.
- **Live** uses your own browser wallet on BSC testnet. You can mint and wrap test cUSDC, create a council with the wallets you choose, fund it, propose, vote, count once everyone has voted or the deadline passes, settle, and decrypt what you are allowed to see. Encryption runs in your tab with `@zama-fhe/sdk`; your wallet signs every transaction. You need a little tBNB for gas.
- **Preview** is a simulated council that runs without a wallet, so you can try the flow in seconds. It says so on screen, and nothing is sent on chain.

The landing page has a playable council in the hero: vote as three signers, count, and see what a block explorer would show at each step.

## Run it

Requires Node 22 or newer.

```bash
npm install
npm test          # contract tests
npm run dev       # web app on http://localhost:5173
npm run build     # production build of the web app
```

Contract tests run on Hardhat 3 with `@fhevm/hardhat-plugin-v3`, which provides a local FHEVM. Latest result: **22 passing, 0 failing**. They cover access and timing (no count while a signer can still vote and the deadline has not passed, an early count once everyone voted, one vote per signer, no vote after the deadline), the tally at different thresholds, silent signers counting as Reject, a proof from another proposal being rejected, a tampered result being rejected, finalize running once, the zero-transfer case, and who can decrypt what.

To repeat the testnet run, put testnet-only keys in an env file outside the repo and run:

```bash
cd web
CONCLAVE_SECRETS=/path/to/testnet.env NODE_USE_ENV_PROXY=1 node scripts/flow.ts --network bscTestnet
```

The file needs `TESTNET_DEPLOYER_KEY`, funded with a little tBNB. The script creates the other signer keys in the same file if they are missing and never prints them. It writes `web/src/data/replay.bscTestnet.json`, which Replay mode reads.

## Repository

```
contracts/
  contracts/Conclave.sol          the council: propose, vote, close, finalize, shareBalance
  contracts/ConclaveFactory.sol   deploys councils, no admin
  test/Conclave.ts                22 tests
  deployments/bscTestnet.json     factory address and deploy transaction
web/
  src/pages/Landing.tsx           landing page and playable hero
  src/pages/AppPage.tsx           /app with Replay, Live and Preview
  src/lib/chain/client.ts         every contract call, shared by the app and the flow script
  src/lib/chain/live.ts           wallet connection and the Zama SDK web relayer
  scripts/flow.ts                 the recorded testnet run
docs/RESEARCH.md                  sources, versions, addresses and open questions
DESIGN.md                         design system and screen specs
```

## Stack

Solidity 0.8.28, `@fhevm/solidity` 0.14.9, OpenZeppelin confidential contracts (ERC-7984), Hardhat 3. Web: Vite, React 19, TypeScript, Tailwind CSS 4, viem, `@zama-fhe/sdk` 3.9.2. No backend: the app is static and talks to BSC testnet and Zama's public testnet relayer directly.

## Mainnet readiness

What would change before mainnet:

- An independent audit of `Conclave.sol`.
- A real confidential stablecoin in place of the test cUSDC mock.
- A relayer setup for production traffic, which may need an API key kept off the client.
- Source verification on the block explorer.
- A decision on small councils, where the result can hint at individual votes.
