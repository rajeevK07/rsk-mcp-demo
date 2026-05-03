const fs = require("fs");
const path = require("path");
const {
  createPublicClient,
  createWalletClient,
  http,
  defineChain,
  formatEther,
} = require("viem");
const { privateKeyToAccount } = require("viem/accounts");

const ROOT = path.resolve(__dirname, "..");
require("dotenv").config({ path: path.join(ROOT, ".env") });

const INITIAL_SUPPLY = 1_000_000n * 10n ** 18n;

const rskTestnet = defineChain({
  id: 31,
  name: "Rootstock Testnet",
  nativeCurrency: { name: "Test Smart Bitcoin", symbol: "tRBTC", decimals: 18 },
  rpcUrls: { default: { http: [process.env.RSK_TESTNET_RPC_URL] } },
});

(async () => {
  const abiPath = path.join(ROOT, "artifacts/AgenticRootstock.abi.json");
  const binPath = path.join(ROOT, "artifacts/AgenticRootstock.bin");
  if (!fs.existsSync(abiPath) || !fs.existsSync(binPath)) {
    console.error("Artifacts missing. Run `npm run compile` first.");
    process.exit(1);
  }

  const abi = JSON.parse(fs.readFileSync(abiPath, "utf8"));
  let bytecode = fs.readFileSync(binPath, "utf8").trim();
  if (!bytecode.startsWith("0x")) bytecode = "0x" + bytecode;

  if (!process.env.PRIVATE_KEY) {
    console.error("PRIVATE_KEY not set in .env");
    process.exit(1);
  }
  const pk = process.env.PRIVATE_KEY.startsWith("0x")
    ? process.env.PRIVATE_KEY
    : "0x" + process.env.PRIVATE_KEY;
  const account = privateKeyToAccount(pk);

  const publicClient = createPublicClient({ chain: rskTestnet, transport: http() });
  const walletClient = createWalletClient({ chain: rskTestnet, transport: http(), account });

  const balance = await publicClient.getBalance({ address: account.address });
  console.log("deployer:", account.address);
  console.log("balance: ", formatEther(balance), "tRBTC");

  const args = [account.address, INITIAL_SUPPLY];
  console.log("constructor args:");
  console.log("  initialHolder:", args[0]);
  console.log("  initialSupply:", args[1].toString(), "(=", formatEther(args[1]), "ARSK)");

  const hash = await walletClient.deployContract({ abi, bytecode, args });
  console.log("\ntx hash:", hash);

  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") {
    console.error("Deployment reverted");
    process.exit(1);
  }

  console.log("contract:  ", receipt.contractAddress);
  console.log("block:     ", receipt.blockNumber.toString());
  console.log("gasUsed:   ", receipt.gasUsed.toString());
  console.log("explorer:  https://explorer.testnet.rootstock.io/address/" + receipt.contractAddress);
  console.log("\nSet TOKEN_ADDRESS=" + receipt.contractAddress + " in .env to use scripts/verify-state.js");
})().catch((e) => {
  console.error("DEPLOY ERROR:", e.shortMessage || e.message);
  if (e.cause) console.error("cause:", e.cause.shortMessage || e.cause.message);
  process.exit(1);
});
