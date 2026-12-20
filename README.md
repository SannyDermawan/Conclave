<div align="center">
  <img src="docs/readme/icon.svg" alt="Conclave" width="84">
  <h1>Conclave</h1>
  <p><strong>Decide together. Vote alone.</strong></p>
  <p>A shared treasury on BNB Chain where payment amounts and every Approve or Reject stay encrypted. The contract counts the votes on ciphertext with Zama's FHEVM, and only one bit comes out: passed or not.</p>
  <p>
    <a href="https://conclave-eight-delta.vercel.app"><strong>Live app</strong></a>
    &nbsp;|&nbsp;
    <a href="https://www.youtube.com/watch?v=qHjzFK7-Td8"><strong>Pitch video</strong></a>
    &nbsp;|&nbsp;
    <a href="https://x.com/saypotsan/status/2134318321671795181"><strong>X thread</strong></a>
    &nbsp;|&nbsp;
    <a href="https://testnet.bscscan.com/address/0xc694C672a1d4cFC3EEeaA23979f75B1941a369DF"><strong>Factory on BscScan</strong></a>
    &nbsp;|&nbsp;
    <a href="#on-chain-proof"><strong>On-chain proof</strong></a>
    &nbsp;|&nbsp;
    <a href="contracts/contracts/Conclave.sol"><strong>Contract</strong></a>
    &nbsp;|&nbsp;
    <a href="#try-it-in-three-minutes"><strong>Try it</strong></a>
    &nbsp;|&nbsp;
    <a href="#what-leaks"><strong>What leaks</strong></a>
    &nbsp;|&nbsp;
    <a href="#business-model-and-go-to-market"><strong>Business model</strong></a>
    &nbsp;|&nbsp;
    <a href="docs/RESEARCH.md"><strong>Research notes</strong></a>
  </p>
  <p>
    <img alt="Solidity 0.8.28" src="https://img.shields.io/badge/Solidity_0.8.28-363636?style=for-the-badge&logo=solidity&logoColor=white">
    <img alt="Hardhat 22 tests" src="https://img.shields.io/badge/Hardhat-22_tests-00F5A0?style=for-the-badge&labelColor=1E1E1E">
    <img alt="Zama FHEVM 0.14.9" src="https://img.shields.io/badge/Zama_FHEVM-0.14.9-1E1E1E?style=for-the-badge">
    <img alt="@zama-fhe/sdk 3.9.2" src="https://img.shields.io/badge/@zama--fhe/sdk-3.9.2-1E1E1E?style=for-the-badge">
    <img alt="ERC-7984 cUSDC" src="https://img.shields.io/badge/Payout-ERC--7984_cUSDC-00A878?style=for-the-badge">
    <img alt="BSC Testnet 97" src="https://img.shields.io/badge/BSC_Testnet-97-00C8FF?style=for-the-badge&labelColor=1E1E1E">
    <img alt="React 19" src="https://img.shields.io/badge/React_19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB">
    <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white">
    <img alt="Vite" src="https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white">
    <img alt="viem" src="https://img.shields.io/badge/viem-1E1E1E?style=for-the-badge">
    <img alt="No backend" src="https://img.shields.io/badge/Backend-none-00C8FF?style=for-the-badge">
    <img alt="License MIT" src="https://img.shields.io/badge/License-MIT-00F5A0?style=for-the-badge&labelColor=1E1E1E">
  </p>
</div>

<p align="center">
  <a href="https://www.youtube.com/watch?v=qHjzFK7-Td8">
    <img src="docs/readme/pitch.jpg" alt="Watch the Conclave pitch video on YouTube (2:32)" width="100%">
  </a>
  <br>
  <sub><a href="https://www.youtube.com/watch?v=qHjzFK7-Td8">Watch the pitch on YouTube, 2:32</a></sub>
</p>

<img src="docs/readme/landing.jpg" alt="Conclave landing page: Decide together. Vote alone." width="100%">

<p align="center">
  <img src="docs/readme/hero.gif" alt="Ana, Ben and Chen each drop a sealed envelope into a black box, each vote becomes a hash, the box counts them and only Approved comes out" width="440">
