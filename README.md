# CipherEscrow — Confidential AI-Agent Sealed-Bid Bounty & Milestone Escrow

**Built for the BNB Privacy Hackathon (HackQuest × BNB Chain) — Target Track: Zama Confidential Onchain Finance (`cUSDT` / ERC-7984)**

Live Interactive Web App & FHE Simulator: `https://hayasakaaiaiai.github.io/cipher-escrow-bnb/`

---

## 1. The Problem: Public Chains Break Procurement & AI-Agent Commerce

When DAOs, protocols, or autonomous AI agents run bounties, audits, and milestone-based contractor payouts on transparent blockchains, every financial primitive leaks immediately:

1. **Bid Undercutting & Sniping:** Competitors observe rival contractor/agent bids in plaintext calldata and undercut by `$1` before the deadline.
2. **Treasury & Runway Leakage:** Publishing a plaintext escrow budget exposes protocol runway, maximum willingness-to-pay, and vendor pricing floors.
3. **Payroll & Margin Surveillance:** Public milestone payouts reveal exact contractor compensation, margin structures, and autonomous agent inference pricing.

**CipherEscrow** solves all three using **Zama FHEVM (`@fhevm/solidity`)** and **OpenZeppelin Confidential Contracts (`ERC-7984`)** on **BNB Smart Chain**: bounty budgets, competing sealed bids, lowest-valid-bid selection, negotiated awards, milestone `cUSDT` disbursements, and unallocated budget refunds execute **100% over encrypted ciphertexts (`euint64`, `ebool`, `eaddress`)** with selective compliance disclosure (`FHE.allow`) for auditors.

---

## 2. Protocol Architecture

```mermaid
flowchart LR
    subgraph Client["Client-Side Encryption (Zama SDK / Input Proofs)"]
        SP["Protocol Sponsor\nencrypt64(budget, award, milestone)"]
        AG["AI Agents / Contractors\nencrypt64(sealedBid_1..N)"]
    end

    subgraph BSC["BNB Smart Chain (Chain ID 97) × Zama FHEVM"]
        CE["CipherEscrow.sol\n• FHE.le(bid, budget)\n• FHE.lt + FHE.select tournament\n• Branchless award & milestone caps\n• Selective FHE.allow auditor grants"]
        TK["ConfidentialUSDT.sol (ERC-7984)\n(or Official BSC cUSDCMock)\n• confidentialTransferFrom\n• FHESafeMath.tryDecrease"]
        ZM["Zama Protocol Host (BSC 97)\n• ACL: 0x9Adac8...ac36\n• Coprocessor: 0x24f6bB...ce08\n• KMSVerifier: 0x1F7CAD...cdcB"]
    end

    subgraph Decryption["Selective EIP-712 userDecrypt (Zama ACL)"]
        AUTH["Authorized Parties\n• Sponsor: budget, bids, leader\n• Winner: award, totalPaid, balance"]
        AUD["Compliance Auditor (Opt-In)\n• Full encrypted audit trail\n  via allowAuditorView()"]
        PUB["Public Chain & Rivals\n• Opaque 0x... handles ONLY\n• KMS denies decryption"]
    end

    SP -->|"externalEuint64 + proof"| CE
    AG -->|"externalEuint64 + proof"| CE
    CE <-->|"allowTransient + ERC-7984"| TK
    CE <-->|"FHE ops + ACL"| ZM
    ZM -->|"ACL = true"| AUTH
    ZM -.->|"Opt-in FHE.allow"| AUD
    ZM -.-x|"ACL = false"| PUB
```

---

## 3. Confidentiality Design: What Stays Encrypted & Who Can Decrypt It

Every sensitive financial variable is stored strictly as a Zama FHEVM ciphertext handle. No plaintext amount is ever emitted in Solidity events (`BountyCreated`, `SealedBidSubmitted`, `BountyAwarded`, `MilestoneReleased`, `UnusedBudgetRefunded`, `BountyCompleted`, `BountyCancelled`).

