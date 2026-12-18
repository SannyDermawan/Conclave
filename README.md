# Conclave

**Decide together. Vote alone.**
Amounts sealed. Votes sealed. Only the result comes out.

Conclave is a multisig treasury on BSC testnet built with Zama's FHEVM. Signers propose payments with an encrypted amount and vote Approve or Reject with an encrypted ballot. After the deadline the contract counts the votes on ciphertext and reveals one bit: passed or not. If it passed, the treasury pays the recipient in confidential cUSDC.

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
5. **Count.** After the deadline anyone can call `close`. The contract computes `FHE.ge(yes, threshold)` and marks only that result bit as publicly decryptable. Signers who did not vote count as Reject. Counting before the deadline reverts, even if everyone has voted.
6. **Settle.** Anyone fetches the KMS-signed decryption of that bit from Zama's relayer and calls `finalize`. The contract checks the signature against this proposal's own handle with `FHE.checkSignatures`, then pays the encrypted amount if it passed. `finalize` runs once.

## Confidentiality design

| Data | On chain as | Who can decrypt |
| --- | --- | --- |
| Payment amount | `euint64` | The council contract and its signers |
| Each signer's vote | `ebool` | Only that signer, to read back their own vote. The contract holds it only to add it to the count |
| Approve count | `euint8` | Nobody. It is never made decryptable, not even to signers |
| Pass or fail | `ebool`, made public at `close` | Everyone, after the deadline, through the KMS |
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
| ConclaveFactory | [`0x8E78eE3385bd57B0415a03B9f6bf39a70f6B8E93`](https://testnet.bscscan.com/address/0x8E78eE3385bd57B0415a03B9f6bf39a70f6B8E93) |
| Demo council, 2 of 3 | [`0xb9975Be57D744aBE81CE158e67AFE7eDCeAFd351`](https://testnet.bscscan.com/address/0xb9975Be57D744aBE81CE158e67AFE7eDCeAFd351) |
| cUSDCMock (Zama) | [`0xbD875FBC6048461f703691793049Da082CeF9e78`](https://testnet.bscscan.com/address/0xbD875FBC6048461f703691793049Da082CeF9e78) |

The demo run, recorded with `web/scripts/flow.ts` on Dec 18, 2026. Proposal 1 (12.5 cUSDC, two approvals, one rejection) passed and paid. Proposal 2 (30 cUSDC, one approval, one rejection, one signer silent) was rejected and paid nothing. Afterwards a signer decrypted the treasury: funded with 50 cUSDC, left with 37.5.

| Step | Transaction |
| --- | --- |
| create council (2 of 3) | [`0x0475cbfb…f539`](https://testnet.bscscan.com/tx/0x0475cbfb2a2ff194eeb23282ee39695080026d0b8b539e4e311f5fa8fffbf539) |
| fund treasury (amount sealed) | [`0x31f18bdb…c201`](https://testnet.bscscan.com/tx/0x31f18bdbbce693ae244e26bbf78284a1faf505d7aa0547b8bad950bcda0fc201) |
| propose #1 | [`0x41a7f228…e3fc`](https://testnet.bscscan.com/tx/0x41a7f228d267efc579f3255932b6ad6635e568f785dd3252335ebcc0b619e3fc) |
| vote #1 (Ana, sealed) | [`0x973149b8…bed3`](https://testnet.bscscan.com/tx/0x973149b8310097b8399292b0e5aa44ef05c276d7e430ca03f830abb48429bed3) |
| vote #1 (Ben, sealed) | [`0x66ab8edf…1ad1`](https://testnet.bscscan.com/tx/0x66ab8edfd6679b2b77cf53037dc1ded72c9a59f9dc9d9882c38af01565541ad1) |
| vote #1 (Chen, sealed) | [`0x54f5d236…2306`](https://testnet.bscscan.com/tx/0x54f5d2360f82357c48f0ea2b2b0dcf16f264fa023fae3a99773b15212f8a2306) |
| propose #2 | [`0x02d21eb3…f3e3`](https://testnet.bscscan.com/tx/0x02d21eb30c725a0056a0c2bff8ad547eaaeaf8ef5343aacaa98c3d039f7af3e3) |
| vote #2 (Ana, sealed) | [`0x8a8d9e6a…6546`](https://testnet.bscscan.com/tx/0x8a8d9e6a73f5e8b664621092209cd9b30d17b6ac3981a90d3ade98a189b26546) |
| vote #2 (Ben, sealed) | [`0xf5ad72c5…3d61`](https://testnet.bscscan.com/tx/0xf5ad72c50f3f7e6cd0cb2dbedc3e929a2b30f49ee560dd91fd4f4d15b54f3d61) |
| close #1 | [`0x5261cebf…8946`](https://testnet.bscscan.com/tx/0x5261cebf84d8d1c22b3be3bcd7cf70440ffd57e96163dec2e04ac0a3fbab8946) |
| finalize #1, passed | [`0x4ddb9944…66a0`](https://testnet.bscscan.com/tx/0x4ddb99445d826c1457ab1446dd147ce7b77a4eda46abb15f1b318593126966a0) |
| close #2 | [`0xdf04f867…ee9c`](https://testnet.bscscan.com/tx/0xdf04f8675522438403124c50182fb2040ed31c5fe7059f52f9493b06cb70ee9c) |
| finalize #2, rejected | [`0x293f8087…f789`](https://testnet.bscscan.com/tx/0x293f8087aca10b38b37770c5edc19cea1ec8f2c58303a2284c531db7464af789) |

## The app

`/app` has three modes:

- **Replay** walks through the demo run above, step by step, with every transaction linked to BscScan. "Read contract" reads the council from BSC testnet in your browser and shows the ciphertext handles for the amounts, the approve count and the result bit.
- **Live** uses your own browser wallet on BSC testnet. You can mint and wrap test cUSDC, create a council with the wallets you choose, fund it, propose, vote, count after the deadline, settle, and decrypt what you are allowed to see. Encryption runs in your tab with `@zama-fhe/sdk`; your wallet signs every transaction. You need a little tBNB for gas.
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

Contract tests run on Hardhat 3 with `@fhevm/hardhat-plugin-v3`, which provides a local FHEVM. Latest result: **21 passing, 0 failing**. They cover access and timing (no early count, one vote per signer, no vote after the deadline), the tally at different thresholds, silent signers counting as Reject, a proof from another proposal being rejected, a tampered result being rejected, finalize running once, the zero-transfer case, and who can decrypt what.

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
  test/Conclave.ts                21 tests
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
