const fs = require("fs");
const path = require("path");
const solc = require("solc");

const ROOT = path.resolve(__dirname, "..");
const SOURCE_PATH = path.join(ROOT, "contracts", "AgenticRootstock.sol");
const OUT_DIR = path.join(ROOT, "artifacts");

function findImport(importPath) {
  const candidate = path.join(ROOT, "node_modules", importPath);
  if (fs.existsSync(candidate)) {
    return { contents: fs.readFileSync(candidate, "utf8") };
  }
  return { error: "File not found: " + importPath };
}

const input = {
  language: "Solidity",
  sources: {
    "AgenticRootstock.sol": { content: fs.readFileSync(SOURCE_PATH, "utf8") },
  },
  settings: {
    optimizer: { enabled: true, runs: 200 },
    outputSelection: { "*": { "*": ["abi", "evm.bytecode.object"] } },
  },
};

const output = JSON.parse(
  solc.compile(JSON.stringify(input), { import: findImport })
);

const errors = (output.errors || []).filter((e) => e.severity === "error");
if (errors.length) {
  for (const e of errors) console.error(e.formattedMessage);
  process.exit(1);
}

const contract = output.contracts["AgenticRootstock.sol"]["AgenticRootstock"];
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(
  path.join(OUT_DIR, "AgenticRootstock.abi.json"),
  JSON.stringify(contract.abi, null, 2)
);
fs.writeFileSync(
  path.join(OUT_DIR, "AgenticRootstock.bin"),
  contract.evm.bytecode.object
);

const sizeBytes = contract.evm.bytecode.object.length / 2;
console.log("OK abi=" + path.relative(ROOT, path.join(OUT_DIR, "AgenticRootstock.abi.json")));
console.log("OK bin=" + path.relative(ROOT, path.join(OUT_DIR, "AgenticRootstock.bin")) +
  " size=" + sizeBytes + " bytes");