| On-Chain State | FHE Type | Sponsor | Losing Bidder | Winning Bidder | Compliance Auditor (Opt-In) | Public Observer |
|---|---|---|---|---|---|---|
| `bounty.budget` | `euint64` | Decrypts | Blocked | Blocked | Decrypts after `allowAuditorView` | Blocked |
| `bounty.remainingEscrow` | `euint64` | Decrypts | Blocked | Blocked | Decrypts after `allowAuditorView` | Blocked |
| `bounty.lowestValidBid` | `euint64` | Decrypts | Blocked | Blocked | Decrypts after `allowAuditorView` | Blocked |
| `bounty.lowestValidBidder` | `eaddress` | Decrypts | Blocked | Blocked | Decrypts after `allowAuditorView` | Blocked |
| `bounty.hasValidBid` | `ebool` | Decrypts | Blocked | Blocked | Decrypts after `allowAuditorView` | Blocked |
| `bid.amount` | `euint64` | Decrypts | **Own Bid Only** | **Own Bid Only** | Decrypts after `allowAuditorView` | Blocked |
| `bid.withinBudget` | `ebool` | Decrypts | **Blocked (Anti-Oracle)** | **Blocked (Anti-Oracle)** | Decrypts after `allowAuditorView` | Blocked |
| `bounty.awardAmount` | `euint64` | Decrypts | Blocked | Decrypts | Decrypts after `allowAuditorView` | Blocked |
| `bounty.totalPaid` | `euint64` | Decrypts | Blocked | Decrypts | Decrypts after `allowAuditorView` | Blocked |
| `cUSDT.confidentialBalanceOf` | `euint64` | Own Balance | Own Balance | Own Balance | Blocked (Token-Level) | Blocked |

### Key Cryptographic & Security Invariants

1. **Branchless Over-Budget & Underflow Protection (`FHE.select`):**
   Over-budget bids, over-budget awards, and over-allocation milestone releases **never revert** on encrypted predicates (which would create a revert side-channel oracle leaking the secret budget). Instead, `CipherEscrow` resolves invalid operations cleanly to encrypted `0` or no-op state updates via `FHE.select`.
2. **Anti-Budget-Probing Oracle Defense:**
   Bidders receive ACL rights **only** for their own `bid.amount` — never for `bid.withinBudget`. This prevents Sybil wallets from binary-searching the sponsor's confidential budget by observing `bid <= budget` booleans.
3. **Pooled Escrow Solvency Invariant:**
   In `createBounty`, `CipherEscrow` credits the **actual transferred `euint64` handle** returned by `IERC7984.confidentialTransferFrom` (which uses OpenZeppelin `FHESafeMath.tryDecrease`), never the raw `requestedBudget` input. An underfunded sponsor silently locks encrypted `0` and can never drain other bounties' pooled `cUSDT`.
4. **Contractor Rug-Pull Protection on Surplus Refunds:**
   `refundUnusedBudget` computes `surplus = remainingEscrow - (awardAmount - totalPaid)` under FHE, allowing sponsors to reclaim unallocated capital immediately while keeping the winner's committed unpaid milestones cryptographically locked.
5. **Selective Institutional Compliance Disclosure:**
   `allowAuditorView(bountyId, auditor)` grants persistent Zama ACL (`FHE.allow`) to designated auditors across all existing and future encrypted handles for that bounty — satisfying enterprise compliance without sacrificing public confidentiality.

---

## 4. BNB Smart Chain Testnet (Chain ID 97) Configuration

`contracts/src/ZamaBnbConfig.sol` automatically configures the Zama FHEVM coprocessor from `block.chainid` (supporting **BNB Smart Chain Testnet `97`**, local Foundry **`31337`**, Sepolia `11155111`, Ethereum `1`, Polygon `137`, and Amoy `80002`).

| Component | BNB Smart Chain Testnet (Chain ID `97`) Address |
|---|---|
| Zama Protocol ID | `10001` |
| Zama `ACL` | `0x9Adac873Ae2f737AF011f0778305Cff0B220ac36` |
| Zama `FHEVMExecutor` (Coprocessor) | `0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08` |
| Zama `KMSVerifier` | `0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB` |
| Zama Confidential Token Registry | `0x84c5B9669b1BA109D31096c64AFEF1473Ac4Db43` |
| Zama Official `cUSDCMock` (ERC-7984) | `0xbD875FBC6048461f703691793049Da082CeF9e78` |
| Zama Official `USDCMock` (ERC-20) | `0xf468c93b4f9c5fc72698d0674b7c5c61ced124dc` |

`CipherEscrow` accepts **any** OpenZeppelin `IERC7984` confidential token in its constructor — deploy with the included `ConfidentialUSDT.sol` (`cUSDT` with capped testnet faucet `mint` / `mintEncrypted`) **or** attach directly to Zama's official `cUSDCMock` via `CONFIDENTIAL_TOKEN=0xbD875FBC6048461f703691793049Da082CeF9e78`.

---

## 5. Repository Structure