</p>

| Live on BSC testnet | Tested | Private by construction |
|---|---|---|
| [`ConclaveFactory`](https://testnet.bscscan.com/address/0xc694C672a1d4cFC3EEeaA23979f75B1941a369DF) and a 2 of 3 demo council; one proposal passed and paid, one rejected and paid nothing, all [on chain](#on-chain-proof) | 22 Hardhat tests on a local FHEVM: timing, tally, silent signers, a proof from another proposal, a tampered result, finalize once, and who can decrypt what | Amounts are `euint64`, votes are `ebool`, and the approve count is never made decryptable, not even to signers |

| Deployment | |
|---|---|
| Network | BNB Smart Chain Testnet · chain `97` · gas `tBNB` |
| Factory | [`0xc694C672a1d4cFC3EEeaA23979f75B1941a369DF`](https://testnet.bscscan.com/address/0xc694C672a1d4cFC3EEeaA23979f75B1941a369DF) |
| Deploy transaction | [`0x7187837b…3c69765e`](https://testnet.bscscan.com/tx/0x7187837b3f12e0aedf8a63d5d7ef81978a4664d4272e72e861aa04bf3c69765e) · block `149118603` |
| Demo council | [`0x08eaDCe87f5CFb03349773Eb869360147DAac576`](https://testnet.bscscan.com/address/0x08eaDCe87f5CFb03349773Eb869360147DAac576) · 2 of 3 signers |
| Payout token | Zama's cUSDCMock, ERC-7984, 6 decimals, [`0xbD875FBC…2CeF9e78`](https://testnet.bscscan.com/address/0xbD875FBC6048461f703691793049Da082CeF9e78) |
| Underlying test USDC | [`0xF468c93b…1ceD124DC`](https://testnet.bscscan.com/address/0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC), open `mint` for testing |
| Compiler | Solidity `0.8.28`, EVM `cancun`, optimizer 200 runs, `@fhevm/solidity` `0.14.9` |
| Source verification | Verified on BscScan: [factory](https://testnet.bscscan.com/address/0xc694C672a1d4cFC3EEeaA23979f75B1941a369DF#code) and [demo council](https://testnet.bscscan.com/address/0x08eaDCe87f5CFb03349773Eb869360147DAac576#code). Councils made by the factory match the same source |
| Record | [`contracts/deployments/bscTestnet.json`](contracts/deployments/bscTestnet.json) |

## The story

Ana, Ben and Chen share a treasury. Northwind Studio has sent an invoice.

1. Ana proposes the payment. The amount is encrypted in her browser before it leaves the tab.
2. Ana, Ben and Chen each vote Approve or Reject. Each vote is encrypted too, and the contract adds it to a running count it cannot read.
3. Once all three have voted, anyone asks the contract to count. It compares the encrypted count with the rule, 2 of 3, and marks only the answer for decryption.
4. Zama's key network decrypts that one bit and signs it. The contract checks the signature and pays Northwind Studio in confidential cUSDC.

Nobody, the three signers included, ever learns how the others voted or how many approved. All four steps ran on BSC testnet: [proof](#on-chain-proof).

---

## The problem

- **A public multisig invites pressure.** Every approval shows as it lands. The last signer sees two approvals and feels pushed to follow.
- **Everyone watching the chain learns too much.** How each member voted, and how much the group pays whom.
- **Private voting usually means trusting someone.** A server that collects ballots, or a reveal phase where votes are opened later.

## The solution

| Problem | How Conclave handles it |
|---|---|
| Social pressure | Each vote is an `ebool`. Signers see who voted, never how |
| Leaking the tally | The approve count is an `euint8` that no one, signers included, may decrypt |
| Leaking the amount | The amount is an `euint64`; only the council contract and its signers may decrypt it |
| Trusting a counter | The contract counts on ciphertext with `FHE.select` and `FHE.ge`. There is no server and no reveal phase |
| A forged result | `finalize` checks the KMS signature against this proposal's own handle with `FHE.checkSignatures`, once |
| Money stuck | Anyone can `close` once every signer has voted or the deadline has passed, and anyone can `finalize` |
| Admin risk | No admin, no upgrade, no way to change members or the rule after creation |

## How it works

1. **Create.** The factory deploys a council with 2 to 7 signers and a fixed rule, for example 2 of 3.
2. **Fund.** Anyone sends cUSDC to the council. The amount is encrypted.
3. **Propose.** A signer proposes a payment: recipient, a public note, a voting period from 1 minute to 30 days, and the amount encrypted in the browser as `euint64`.
4. **Vote.** Each signer sends an encrypted `ebool`, once, and cannot change it.
5. **Count.** Once every signer has voted, or the deadline has passed, anyone calls `close`. Signers who did not vote count as Reject. The contract computes `FHE.ge(yes, threshold)` and makes only that bit publicly decryptable.
6. **Settle.** Anyone fetches the KMS-signed decryption from Zama's relayer and calls `finalize`. If it passed, the contract pays the encrypted amount.

```mermaid
flowchart LR
  P[Proposed] -->|encrypted votes| V[Voting]
  V -->|everyone voted, or deadline| C[Counting on ciphertext]
  C -->|KMS decrypts one bit| D{Passed?}
  D -->|yes| X[Paid in cUSDC]
  D -->|no| R[Rejected, nothing paid]
```

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[Static React app] -- encrypts inputs --> SDK["@zama-fhe/sdk"]
    UI -- signs txs --> W[(Wallet)]
  end
  SDK -- input proofs, public decryption --> REL[(Zama testnet relayer)]
  W -- create / propose / vote / close / finalize --> CON[Conclave council]
  F[ConclaveFactory] -- deploys --> CON
  CON -- FHE ops --> FHEVM[(FHEVM on BSC testnet)]
  CON -- confidentialTransfer --> TOK[cUSDC, ERC-7984]
  REL -- KMS-signed result --> CON
```

- **The contract** holds the encrypted amount, votes and count, and decides the payout.
- **Zama's FHEVM** runs the encrypted arithmetic. Its key network decrypts only what the contract marks as decryptable.
- **The app is static.** No backend, no database and no API keys. It talks to BSC testnet and Zama's public testnet relayer from your tab.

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

## Zama integration

| Platform piece | How Conclave uses it |
|---|---|
| FHEVM on BSC testnet | `ZamaConfig` sets the ACL, executor and KMS verifier for chain 97. Addresses are in [docs/RESEARCH.md](docs/RESEARCH.md) |
| Encrypted inputs | The amount (`externalEuint64`) and each vote (`externalEbool`) are encrypted in the browser and checked with `FHE.fromExternal` |
| Encrypted tally | `FHE.select` turns a vote into 1 or 0 and `FHE.add` adds it to a running `euint8` |
| Threshold check | `FHE.ge(yes, threshold)`, then `FHE.makePubliclyDecryptable` on that one bit only |
| Public decryption | `@zama-fhe/sdk` fetches the KMS-signed cleartext; `FHE.checkSignatures` verifies it against the proposal's own handle |
| User decryption | Signers decrypt the amount, their own vote and the treasury balance with the access list set by `FHE.allow` |
| ERC-7984 | Payouts use `confidentialTransfer` on Zama's cUSDC mock, so the paid amount stays encrypted |
| Local FHEVM | Tests run on Hardhat 3 with `@fhevm/hardhat-plugin-v3` |

## Contract interface

```solidity
// ConclaveFactory
create(address[] signers, uint8 threshold, string name) returns (address)   // 2 to 7 signers, threshold 1..n
conclaves() / conclavesOf(address signer) / conclaveCount()                  // views

// Conclave
propose(address to, externalEuint64 encryptedAmount, bytes inputProof, string memo, uint64 votingPeriod) returns (uint256 id)
vote(uint256 id, externalEbool encryptedApprove, bytes inputProof)          // signers only, once, before the deadline
close(uint256 id)                                                            // anyone, once everyone voted or after the deadline
finalize(uint256 id, bytes cleartexts, bytes decryptionProof)               // anyone, once, with the KMS proof
shareBalance()                                                               // signers only
getProposal(uint256 id) / signers() / tallyHandle(uint256 id) / voteOf(uint256 id, address signer)
// events: Proposed, Voted, Closed, Finalized, BalanceShared
```

## On-chain proof

The demo run, recorded with [`web/scripts/flow.ts`](web/scripts/flow.ts) on Dec 18, 2026, with three signer wallets: Ana, Ben and Chen.

- **Proposal 1**, 12.5 cUSDC: two approvals and one rejection. All three voted, so it was counted at once. It passed and paid.
- **Proposal 2**, 30 cUSDC: one approval, one rejection and one signer silent. It could only be counted after its deadline. It was rejected and paid nothing.
- Afterwards a signer decrypted the treasury: funded with 50 cUSDC, left with 37.5.

| Step | Transaction |
| --- | --- |
| Create council (2 of 3) | [`0x180195cb…c94f`](https://testnet.bscscan.com/tx/0x180195cbed1abcf783c9a3dc588b23cda986906ad9ccc0af27650d319000c94f) |
| Fund treasury (amount sealed) | [`0xc8f66f9c…b658`](https://testnet.bscscan.com/tx/0xc8f66f9cd2620d23ff35946f7f8c4eac3c604516eced8f4018caa1e29e71b658) |
| Propose #1 | [`0x40723cec…2beb`](https://testnet.bscscan.com/tx/0x40723cecb0df888d0b5a75623e41111531a72970835e7754794e3f44c4002beb) |
| Vote #1 (Ana, sealed) | [`0x8dc8a5e3…98aa`](https://testnet.bscscan.com/tx/0x8dc8a5e335a961d057bc83fbe50a18085eafd6dd94e263b2a1d402209b1f98aa) |
| Vote #1 (Ben, sealed) | [`0x91950d8e…9fe6`](https://testnet.bscscan.com/tx/0x91950d8e9c81190189ed238624d06e296d135e31ec775ece21008393406b9fe6) |
| Vote #1 (Chen, sealed) | [`0x79e6c1ec…3ee5`](https://testnet.bscscan.com/tx/0x79e6c1ecbb739e11b17c1b3e9b55509dca4c2c5c3adda5d587aceeb0f2ae3ee5) |
| Close #1 (all signers voted, before the deadline) | [`0x06063640…8a8d`](https://testnet.bscscan.com/tx/0x06063640b5f3ece0ba8276f064d8a0a0d3797fcfa68ddad8078ddf8f54e68a8d) |
| Finalize #1, passed and paid | [`0xaf0dceb2…ac48`](https://testnet.bscscan.com/tx/0xaf0dceb24decce6637ec75fe9fbce24661f5705624da236e69774a6d63bcac48) |
| Propose #2 | [`0xd1aa6059…db22`](https://testnet.bscscan.com/tx/0xd1aa605994d3a874a96abd62db16b2a68cfe504a7cbe8d50118a592b8786db22) |
| Vote #2 (Ana, sealed) | [`0x860df152…167e`](https://testnet.bscscan.com/tx/0x860df15290d9333320dc6bb5b0fae2765d4985b8436d27cfd46845e0a9ce167e) |
| Vote #2 (Ben, sealed) | [`0x14641349…6ae5`](https://testnet.bscscan.com/tx/0x14641349659a7419b2699d9575fa4149a24bbb789ee36c0940973efffd8c6ae5) |
| Close #2 (after the deadline) | [`0x2b96a96e…bb0b`](https://testnet.bscscan.com/tx/0x2b96a96e29ebc4dd2d4fd19a980f43cf040980bb1d50789d59d1043b6c8ebb0b) |
| Finalize #2, rejected | [`0x526c463e…f085`](https://testnet.bscscan.com/tx/0x526c463eb6d772a1a8f6456cd4b4ac238a45a1807371fec586419e0133fff085) |

| The recorded run in the app | Each step on BscScan |
|---|---|
| <img src="docs/readme/app-replay.jpg" alt="Recorded run: 13 transactions in order, the sealed treasury balance and both proposals with each vote shown as sealed" width="100%"> | Every row links to its transaction. The amounts, votes and count show only as ciphertext handles; the result bit is the only thing decrypted. |

## Try it in three minutes

Open **[conclave-eight-delta.vercel.app/app](https://conclave-eight-delta.vercel.app/app)**.

| Section | What you need | What happens |
|---|---|---|
| **Councils** | A browser wallet and about 0.005 tBNB ([faucet](https://www.bnbchain.org/en/testnet-faucet)) | The live app on BSC testnet. **New council → Test council** sets up a real 2 of 3 council in about a minute: you, plus two labelled test co-signers in your browser, Ben and Chen, with 50 test cUSDC in the treasury. Propose a payment, vote, and the co-signers take their turn, count and settle. You sign three times. A custom council uses wallets you choose |
| **Recorded run** | Nothing | The demo run above, step by step, with every transaction linked. "Read contract" reads the council from BSC testnet in your browser |
| **Sandbox** | Nothing | A simulated council that runs without a wallet. It says so on screen, and nothing is sent on chain |

Without a wallet you can still open the demo treasury from **Councils** and read it straight from the chain.

| Councils | Council dashboard |
|---|---|
| <img src="docs/readme/app-live.jpg" alt="Councils: your councils, the demo treasury and your encrypted test cUSDC" width="100%"> | <img src="docs/readme/app-council.jpg" alt="A council dashboard: encrypted treasury, proposals, sealed ballots and the result" width="100%"> |
| Your councils, and a test council in one click. | Proposals, sealed ballots, and only pass or fail made public. |

Encryption runs in your tab with `@zama-fhe/sdk`. Test cUSDC is free to mint and wrap. Nothing here touches mainnet or real money.

## Run it locally

Requires Node 22 or newer.

```bash
git clone https://github.com/SannyDermawan/Conclave && cd Conclave
npm install
npm test          # contract tests on a local FHEVM
npm run dev       # web app on http://localhost:5173
npm run build     # production build of the web app
```

To repeat the testnet run, put testnet-only keys in an env file outside the repo and run:

```bash
cd web
CONCLAVE_SECRETS=/path/to/testnet.env NODE_USE_ENV_PROXY=1 node scripts/flow.ts --network bscTestnet
```

The file needs `TESTNET_DEPLOYER_KEY`, funded with a little tBNB. The script creates the other signer keys in the same file if they are missing and never prints them. It writes `web/src/data/replay.bscTestnet.json`, which the recorded run reads.

## Tests

| Suite | Command | Result |
|---|---|---|
| Contracts on a local FHEVM (Hardhat 3, `@fhevm/hardhat-plugin-v3`) | `npm test` | 22 passing, 0 failing |
| Type check and production build of the web app | `cd web && npx tsc --noEmit -p . && npx vite build` | passes |
| The same flow on BSC testnet | `node web/scripts/flow.ts --network bscTestnet`, see [proof](#on-chain-proof) | one proposal passed, one rejected |

The contract tests cover:

- **Factory:** signer count from 2 to 7, no duplicate or zero signers, a threshold from 1 to n.
- **Access and timing:** non-signers cannot propose, vote or read the balance; one vote per signer; no vote after the deadline; no count while a signer can still vote; an early count once everyone voted, only once; the voting period limits; no finalize before close.
- **Tally and settlement:** threshold 1 and threshold n, everyone rejecting, silent signers counting as Reject, a proof from another proposal rejected, a tampered result rejected, finalize running once, and the zero-transfer case.
- **Who can decrypt what:** nobody can decrypt the tally, only the contract and signers can decrypt the amount, a signer reads back only their own vote, and the balance is shared on request.

## Repository structure

| Part | What it is |
|---|---|
| [`contracts/contracts/Conclave.sol`](contracts/contracts/Conclave.sol) | The council: propose, vote, close, finalize, shareBalance |
| [`contracts/contracts/ConclaveFactory.sol`](contracts/contracts/ConclaveFactory.sol) | Deploys councils, no admin |
| [`contracts/test/Conclave.ts`](contracts/test/Conclave.ts) | 22 tests |
| [`web/src/pages/`](web/src/pages/) | The landing page and `/app` |
| [`web/src/components/app/`](web/src/components/app/) | The app: shell, councils, council dashboard and test councils |
| [`web/src/lib/chain/`](web/src/lib/chain/) | Every contract call, the wallet connection and the Zama SDK relayer, shared by the app and the flow script |
| [`web/scripts/flow.ts`](web/scripts/flow.ts) | The recorded testnet run |
| [`docs/RESEARCH.md`](docs/RESEARCH.md) | Sources, versions, addresses and open questions |
| [`DESIGN.md`](DESIGN.md) | Design system and screen specs |

The 3D scene in the landing hero was rendered in Blender for this project.

## Business model and go-to-market

Conclave is free on BSC testnet today, with no users or revenue yet. The plan below is a proposal; the plans are **coming soon** and nothing is for sale.

**Who it is for.** Small groups that approve stablecoin payments together and are hurt when votes or amounts are public:

1. Grant committees and ecosystem councils on BNB Chain, where a visible Reject damages relationships.
2. Crypto-native startups and Web3 teams, whose salaries and vendor rates are readable by anyone today.
3. Investment clubs, small DAOs and family offices that hold stablecoins.

**How it makes money.** The contracts stay open source (MIT) and free to deploy. Revenue would come from a hosted plan per council that covers Zama protocol fees and BSC gas up to a monthly cap.

| Plan | Proposed price (USD) | Includes |
| --- | --- | --- |
| Community | Free | Open-source contracts and app, 1 council, signers pay their own gas and Zama fees |
| Starter | $19 per council per month | Up to 5 signers, 10 proposals a month with fees covered, notifications |
| Team | $49 per council per month | Up to 7 signers, 30 proposals a month with fees covered, address book, accounting export |
| Organization | $199 per month | Up to 10 councils, payroll batches, read-only auditor access |
| Enterprise | Custom | Dedicated relayer, uptime commitment, compliance controls |

For comparison, Squads Business is $49 a month and Safe Pro starts at €189 a month; neither hides votes or amounts.

**Unit cost.** Zama charges per encrypted input and per decryption, not for FHE compute. A 2 of 3 proposal uses 4 encrypted inputs (the amount and 3 votes) and about 4 decryptions, which comes to roughly $0.03 to $2.40 at the initial fee ranges in Zama's litepaper. At the high end, the covered proposals would cost more than the plan price, so final prices wait for measured mainnet costs and Zama's discounted developer plans.

**Go-to-market.**

1. **Hackathon (now to Jan 16, 2027).** Line up design partners from the BNB and Zama builder communities.
2. **Testnet pilots.** 5 to 10 councils, free, while applying to BNB Chain Grants and MVB and scoping an audit.
3. **Guarded mainnet beta.** Once the audit is done, Zama is live on BSC mainnet (planned for 2027) and a confidential stablecoin is available, with a cap per council.
4. **General availability.** Open all plans; integrate with wallets and custodians on BNB Chain.

**What we track.** Proposals finalized per month (the north star), active councils, vote completion and protocol cost per proposal. Treasury value stays encrypted by design, so we count decisions, not dollars.

## Constraints and roadmap

**Known constraints**

- 2 to 7 signers per council. Members and the rule are fixed once a council is created.
- One token, cUSDC. One vote per signer, and a vote cannot be changed.
- In a small council, the result plus who voted can hint at individual votes.
- Not audited.

**Before mainnet**

- An independent audit of `Conclave.sol`.
- A real confidential stablecoin in place of the test cUSDC mock.
- A relayer setup for production traffic, which may need an API key kept off the client.
- A decision on small councils, where the result can hint at individual votes.

## Built for

The BNB Privacy Hackathon, Zama track. Testnet only, not audited, no real money.

- Pitch video: [YouTube, 2:32](https://www.youtube.com/watch?v=qHjzFK7-Td8)
- Thread: [on X](https://x.com/saypotsan/status/2134318321671795181)
- Live app: [conclave-eight-delta.vercel.app](https://conclave-eight-delta.vercel.app)

## License

[MIT](LICENSE). Third-party libraries keep their own licenses: Zama's `@fhevm/solidity` and `@zama-fhe/sdk` are BSD-3-Clause-Clear, and OpenZeppelin's contracts are MIT.
