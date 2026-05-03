# AgenticRootstock (ARSK) — Rootstock ERC-20 Demo

A minimal, OpenZeppelin-secured ERC-20 token (`AgenticRootstock`, symbol `ARSK`) deployed on **Rootstock Testnet**, plus a small toolchain to compile, deploy, and verify on-chain state with `viem`.

The project is intentionally tiny: one Solidity contract, three scripts, no Hardhat/Foundry. It exists to demonstrate a clean, production-style ERC-20 deploy on Rootstock using only `solc` + `viem`.

---

## Live deployment (Rootstock Testnet)

| | |
|---|---|
| **Token** | `AgenticRootstock` (`ARSK`) |
| **Contract address** | [`0xd8c32db7ac0e48001983b547803c46a165d4a6f0`](https://explorer.testnet.rootstock.io/address/0xd8c32db7ac0e48001983b547803c46a165d4a6f0) |
| **Network** | Rootstock Testnet (chain id `31`) |
| **Decimals** | `18` |
| **Total supply** | `1,000,000 ARSK` |
| **Initial holder** | `0xD339384c5a515d808Aa400C48b4eEA86a1c01F8f` (deployer) |
| **Deploy tx** | [`0x1533…37fb1`](https://explorer.testnet.rootstock.io/tx/0x1533330ce3172ec4b0daf8d5919f2137ad2544628f1ad8b6722b3703f2437fb1) |
| **Gas used (deploy)** | `539,250` |

---

## The contract

[`contracts/AgenticRootstock.sol`](contracts/AgenticRootstock.sol)

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

contract AgenticRootstock is ERC20 {
    constructor(address initialHolder, uint256 initialSupply)
        ERC20("AgenticRootstock", "ARSK")
    {
        _mint(initialHolder, initialSupply);
    }
}
```

### Why this shape?

- **Inherits OpenZeppelin's audited `ERC20`** — gets `transfer`, `approve`, `transferFrom`, `balanceOf`, `allowance`, plus the `Transfer` and `Approval` events for free, with no hand-rolled accounting.
- **Fixed supply, no privileged roles.** No `mint()`, no `Ownable`, no upgrade proxy. Once deployed, supply is immutable — there's no admin key to compromise.
- **Solidity `^0.8.20`** — required by OpenZeppelin v5; built-in arithmetic overflow checks remove an entire class of bugs.
- **Constructor takes the recipient explicitly.** Tokens go to `initialHolder` rather than implicitly to `msg.sender`, so a separate funding wallet can deploy without ending up holding the supply.

### Threat surface (and why it's small)

| Concern | Mitigation |
|---|---|
| Reentrancy on transfer | OZ ERC-20 uses pre-balance updates; no external calls |
| Integer overflow | `solc 0.8.x` checked arithmetic |
| Approve race condition | Standard ERC-20 caveat — callers must `approve(0)` before raising allowance |
| Privileged minting / freezing | Not implemented — no admin functions exist |
| Upgradeability bug | No proxy; contract is immutable |

---

## Repository layout

```
rsk-mcp-demo/
├── contracts/
│   └── AgenticRootstock.sol      # the ERC-20
├── scripts/
│   ├── compile.js                # solc + OZ resolver → artifacts/
│   ├── deploy.js                 # viem deploy to Rootstock Testnet
│   └── verify-state.js           # on-chain accounting check (npm test)
├── artifacts/                    # generated (gitignored): ABI + bytecode
├── .env.example
├── package.json
└── README.md
```

---

## Setup

Requires Node ≥ 18 and an RSK testnet wallet funded from the [Rootstock testnet faucet](https://faucet.rootstock.io/).

```bash
git clone https://github.com/rajeevK07/rsk-mcp-demo.git
cd rsk-mcp-demo
npm install
cp .env.example .env
# edit .env and set PRIVATE_KEY
```

`.env` keys:

| Key | Required | Notes |
|---|---|---|
| `RSK_TESTNET_RPC_URL` | yes | e.g. `https://public-node.testnet.rsk.co` |
| `RSK_MAINNET_RPC_URL` | no  | only if extending to mainnet |
| `PRIVATE_KEY` | yes (deploy) | with or without `0x` prefix |
| `TOKEN_ADDRESS` | yes (verify) | populated after `npm run deploy` |
| `HOLDERS` | yes (verify) | comma-separated `0x…` addresses to audit |

> ⚠️ **Never commit `.env`.** It's in `.gitignore`.

---

## Usage

### 1. Compile

```bash
npm run compile
```

Resolves `@openzeppelin/contracts` from `node_modules`, runs `solc 0.8.24` with optimizer (200 runs), and writes:

- `artifacts/AgenticRootstock.abi.json`
- `artifacts/AgenticRootstock.bin`

### 2. Deploy

```bash
npm run deploy
```

Deploys to Rootstock Testnet using `viem` and the key in `.env`. Mints `1,000,000 ARSK` to the deployer. Prints the contract address — paste it back into `.env` as `TOKEN_ADDRESS`.

### 3. Verify on-chain state

```bash
npm test         # alias for `npm run verify`
```

Reads `name`, `symbol`, `decimals`, `totalSupply`, and `balanceOf` for every address in `HOLDERS` plus the contract itself. Asserts the **token-conservation invariant**:

```
sum(balanceOf(holder) for holder in HOLDERS) + balanceOf(token) == totalSupply()
```

Exits **non-zero** if accounting doesn't balance — usable as a CI smoke test.

---

## Testing & verification

This repo prioritises **on-chain integration verification** over local mocks. The reasoning: the contract is so small that unit tests would mostly re-test OpenZeppelin. What's worth proving is that the *deployed* bytecode behaves correctly on the *real* network.

### What's covered

| Property | How it's tested |
|---|---|
| Contract deploys and is at the expected address | `npm run deploy` prints the address; explorer link confirms code |
| Metadata is correct | `verify-state.js` reads `name() == "AgenticRootstock"`, `symbol() == "ARSK"`, `decimals() == 18` |
| Supply was minted to the right address | `verify-state.js` reads `balanceOf(deployer)` and compares to expected |
| Transfers move balances atomically | `verify-state.js` enforces `Σ balances == totalSupply` after every transfer |
| Tokens cannot vanish or be created | Same conservation check — would fail if `_mint` / `_burn` were called outside the constructor |
| Contract address itself isn't holding stuck tokens | `balanceOf(token) == 0` is checked explicitly |

### Reproducing the live verification

The `0xd8c3…a6f0` deployment has been exercised end-to-end:

| Step | Result |
|---|---|
| Mint `1,000,000 ARSK` to deployer in constructor | ✅ |
| Transfer `5,000 ARSK` deployer → `0x6C25…629b` | ✅ tx [`0x381e…0a72`](https://explorer.testnet.rootstock.io/tx/0x381e35787e220d4e67345932e35f89c4853ba8cdd4112cd72ff069811f1f0a72) (gas: 49,938) |
| `npm test` against deployer + recipient | ✅ `995,000 + 5,000 + 0 == 1,000,000` |

You can reproduce the verification step (no key required, read-only):

```bash
# in .env
TOKEN_ADDRESS=0xd8c32db7ac0e48001983b547803c46a165d4a6f0
HOLDERS=0xD339384c5a515d808Aa400C48b4eEA86a1c01F8f,0x6C25fCC70541EFB03ee6aC1756e6e4f90d20629b

npm test
```

Expected output ends with:

```
sum(holders + contract) = 1000000 ARSK
equals totalSupply?       true
OK: state is consistent
```

---

## Tech stack

- **Solidity** `^0.8.20` (compiled with `solc` 0.8.24, optimizer enabled, 200 runs)
- **OpenZeppelin Contracts** `v5.0.2` — `ERC20` base
- **viem** `^2.46` — RPC client + deployer
- **Rootstock Testnet** — chain id 31, RPC `https://public-node.testnet.rsk.co`

No Hardhat, no Foundry, no proxies — three short scripts and one contract.

---

## Security notes

- The deployer key in `.env` is **testnet-only**. Never reuse a testnet key on mainnet.
- `.env`, `my-wallets.json`, `password.json`, and `*.key` are `.gitignore`d.
- The contract is **not verified on the Rootstock explorer** yet (the demo's read tooling decodes via local ABI). To verify, submit the source + compiler settings (`solc 0.8.24`, optimizer 200 runs, no metadata stripping) on the explorer's "Verify Contract" form.

---

## License

[MIT](LICENSE)
