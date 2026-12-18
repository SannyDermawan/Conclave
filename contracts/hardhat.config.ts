import fhevmPlugin from "@fhevm/hardhat-plugin-v3";
import hardhatToolboxMochaEthers from "@nomicfoundation/hardhat-toolbox-mocha-ethers";
import { configVariable, defineConfig } from "hardhat/config";

// Optional: point at a local solc binary when the compiler download host is unreachable.
const solcPath = process.env.SOLC_PATH;

export default defineConfig({
  plugins: [hardhatToolboxMochaEthers, fhevmPlugin],
  solidity: {
    version: "0.8.28",
    ...(solcPath ? { path: solcPath } : {}),
    // FHEVM needs at least the Cancun EVM version.
    settings: { evmVersion: "cancun", optimizer: { enabled: true, runs: 200 } },
  },
  networks: {
    bscTestnet: {
      type: "http",
      chainType: "l1",
      chainId: 97,
      url: configVariable("BSC_TESTNET_RPC_URL"),
      // Testnet-only deployer key, read from the environment or the Hardhat keystore. Never committed.
      accounts: [configVariable("TESTNET_DEPLOYER_KEY")],
    },
  },
});
