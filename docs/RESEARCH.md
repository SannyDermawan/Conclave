# Research notes

Last updated: 2026-12-18. This file records what was checked against official sources before building Conclave, where those sources disagree with our plan, and what is still unverified.

Priority when sources disagree: official hackathon rules and Zama documentation first, then our product spec, then Zama skill suggestions.

## 1. Hackathon rules (Zama track)

Source: the HackQuest page for the BNB Privacy Hackathon, Zama track.

| Item | Value |
| --- | --- |
| Submission deadline | Jan 15, 2027, 23:59 UTC |
| Winners announced | Jan 22, 2027 |
| Prize pool | 10,000 cUSDT, split 3,500 / 2,500 / 2,000 / 1,000 / 1,000 (organizers may adjust) |
| Network | BSC testnet (chain id 97) |
| Office hours | Dec 22, 2026, 10:00 UTC (registration on Luma) |
| Support | developer@zama.org and the Zama Telegram group linked from the track page |

Judging criteria:

1. Use case
2. Confidentiality design: "Explain what stays encrypted and who can decrypt it."
3. End-to-end functionality
4. User experience
5. Mainnet readiness

Required deliverables:

- Contracts deployed on BSC testnet and a live web demo
- Contract and frontend source code
- Documentation
- A video pitch of 3 minutes or less
- An X thread or article

The submission form asks for four links: codebase, app website, X post and video pitch.

## 2. Zama protocol on BSC testnet

### 2.1 Package versions

| Package | Version | Note |
| --- | --- | --- |
| `@fhevm/solidity` | 0.14.9 (npm tag `next`) | First line with `ZamaBscConfig`. The npm `latest` tag (0.13.4) has no BSC config. |
| `@openzeppelin/confidential-contracts` | 0.5.3 | ERC-7984. Peer-depends on `@fhevm/solidity` 0.11.1, so an `overrides` entry is needed. |
| `@fhevm/hardhat-plugin-v3` | 0.14.2 | Hardhat 3 plugin. Peers: `hardhat ^3`, `viem ^2.55`, `@fhevm/sdk ^0.14.9`. |
| `@fhevm/hardhat-plugin` | 0.4.2 | Legacy Hardhat 2 path. Peers pin `@fhevm/solidity` 0.11.1 and the deprecated relayer SDK. Not used. |
| `@zama-fhe/sdk` | 3.9.2 | Browser and Node SDK. Has a `bscTestnet` preset. |
| `@zama-fhe/react-sdk` | 3.9.2 | React bindings. |
| `@zama-fhe/relayer-sdk` | 0.4.5 | Deprecated in favour of `@zama-fhe/sdk`. Not used. |

### 2.2 Protocol addresses (chain 97)

Cross-checked in three places: the Zama docs page for core contracts, the `ZamaBscConfig` constants in `@fhevm/solidity` 0.14.9, and the Zama protocol registry (`zama-ai/protocol-registry`, `testnet.json`). All three agree.

| Contract | Address |
| --- | --- |
| ACL | `0x9Adac873Ae2f737AF011f0778305Cff0B220ac36` |
| FHEVM executor (coprocessor) | `0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08` |
| KMS verifier | `0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB` |
| Input verifier | `0xDd378841F0125656b97818d9d371e1027Df4c424` |
| HCU limit | `0x7bDfa66E82659de3e47C6bc69E97B82f7142441E` |
| Protocol config | `0xC320dd3d4e15D8E4c20dff42fE09Aa936A88b3ED` |
| Pauser set | `0x50BE8E5f57bd7A8A22fEfd0340Bbe8b425A4a1A3` |
| Testnet DAO (owns the ACL) | `0xE3c1b892FfC56d7653c7F9c76Bc2D91AEe768d17` |

Gateway testnet: chain id 10901. Decryption `0x5D8BD78e2ea6bbE41f26dFe9fdaEAa349e077478`, input verification `0x483b9dE06E4E4C7D35CCf5837A1668487406D955`.

SDK `bscTestnet` preset: relayer `https://relayer.testnet.zama.org`, RPC `https://bsc-testnet.bnbchain.org`.

### 2.3 Confidential token on BSC testnet

From the registry and the Zama docs apps page:

| Contract | Address | Note |
| --- | --- | --- |
| cUSDCMock (ERC-7984 wrapper) | `0xbD875FBC6048461f703691793049Da082CeF9e78` | 6 decimals, deployed at block 143691546 |
| USDCMock (underlying ERC-20) | `0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC` | Open `mint(address,uint256)`, checked on chain |
| Wrappers registry | `0x84c5B9669b1BA109D31096c64AFEF1473Ac4Db43` | Lists the chain's confidential wrappers |

Conclave holds cUSDCMock. It does not deploy a token of its own.

### 2.4 FHE API facts that shape the contract

- Encrypted inputs come in as `externalEuint64` / `externalEbool` plus a proof and are converted with `FHE.fromExternal`. Since 0.14 this no longer grants the caller transient access, so ACL grants must be explicit.
- ACL: `FHE.allowThis`, `FHE.allow(handle, account)`, `FHE.allowTransient(handle, account)`.
- Public reveal flow:
  1. The contract calls `FHE.makePubliclyDecryptable` on the handle and stores it.
  2. Off chain, the SDK's public decryption returns the clear value and a KMS proof.
  3. The contract calls `FHE.checkSignatures(handles, abi.encode(values), proof)` with the stored handle. It reverts on a bad proof. The contract then advances its stage, so settlement runs once.