```text
cipher-escrow-bnb/
├── contracts/
│   ├── foundry.toml               # Solc 0.8.28 (cancun), Zama FHEVM + OZ Confidential remappings
│   ├── soldeer.lock               # Reproducible pinned dependency lockfile
│   ├── .env.example               # BSC Testnet RPC & deployment environment template
│   ├── src/
│   │   ├── ZamaBnbConfig.sol      # Multi-chain Zama FHEVM config (BSC Testnet 97 + local 31337)
│   │   ├── ConfidentialUSDT.sol   # OpenZeppelin ERC-7984 cUSDT token with testnet faucet
│   │   └── CipherEscrow.sol       # Sealed-bid FHE bounty, milestone escrow & selective auditor ACL
│   ├── test/
│   │   └── CipherEscrow.t.sol     # 12 real forge-fhevm unit + 256-run fuzz + EIP-712 ACL tests
│   └── script/
│       └── Deploy.s.sol           # Foundry broadcast script for BSC Testnet (97)
└── web/
    ├── index.html                 # Zero-CDN institutional privacy-DeFi web app
    ├── vite.config.ts             # `base: './'` for clean GitHub Pages subpath hosting
    ├── src/
    │   ├── fheEngine.ts           # Deterministic FHEVM ciphertext handle & Zama ACL simulator
    │   ├── wallet.ts              # Real EIP-1193 / MetaMask BSC Testnet (97) connector
    │   ├── architectureSvg.ts     # Inline vector FHEVM circuit diagram
    │   ├── main.ts                # Interactive simulator, perspective switcher & opcode inspector
    │   └── style.css              # Self-contained dark slate / gold / emerald UI
    ├── tests/
    │   ├── fheEngine.test.mjs     # Automated FHE state-machine & ACL boundary tests
    │   └── buildIntegrity.test.mjs# Verifies ./assets/ subpath build & zero external CDN links
    └── dist/                      # Production static bundle ready for GitHub Pages
```

---

## 6. Quick Start & Verification

### A. Smart Contracts (Foundry + `zama-ai/forge-fhevm`)

```bash
cd contracts
forge soldeer install
forge test -vv
```

**Verified Test Output (`12/12 PASS`, including 256-run FHE fuzz suites & live EIP-712 `userDecrypt` ACL verification):**

```text
Ran 12 tests for test/CipherEscrow.t.sol:CipherEscrowTest
[PASS] testFuzz_LowestValidBidSelection(uint64,uint64,uint64,uint64) (runs: 256)
[PASS] testFuzz_MilestoneAndRefund_ConservesExactSupply(uint64,uint64,uint64,uint64) (runs: 256)
[PASS] test_ACL_StrictConfidentiality_AndSelectiveAuditorDisclosure()
[PASS] test_AccessControlAndValidationReverts()
[PASS] test_AllBidsOverBudget_HasValidBidStaysFalse()
[PASS] test_BscTestnetConfig_MatchesOfficialZamaAddresses()
[PASS] test_CancelOpenBounty_FullConfidentialRefund()
[PASS] test_EncryptedMintFaucet_AndCapEnforcement()
[PASS] test_EndToEnd_SealedBidSelection_Milestones_AndRefund()
[PASS] test_OverAllocationMilestone_DoesNotUnderflowOrLeak()
[PASS] test_OverBudgetAwardAndOverAllocationMilestone_BranchlessZero()
[PASS] test_Solvency_UnderfundedSponsorCannotDrainPooledEscrow()
Suite result: ok. 12 passed; 0 failed; 0 skipped
```

### B. Deploy to BNB Smart Chain Testnet (Chain ID 97)

```bash
cd contracts
cp .env.example .env
# Set DEPLOYER_PRIVATE_KEY (funded with free tBNB from https://www.bnbchain.org/en/testnet-faucet)
source .env

# Option 1: Deploy fresh ConfidentialUSDT (cUSDT) + CipherEscrow
forge script script/Deploy.s.sol:DeployCipherEscrow \
  --rpc-url bsc_testnet --broadcast

# Option 2: Attach directly to Zama's official BSC Testnet cUSDCMock (ERC-7984)
CONFIDENTIAL_TOKEN=0xbD875FBC6048461f703691793049Da082CeF9e78 \
forge script script/Deploy.s.sol:DeployCipherEscrow \
  --rpc-url bsc_testnet --broadcast
```

### C. Interactive Web Frontend & Test Suite

```bash
cd web
npm install
npm run build
npm test
npm run dev
```

The interactive web app works immediately with **$0 wallet gas** via the built-in **FHE Ciphertext & ACL Simulator** (pre-loaded with a 3-agent sealed auction, live Public / Sponsor / Agent / Compliance Auditor perspective switcher, and Solidity `FHE.*` opcode trace inspector) and includes a **real MetaMask / EIP-1193 BNB Smart Chain Testnet (97) connector** for live contract interaction.

---

## License

MIT — see [LICENSE](./LICENSE).
