const fs = require("fs");
const path = require("path");
const {
  createPublicClient,
  http,
  defineChain,
  formatEther,
  formatUnits,
  isAddress,
} = require("viem");

const ROOT = path.resolve(__dirname, "..");
require("dotenv").config({ path: path.join(ROOT, ".env") });

const rskTestnet = defineChain({
  id: 31,
  name: "Rootstock Testnet",
  nativeCurrency: { name: "Test Smart Bitcoin", symbol: "tRBTC", decimals: 18 },
  rpcUrls: { default: { http: [process.env.RSK_TESTNET_RPC_URL] } },
});

const TOKEN = process.env.TOKEN_ADDRESS;
const HOLDERS = (process.env.HOLDERS || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

if (!TOKEN || !isAddress(TOKEN)) {
  console.error("TOKEN_ADDRESS not set or invalid in .env");
  process.exit(1);
}
if (HOLDERS.length === 0) {
  console.error("HOLDERS not set in .env (comma-separated 0x… addresses to check)");
  process.exit(1);
}

const abi = JSON.parse(
  fs.readFileSync(path.join(ROOT, "artifacts/AgenticRootstock.abi.json"), "utf8")
);

(async () => {
  const client = createPublicClient({ chain: rskTestnet, transport: http() });

  const [name, symbol, decimals, totalSupply, contractSelf, ...balances] = await Promise.all([
    client.readContract({ address: TOKEN, abi, functionName: "name" }),
    client.readContract({ address: TOKEN, abi, functionName: "symbol" }),
    client.readContract({ address: TOKEN, abi, functionName: "decimals" }),
    client.readContract({ address: TOKEN, abi, functionName: "totalSupply" }),
    client.readContract({ address: TOKEN, abi, functionName: "balanceOf", args: [TOKEN] }),
    ...HOLDERS.map((h) =>
      client.readContract({ address: TOKEN, abi, functionName: "balanceOf", args: [h] })
    ),
  ]);

  console.log("Token:        ", TOKEN);
  console.log("Name/Symbol:  ", name + " (" + symbol + "), decimals=" + decimals);
  console.log("totalSupply:  ", formatUnits(totalSupply, decimals), symbol);
  console.log("contract self:", formatUnits(contractSelf, decimals), symbol);

  let sum = contractSelf;
  for (let i = 0; i < HOLDERS.length; i++) {
    const h = HOLDERS[i];
    const bal = balances[i];
    const rbtc = await client.getBalance({ address: h });
    sum += bal;
    console.log("  " + h);
    console.log("    ARSK:  ", formatUnits(bal, decimals));
    console.log("    tRBTC: ", formatEther(rbtc));
  }

  const consistent = sum === totalSupply;
  console.log("\nsum(holders + contract) =", formatUnits(sum, decimals), symbol);
  console.log("equals totalSupply?      ", consistent);
  if (!consistent) {
    console.error("\nFAIL: token accounting does not balance");
    process.exit(1);
  }
  console.log("\nOK: state is consistent");
})().catch((e) => {
  console.error("ERROR:", e.shortMessage || e.message);
  process.exit(1);
});