- ERC-7984 `confidentialTransfer(to, euint64)` requires the caller to be allowed on the amount. Conclave must call `FHE.allowTransient(amount, token)` first.
- ERC-7984 does not revert on insufficient balance. It silently transfers an encrypted zero. The returned `transferred` handle is what actually moved.

## 3. Conflicts and decisions

| # | Topic | What we found | Decision |
| --- | --- | --- | --- |
| 1 | Solidity library version | npm `latest` (0.13.4) has no BSC support. `ZamaBscConfig` exists only in 0.14.9 (`next`). | Pin `@fhevm/solidity` 0.14.9. Matches the spec. |
| 2 | Peer dependency pins | OpenZeppelin confidential contracts 0.5.3 peer-pins `@fhevm/solidity` 0.11.1. | Use an npm `overrides` entry and run the full test suite against 0.14.9. |
| 3 | Test toolchain | The legacy Hardhat 2 plugin is pinned to old packages. Zama skills recommend Hardhat 3 with `@fhevm/hardhat-plugin-v3`. | Use Hardhat 3 and `@fhevm/hardhat-plugin-v3` 0.14.2. |
| 4 | Relayer API key | The SDK README says browser apps "should proxy relayer requests through their backend so the relayer API key stays server-side". Our rules forbid a backend. Auth is optional in the SDK types. | Checked on Dec 18, 2026: the BSC testnet relayer accepted encryption, public decryption and user decryption with no key, from Node and from the browser, and it sends CORS headers for our app's origin. No backend needed for testnet. Still asking at office hours (Q1) about production. |
| 5 | Relayer SDK | `@zama-fhe/relayer-sdk` is deprecated. | Use `@zama-fhe/sdk` 3.9.2. |
| 6 | Insufficient treasury balance | A passed proposal larger than the treasury balance transfers an encrypted zero without reverting. | Record the `transferred` handle in the proposal, grant signers access to it, and say plainly in the UI and leak list that execution can move zero. |
| 7 | Test token minting | The USDCMock mint function is not described in the docs. | Checked on chain: `mint(address,uint256)` is open, and cUSDCMock `wrap(to, amount)` wraps 1:1. Live mode uses both. |

## 4. Competitor check

Date: 2026-12-18. Source: the HackQuest project gallery.

- Zama track: all 33 projects on all 3 pages were read. None is a confidential multisig or a secret-vote treasury.
- Closest entry: SealedTreasury. It encrypts contributions and totals and has Treasurer and Auditor roles. It has no multisig, no proposals and no voting.
- Others checked:
  - VeilBooks has CFO-only approvals and a sealed-bid RFP escrow, but no voting.
  - CipherPay Shield lists multisig payroll approvals only as a future goal.
  - CloakVault has no governance.
- The remaining Zama entries are payroll, payments, sealed bids, prediction markets, agent payments and launchpads.
- Other tracks: the gallery has about 130 projects across 11 pages. Only the first all-track page was scanned, so other tracks are not fully covered yet.

Result: no exact match. Building continues.

## 5. Questions for Zama office hours (Dec 22, 2026, 10:00 UTC)

1. Does the BSC testnet relayer at `relayer.testnet.zama.org` require an API key for a static browser app with no backend? If it does, is there a public testnet key or a keyless path for hackathon demos?
2. Is `@fhevm/solidity` 0.14.9 the right version for BSC testnet today, and will it stay compatible through Jan 15, 2027?
3. With `@fhevm/hardhat-plugin-v3`, what is the recommended way to test public decryption with `FHE.checkSignatures` in mock mode?
4. What is the mint function on USDCMock `0xF468…24DC`? What wrap rate does cUSDCMock use, and does it have any mint or faucet limits?
5. How stable are the testnet relayer and KMS on BSC testnet? Is there a status page or a known maintenance window before the deadline?
6. Are there HCU limits per transaction on BSC testnet that a tally of up to 7 encrypted votes (`select` plus `add` per vote, one `ge` at close) could hit?
7. Does user decryption support ERC-1271 smart-account signers, or only EOAs?
8. For "mainnet readiness", which mainnet checks do judges expect a testnet-only project to document?

## 6. Checked on BSC testnet

Once the hosts were allowed, these were checked on Dec 18, 2026:

- USDCMock has an open `mint(address,uint256)`; cUSDCMock wraps 1:1 and has 6 decimals.
- ConclaveFactory deployed at `0xc694C672a1d4cFC3EEeaA23979f75B1941a369DF`. An earlier factory, `0x8E78eE3385bd57B0415a03B9f6bf39a70f6B8E93`, only allowed counting after the deadline; the PRD allows counting once every signer has voted, so the contract was changed and redeployed.
- The full flow ran on chain from Node: one proposal passed and paid, one was rejected and paid nothing, a signer read back their own vote, and a signer decrypted the treasury balance. Hashes are in the README.
- The same flow ran from the browser in Live mode with an injected test wallet, including encryption in a Web Worker, public decryption for `finalize`, and user decryption with a signed permit.

Still open: the office hours questions in section 5, mainly production relayer access and HCU limits for larger councils.
