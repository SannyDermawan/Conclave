// Deploys ConclaveFactory on BSC testnet, wired to Zama's cUSDCMock.
// Usage: npx hardhat run scripts/deploy.ts --network bscTestnet
// Needs BSC_TESTNET_RPC_URL and TESTNET_DEPLOYER_KEY (testnet-only key, kept out of the repo).
import { writeFileSync, mkdirSync } from "node:fs";
import { network } from "hardhat";

// Source: Zama protocol registry (testnet.json, BNB_CONFIDENTIAL_USDC_MOCK). See docs/RESEARCH.md.
const CUSDC_MOCK_BSC_TESTNET = "0xbD875FBC6048461f703691793049Da082CeF9e78";

const { ethers } = await network.create();
const { chainId } = await ethers.provider.getNetwork();
if (chainId !== 97n) throw new Error(`Refusing to deploy: expected BSC testnet (97), got chain ${chainId}`);

const [deployer] = await ethers.getSigners();
console.log(`Deployer ${deployer.address}`);

const factory = await ethers.deployContract("ConclaveFactory", [CUSDC_MOCK_BSC_TESTNET]);
const receipt = await factory.deploymentTransaction()!.wait();
const address = await factory.getAddress();
console.log(`ConclaveFactory ${address} (tx ${receipt!.hash}, block ${receipt!.blockNumber})`);

mkdirSync("deployments", { recursive: true });
writeFileSync(
  "deployments/bscTestnet.json",
  JSON.stringify(
    { chainId: 97, token: CUSDC_MOCK_BSC_TESTNET, factory: address, deployTx: receipt!.hash, block: receipt!.blockNumber },
    null,
    2,
  ) + "\n",
);
