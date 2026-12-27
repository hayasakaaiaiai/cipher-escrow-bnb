import "./style.css";
import {
  ROLE_META,
  createInitialState,
  simAllowAuditorView,
  simAwardBounty,
  simCancelBounty,
  simCompleteBounty,
  simCreateBounty,
  simRefundUnusedBudget,
  simReleaseMilestone,
  simSubmitSealedBid,
  viewHandle,
  shortHandle,
  type EscrowSimulationState,
  type ViewerRole
} from "./fheEngine";
import {
  CIPHER_ESCROW_ABI,
  ZAMA_BSC_TESTNET_ADDRESSES,
  connectBscWallet,
  initialWalletState,
  probeEscrowContract,
  type WalletState
} from "./wallet";
import { renderArchitectureSvg } from "./architectureSvg";

let sim: EscrowSimulationState = createInitialState();
let activeViewer: ViewerRole = "public";
let wallet: WalletState = initialWalletState();
let banner: { text: string; isError: boolean } | null = null;
let rpcProbeMsg = "";

// Persistent form inputs
let formTitle = "BNB DeFi Vault FHE Security Audit";
let formBudget = "10000";
let formBidder: "agentA" | "agentB" | "agentC" = "agentA";
let formBidAmount = "12500";
let formProposal = "ipfs://QmAgentAlphaAuditPlan";
let formAwardWinner: "agentA" | "agentB" | "agentC" = "agentC";
let formCustomAward = "";
let formMilestone = "2800";

function escHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function setBanner(text: string, isError = false): void {
  banner = { text, isError };
}

function runQuickScenario(): void {
  sim = createInitialState();
  simCreateBounty(sim, "BNB DeFi Vault FHE Security Audit", 10000);
  simSubmitSealedBid(sim, "agentA", 12500, "ipfs://QmAlphaOverBudget");
  simSubmitSealedBid(sim, "agentB", 8200, "ipfs://QmBetaFormalVerify");
  simSubmitSealedBid(sim, "agentC", 6800, "ipfs://QmGammaZamaGuard");
  activeViewer = "public";
  formAwardWinner = "agentC";
  formMilestone = "2800";
  setBanner(
    "Loaded 3-Agent Sealed Auction! Notice Public Observer sees only opaque ciphertext handles — switch to Sponsor, Agent A/B/C, or Auditor to verify real Zama ACL boundaries."
  );
  render();
}

function renderBrandEmblem(): string {
  return `<svg width="34" height="34" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect x="2" y="2" width="32" height="32" rx="9" fill="#111827" stroke="#f0b90b" stroke-width="1.6"/>
    <path d="M18 8L26 12.5V21.5L18 26L10 21.5V12.5L18 8Z" stroke="#10b981" stroke-width="1.6" fill="rgba(16,185,129,0.12)"/>
    <circle cx="18" cy="17" r="3" fill="#f0b90b"/>
  </svg>`;
}

function renderRegisterCard(
  label: string,
  fheType: string,
  handle: EscrowSimulationState["budget"] | EscrowSimulationState["hasValidBid"] | EscrowSimulationState["lowestValidBidder"],
  kind: "currency" | "bool" | "address"
): string {
  const view = viewHandle(handle, activeViewer, kind);
  const cls = !handle ? "reg-card" : view.authorized ? "reg-card dec" : "reg-card redacted";
  return `
    <div class="${cls}">
      <div class="reg-name">
        <span>${label}</span>
        <span class="reg-type">${fheType}</span>
      </div>
      <div class="reg-value">${escHtml(view.display)}</div>
      <div class="reg-handle">handle: ${escHtml(view.rawHandle)}</div>
    </div>
  `;
}

function renderBalanceCard(
  key: "sponsor" | "escrow" | "agentA" | "agentB" | "agentC",
  label: string
): string {
  const h = sim.balances[key];
  const view = viewHandle(h, activeViewer, "currency");
  const isOwner = activeViewer === key;
  return `
    <div class="bal-card ${isOwner ? "active-bal" : ""}">
      <div class="bal-label">${label}</div>
      <div class="bal-val ${view.authorized ? "ok" : "locked"}">${
        view.authorized ? escHtml(view.display) : "REDACTED"
      }</div>
      <div class="reg-handle">${escHtml(shortHandle(h.handle))}</div>
    </div>
  `;
}

function render(): void {
  const app = document.getElementById("app");
  if (!app) return;

  const statusPillClass =
    sim.status === "Open"
      ? "pill-gold"
      : sim.status === "Awarded" || sim.status === "Completed"
        ? "pill-emerald"
        : sim.status === "Cancelled"
          ? "pill-rose"
          : "";

  const roles: ViewerRole[] = ["public", "sponsor", "agentA", "agentB", "agentC", "auditor"];

  const bidRowsHtml =
    sim.bids.length === 0
      ? `<tr><td colspan="6" style="color:var(--text-muted);text-align:center;padding:18px;">No sealed bids submitted yet. Submit competing AI-agent bids on the left or click <strong>Load 3-Agent Sealed Auction</strong>.</td></tr>`
      : sim.bids
          .map((bid) => {
            const amtView = viewHandle(bid.amount, activeViewer, "currency");
            const validView = viewHandle(bid.withinBudget, activeViewer, "bool");
            const isWinner = sim.winner === bid.bidder;
            return `
              <tr>
                <td>
                  <strong>${escHtml(ROLE_META[bid.bidder].short)}</strong>
                  ${isWinner ? `<span class="pill pill-emerald" style="margin-left:6px;padding:2px 7px;font-size:0.67rem;">WINNER</span>` : ""}
                  <div class="mono" style="font-size:0.71rem;color:var(--text-muted);">${bid.address}</div>
                </td>
                <td class="mono" style="font-size:0.75rem;color:var(--text-secondary);">${escHtml(bid.proposalUri)}</td>
                <td><span class="cipher-chip">${escHtml(shortHandle(bid.amount.handle))}</span></td>
                <td class="mono" style="font-weight:700;color:${amtView.authorized ? "var(--emerald-bright)" : "#fb7185"};">
                  ${escHtml(amtView.display)}
                </td>
                <td class="mono" style="font-size:0.76rem;color:${validView.authorized ? "var(--gold)" : "#fb7185"};">
                  ${escHtml(validView.display)}
                </td>
                <td>
                  ${
                    sim.status === "Open"
                      ? `<button class="btn btn-sm btn-emerald" data-award-bidder="${bid.bidder}">Award Bid</button>`
                      : `<span style="color:var(--text-muted);font-size:0.75rem;">${isWinner ? "Awarded" : "Sealed"}</span>`
                  }
                </td>
              </tr>
            `;
          })
          .join("");

  const logsHtml =
    sim.logs.length === 0
      ? `<div style="color:var(--text-muted);padding:16px;text-align:center;">FHEVM execution trace idle. Create an encrypted bounty or load the 3-agent demo to inspect Solidity FHE opcodes.</div>`
      : sim.logs
          .map(
            (entry) => `
              <div class="log-item">
                <div class="log-head">
                  <span>#${entry.id} ${escHtml(entry.action)}</span>
                  <span style="color:var(--text-muted);font-weight:400;">${entry.timestamp} · caller=${ROLE_META[entry.caller].short}</span>
                </div>
                ${entry.opcodes.map((op) => `<div class="log-op">▸ ${escHtml(op)}</div>`).join("")}
                <div style="margin-top:5px;color:var(--text-muted);font-size:0.71rem;">
                  handles: ${entry.handlesCreated.map((h) => `<code>${escHtml(h)}</code>`).join(" · ")}
                </div>
                <div class="log-note">${escHtml(entry.privacyNote)}</div>
              </div>
            `
          )
          .join("");

  app.innerHTML = `
    <div class="shell">
      <header class="topbar">
        <div class="brand">
          ${renderBrandEmblem()}
          <div>
            <h2 class="brand-title">
              CipherEscrow
              <span class="pill pill-gold">BNB Chain × Zama FHEVM</span>
            </h2>
            <div class="brand-sub">Confidential AI-Agent Sealed-Bid Bounty &amp; Milestone Escrow · ERC-7984 cUSDT</div>
          </div>
        </div>
        <div class="topbar-right">
          <span class="pill ${wallet.isBscTestnet ? "pill-emerald" : "pill-gold"}">
            <span class="dot"></span>
            ${wallet.connected ? `Chain ${wallet.chainId} · ${wallet.account?.slice(0, 6)}…${wallet.account?.slice(-4)}` : "BSC Testnet (97) Ready"}
          </span>
          <button id="btn-connect-wallet" class="btn btn-gold btn-sm">
            ${wallet.connected ? (wallet.isBscTestnet ? "Wallet Connected" : "Switch to BSC Testnet") : "Connect MetaMask (BSC 97)"}
          </button>
        </div>
      </header>

      <section class="hero">
        <div>
          <h1>Zero-Leak Sealed-Bid Escrow for <span>AI Agents &amp; Contractors</span></h1>
          <p>
            On public blockchains, bounty budgets, contractor quotes, and payroll flows leak immediately — inviting $1 undercutting and treasury profiling.
            <strong>CipherEscrow</strong> computes bid validity, lowest-bid selection, award caps, and <code>cUSDT</code> milestone payouts entirely on encrypted Zama FHEVM ciphertexts.
          </p>
          <div class="hero-actions">
            <button id="btn-load-demo" class="btn btn-gold">Load 3-Agent Sealed Auction ($0 Gas)</button>
            <button id="btn-reset-sim" class="btn">Reset Simulator</button>
            <button id="btn-download-abi" class="btn btn-emerald">Export CipherEscrow ABI</button>
          </div>
        </div>
        <div class="invariants-grid">
          <div class="inv-card">
            <div class="inv-label">Confidential Token</div>
            <div class="inv-val">OpenZeppelin ERC-7984</div>
          </div>
          <div class="inv-card">
            <div class="inv-label">Anti-Oracle Defense</div>
            <div class="inv-val">Branchless FHE.select</div>
          </div>
          <div class="inv-card">
            <div class="inv-label">Compliance Layer</div>
            <div class="inv-val">Selective FHE.allow ACL</div>
          </div>
          <div class="inv-card">
            <div class="inv-label">Foundry Verification</div>
            <div class="inv-val" style="color:var(--emerald-bright);">forge-fhevm Unit + Fuzz</div>
          </div>
        </div>
      </section>

      ${
        banner
          ? `<div class="toast ${banner.isError ? "toast-err" : ""}">${escHtml(banner.text)}</div>`
          : ""
      }

      <section class="perspective-bar" aria-label="Decryption Perspective Switcher">
        <div class="perspective-label">
          <strong>Live Zama ACL Decryption Perspective: <span style="color:var(--gold);">${ROLE_META[activeViewer].name}</span></strong>
          <span>Switch wallets to verify exact EIP-712 <code>userDecrypt</code> visibility vs. ciphertext redaction.</span>
        </div>
        <div class="role-tabs">
          ${roles
            .map((role) => {
              let cls = "role-tab";
              if (activeViewer === role) {
                cls += role === "public" ? " active-rose" : role === "auditor" && sim.auditorAuthorized ? " active-emerald" : " active";
              }
              const suffix =
                role === "auditor"
                  ? sim.auditorAuthorized
                    ? " (ACL ON)"
                    : " (LOCKED)"
                  : role === sim.winner
                    ? " ★"
                    : "";
              return `<button class="${cls}" data-viewer="${role}">${ROLE_META[role].short}${suffix}</button>`;
            })
            .join("")}
        </div>
      </section>

      <main class="workspace">
        <!-- LEFT CONTROL RAIL -->
        <div>
          <div class="panel">
            <div class="panel-header">
              <h3 class="panel-title"><span class="step-badge">1</span> Create Encrypted Bounty</h3>
              <span class="pill ${statusPillClass}">${sim.status}</span>
            </div>
            <div class="field">
              <label for="inp-title">Bounty Scope Title (Hashed on-chain as bytes32)</label>
              <input id="inp-title" class="input" value="${escHtml(formTitle)}" />
            </div>
            <div class="field">
              <label for="inp-budget">Encrypted Budget in cUSDT (Sponsor holds 50,000 cUSDT)</label>
              <input id="inp-budget" class="input" type="number" min="1" max="100000" value="${escHtml(formBudget)}" />
            </div>
            <div class="btn-row">
              <button id="btn-create-bounty" class="btn btn-gold">Encrypt &amp; Lock cUSDT</button>
              <button id="btn-underfunded-test" class="btn btn-sm" title="Test ERC-7984 solvency invariant with 90,000 cUSDT > 50,000 balance">Test Underfunded (90k)</button>
              ${
                sim.status === "Open"
                  ? `<button id="btn-cancel-bounty" class="btn btn-sm btn-rose">Cancel &amp; Refund</button>`
                  : ""
              }
            </div>
            <p class="hint">Calls <code>FHE.fromExternal</code> → <code>cUSDT.confidentialTransferFrom</code> and credits only the actual transferred handle.</p>
          </div>

          <div class="panel">
            <div class="panel-header">
              <h3 class="panel-title"><span class="step-badge">2</span> Submit Sealed Agent Bid</h3>
              <span class="pill">${sim.bids.length} / 3 Bids</span>
            </div>
            <div class="row-2">
              <div class="field">
                <label for="sel-bidder">AI Agent / Bidder</label>
                <select id="sel-bidder" class="select">
                  <option value="agentA" ${formBidder === "agentA" ? "selected" : ""}>Agent Alpha</option>
                  <option value="agentB" ${formBidder === "agentB" ? "selected" : ""}>Agent Beta</option>
                  <option value="agentC" ${formBidder === "agentC" ? "selected" : ""}>Agent Gamma</option>
                </select>
              </div>
              <div class="field">
                <label for="inp-bid">Sealed Bid (cUSDT)</label>
                <input id="inp-bid" class="input" type="number" min="1" value="${escHtml(formBidAmount)}" />
              </div>
            </div>
            <div class="field">
              <label for="inp-proposal">Off-Chain Proposal URI</label>
              <input id="inp-proposal" class="input" value="${escHtml(formProposal)}" />
            </div>
            <div class="btn-row">
              <button id="btn-submit-bid" class="btn btn-emerald" ${sim.status !== "Open" ? "disabled" : ""}>Encrypt &amp; Submit Bid</button>
              <button id="btn-fill-all-bids" class="btn btn-sm" ${sim.status !== "Open" ? "disabled" : ""}>Auto-Bid 3 Agents</button>
            </div>
            <p class="hint">Runs branchless <code>FHE.le(bid, budget)</code> &amp; <code>FHE.select</code>. Try a bid above budget (e.g. 12,500) to see silent FHE filtering!</p>
          </div>

          <div class="panel">
            <div class="panel-header">
              <h3 class="panel-title"><span class="step-badge">3</span> Award &amp; Release Milestones</h3>
              <span class="pill">${sim.milestoneCount} Paid</span>
            </div>
            <div class="row-2">
              <div class="field">
                <label for="sel-winner">Award Winner</label>
                <select id="sel-winner" class="select" ${sim.status !== "Open" ? "disabled" : ""}>
                  <option value="agentA" ${formAwardWinner === "agentA" ? "selected" : ""}>Agent Alpha</option>
                  <option value="agentB" ${formAwardWinner === "agentB" ? "selected" : ""}>Agent Beta</option>
                  <option value="agentC" ${formAwardWinner === "agentC" ? "selected" : ""}>Agent Gamma</option>
                </select>
              </div>
              <div class="field">
                <label for="inp-custom-award">Custom Award (Optional)</label>
                <input id="inp-custom-award" class="input" type="number" placeholder="Use sealed bid" value="${escHtml(formCustomAward)}" ${sim.status !== "Open" ? "disabled" : ""} />
              </div>
            </div>
            <div class="btn-row" style="margin-bottom:14px;">
              <button id="btn-award-bounty" class="btn btn-gold" ${sim.status !== "Open" || sim.bids.length === 0 ? "disabled" : ""}>Award Bounty</button>
              <button id="btn-over-award-test" class="btn btn-sm" ${sim.status !== "Open" || sim.bids.length === 0 ? "disabled" : ""}>Test Over-Budget Award</button>
            </div>

            <div class="field">
              <label for="inp-milestone">Milestone Payout Amount (Encrypted cUSDT)</label>
              <input id="inp-milestone" class="input" type="number" min="1" value="${escHtml(formMilestone)}" ${sim.status !== "Awarded" ? "disabled" : ""} />
            </div>
            <div class="btn-row">
              <button id="btn-release-ms" class="btn btn-emerald" ${sim.status !== "Awarded" ? "disabled" : ""}>Release Milestone</button>
              <button id="btn-over-ms" class="btn btn-sm" ${sim.status !== "Awarded" ? "disabled" : ""}>Test Over-Pay (99k)</button>
              <button id="btn-refund-surplus" class="btn btn-sm" ${sim.status !== "Awarded" && sim.status !== "Completed" ? "disabled" : ""}>Refund Surplus</button>
              <button id="btn-complete-bounty" class="btn btn-sm btn-gold" ${sim.status !== "Awarded" ? "disabled" : ""}>Complete &amp; Settle</button>
            </div>
          </div>

          <div class="panel">
            <div class="panel-header">
              <h3 class="panel-title"><span class="step-badge">4</span> Selective Compliance Disclosure</h3>
              <span class="pill ${sim.auditorAuthorized ? "pill-emerald" : "pill-rose"}">${sim.auditorAuthorized ? "Auditor Active" : "Auditor Locked"}</span>
            </div>
            <p style="font-size:0.82rem;color:var(--text-secondary);margin:0 0 12px;">
              Grant persistent Zama ACL (<code>FHE.allow</code>) to designated compliance auditor <code>${ROLE_META.auditor.address}</code> without exposing any value publicly.
            </p>
            <div class="btn-row">
              <button id="btn-allow-auditor" class="btn btn-gold" ${sim.status === "Idle" || sim.auditorAuthorized ? "disabled" : ""}>
                ${sim.auditorAuthorized ? "Auditor ACL Authorized ✓" : "Authorize Auditor (allowAuditorView)"}
              </button>
              <button id="btn-view-as-auditor" class="btn btn-sm">Inspect as Auditor</button>
            </div>
          </div>
        </div>

        <!-- RIGHT ENCRYPTED VAULT & INSPECTOR -->
        <div>
          <div class="panel">
            <div class="panel-header">
              <h3 class="panel-title">On-Chain Encrypted Vault State — Bounty #${sim.bountyId || "—"}</h3>
              <span class="mono" style="font-size:0.74rem;color:var(--text-muted);">titleHash: ${shortHandle(sim.titleHash)}</span>
            </div>

            <div class="registers-grid">
              ${renderRegisterCard("budget", "euint64", sim.budget, "currency")}
              ${renderRegisterCard("remainingEscrow", "euint64", sim.remainingEscrow, "currency")}
              ${renderRegisterCard("lowestValidBid", "euint64", sim.lowestValidBid, "currency")}
              ${renderRegisterCard("lowestValidBidder", "eaddress", sim.lowestValidBidder, "address")}
              ${renderRegisterCard("awardAmount", "euint64", sim.awardAmount, "currency")}
              ${renderRegisterCard("totalPaid", "euint64", sim.totalPaid, "currency")}
            </div>

            <div style="font-size:0.74rem;font-family:var(--font-mono);color:var(--text-muted);margin-bottom:7px;text-transform:uppercase;letter-spacing:0.06em;">
              ERC-7984 cUSDT Confidential Token Balances (Viewable Only By Account Owner)
            </div>
            <div class="balances-grid">
              ${renderBalanceCard("sponsor", "Sponsor")}
              ${renderBalanceCard("escrow", "CipherEscrow")}
              ${renderBalanceCard("agentA", "Agent A")}
              ${renderBalanceCard("agentB", "Agent B")}
              ${renderBalanceCard("agentC", "Agent C")}
            </div>
          </div>

          <div class="panel">
            <div class="panel-header">
              <h3 class="panel-title">Sealed Bids Ledger (Zero Competitor Visibility)</h3>
              <span class="pill pill-emerald">Anti-Oracle ACL Active</span>
            </div>
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Bidder</th>
                    <th>Proposal URI</th>
                    <th>Ciphertext Handle</th>
                    <th>Encrypted Bid</th>
                    <th>withinBudget (FHE.le)</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>${bidRowsHtml}</tbody>
              </table>
            </div>
          </div>

          <div class="panel">
            <div class="panel-header">
              <h3 class="panel-title">Solidity FHEVM Opcode Execution Trace</h3>
              <span class="mono" style="font-size:0.74rem;color:var(--text-secondary);">${sim.logs.length} tx(s)</span>
            </div>
            <div class="terminal">${logsHtml}</div>
          </div>
        </div>
      </main>

      <section class="section-grid">
        <div class="panel">
          <div class="panel-header">
            <h3 class="panel-title">FHEVM Cryptographic Architecture &amp; ACL Matrix</h3>
            <span class="pill pill-gold">What Stays Encrypted &amp; Who Decrypts</span>
          </div>
          <div class="svg-frame">${renderArchitectureSvg()}</div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Encrypted State</th>
                  <th>Type</th>
                  <th>Sponsor</th>
                  <th>Bidder / Winner</th>
                  <th>Auditor (Opt-In)</th>
                  <th>Public</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td class="mono">bounty.budget / remainingEscrow</td>
                  <td class="mono">euint64</td>
                  <td style="color:var(--emerald-bright);">Yes</td>
                  <td style="color:#fb7185;">No</td>
                  <td style="color:var(--gold);">Via FHE.allow</td>
                  <td style="color:#fb7185;">No</td>
                </tr>
                <tr>
                  <td class="mono">bid.amount</td>
                  <td class="mono">euint64</td>
                  <td style="color:var(--emerald-bright);">Yes</td>
                  <td style="color:var(--emerald-bright);">Own Bid Only</td>
                  <td style="color:var(--gold);">Via FHE.allow</td>
                  <td style="color:#fb7185;">No</td>
                </tr>
                <tr>
                  <td class="mono">bid.withinBudget</td>
                  <td class="mono">ebool</td>
                  <td style="color:var(--emerald-bright);">Yes</td>
                  <td style="color:#fb7185;">No (Anti-Oracle)</td>
                  <td style="color:var(--gold);">Via FHE.allow</td>
                  <td style="color:#fb7185;">No</td>
                </tr>
                <tr>
                  <td class="mono">lowestValidBid / lowestValidBidder</td>
                  <td class="mono">euint64 / eaddress</td>
                  <td style="color:var(--emerald-bright);">Yes</td>
                  <td style="color:#fb7185;">No</td>
                  <td style="color:var(--gold);">Via FHE.allow</td>
                  <td style="color:#fb7185;">No</td>
                </tr>
                <tr>
                  <td class="mono">awardAmount / totalPaid</td>
                  <td class="mono">euint64</td>
                  <td style="color:var(--emerald-bright);">Yes</td>
                  <td style="color:var(--emerald-bright);">Winner Only</td>
                  <td style="color:var(--gold);">Via FHE.allow</td>
                  <td style="color:#fb7185;">No</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="panel">
          <div class="panel-header">
            <h3 class="panel-title">BNB Smart Chain Testnet (Chain ID 97) Live Config</h3>
            <span class="pill pill-emerald">Protocol ID 10001</span>
          </div>
          <p style="font-size:0.81rem;color:var(--text-secondary);margin:0 0 12px;">
            <code>ZamaBnbConfig.sol</code> binds automatically to Zama Protocol's official BNB Smart Chain Testnet host contracts on Chain ID <code>97</code> and Foundry local FHEVM on <code>31337</code>.
          </p>
          <div class="addr-list" style="margin-bottom:16px;">
            <div class="addr-row"><span>Zama ACL (BSC 97)</span><code>${ZAMA_BSC_TESTNET_ADDRESSES.acl}</code></div>
            <div class="addr-row"><span>Zama Coprocessor</span><code>${ZAMA_BSC_TESTNET_ADDRESSES.coprocessor}</code></div>
            <div class="addr-row"><span>Zama KMSVerifier</span><code>${ZAMA_BSC_TESTNET_ADDRESSES.kmsVerifier}</code></div>
            <div class="addr-row"><span>Token Registry</span><code>${ZAMA_BSC_TESTNET_ADDRESSES.confidentialTokenRegistry}</code></div>
            <div class="addr-row"><span>Official cUSDCMock</span><code>${ZAMA_BSC_TESTNET_ADDRESSES.cUSDCMock}</code></div>
          </div>

          <div class="field">
            <label for="inp-escrow-addr">Deployed CipherEscrow Address (BSC Testnet 97)</label>
            <input id="inp-escrow-addr" class="input" placeholder="0x... (paste after forge script broadcast)" value="${escHtml(wallet.escrowAddress)}" />
          </div>
          <div class="btn-row">
            <button id="btn-probe-rpc" class="btn btn-sm btn-emerald">Verify Live Bytecode via MetaMask</button>
          </div>
          <p class="hint">${escHtml(rpcProbeMsg || wallet.statusMessage)}</p>
        </div>
      </section>

      <footer class="footer">
        <span>CipherEscrow — Built for BNB Privacy Hackathon (Zama Confidential Onchain Finance Track)</span>
        <span class="mono">@fhevm/solidity 0.13.0 · OpenZeppelin Confidential ERC-7984 · Foundry forge-fhevm</span>
      </footer>
    </div>
  `;

  bindEvents();
}

function bindEvents(): void {
  document.getElementById("btn-connect-wallet")?.addEventListener("click", async () => {
    wallet = await connectBscWallet(wallet);
    rpcProbeMsg = wallet.statusMessage;
    render();
  });

  document.getElementById("btn-load-demo")?.addEventListener("click", () => {
    runQuickScenario();
  });

  document.getElementById("btn-reset-sim")?.addEventListener("click", () => {
    sim = createInitialState();
    activeViewer = "public";
    banner = null;
    render();
  });

  document.getElementById("btn-download-abi")?.addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(CIPHER_ESCROW_ABI, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "CipherEscrow.abi.json";
    a.click();
    URL.revokeObjectURL(url);
    setBanner("Exported CipherEscrow human-readable ABI JSON.");
    render();
  });

  document.querySelectorAll<HTMLButtonElement>("[data-viewer]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeViewer = btn.dataset.viewer as ViewerRole;
      render();
    });
  });

  document.querySelectorAll<HTMLButtonElement>("[data-award-bidder]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const winner = btn.dataset.awardBidder as "agentA" | "agentB" | "agentC";
      try {
        simAwardBounty(sim, winner);
        setBanner(`Awarded Bounty #1 to ${ROLE_META[winner].short} using their sealed bid ciphertext!`);
      } catch (e) {
        setBanner(e instanceof Error ? e.message : String(e), true);
      }
      render();
    });
  });

  const titleEl = document.getElementById("inp-title") as HTMLInputElement | null;
  const budgetEl = document.getElementById("inp-budget") as HTMLInputElement | null;
  const bidderEl = document.getElementById("sel-bidder") as HTMLSelectElement | null;
  const bidEl = document.getElementById("inp-bid") as HTMLInputElement | null;
  const proposalEl = document.getElementById("inp-proposal") as HTMLInputElement | null;
  const winnerEl = document.getElementById("sel-winner") as HTMLSelectElement | null;
  const customAwardEl = document.getElementById("inp-custom-award") as HTMLInputElement | null;
  const milestoneEl = document.getElementById("inp-milestone") as HTMLInputElement | null;
  const escrowAddrEl = document.getElementById("inp-escrow-addr") as HTMLInputElement | null;

  titleEl?.addEventListener("input", () => (formTitle = titleEl.value));
  budgetEl?.addEventListener("input", () => (formBudget = budgetEl.value));
  bidderEl?.addEventListener("change", () => {
    formBidder = bidderEl.value as "agentA" | "agentB" | "agentC";
    if (formBidder === "agentA") {
      formBidAmount = "12500";
      formProposal = "ipfs://QmAgentAlphaAuditPlan";
    } else if (formBidder === "agentB") {
      formBidAmount = "8200";
      formProposal = "ipfs://QmAgentBetaFormalVerify";
    } else {
      formBidAmount = "6800";
      formProposal = "ipfs://QmAgentGammaZamaGuard";
    }
    render();
  });
  bidEl?.addEventListener("input", () => (formBidAmount = bidEl.value));
  proposalEl?.addEventListener("input", () => (formProposal = proposalEl.value));
  winnerEl?.addEventListener("change", () => (formAwardWinner = winnerEl.value as "agentA" | "agentB" | "agentC"));
  customAwardEl?.addEventListener("input", () => (formCustomAward = customAwardEl.value));
  milestoneEl?.addEventListener("input", () => (formMilestone = milestoneEl.value));
  escrowAddrEl?.addEventListener("input", () => (wallet.escrowAddress = escrowAddrEl.value));

  document.getElementById("btn-create-bounty")?.addEventListener("click", () => {
    sim = createInitialState();
    const val = Number(formBudget);
    if (!Number.isFinite(val) || val <= 0) {
      setBanner("Enter a positive cUSDT budget amount.", true);
      render();
      return;
    }
    simCreateBounty(sim, formTitle, val);
    setBanner("Encrypted bounty created & cUSDT locked! Switch between Public and Sponsor views to verify ciphertext privacy.");
    render();
  });

  document.getElementById("btn-underfunded-test")?.addEventListener("click", () => {
    sim = createInitialState();
    simCreateBounty(sim, formTitle + " (Underfunded Solvency Test)", 90000);
    activeViewer = "sponsor";
    setBanner("Solvency invariant triggered: 90,000 > 50,000 balance → ERC-7984 tryDecrease transferred encrypted 0 without draining pooled escrow!");
    render();
  });

  document.getElementById("btn-cancel-bounty")?.addEventListener("click", () => {
    try {
      simCancelBounty(sim);
      setBanner("Open bounty cancelled — 100% of encrypted cUSDT refunded confidentially to Sponsor.");
    } catch (e) {
      setBanner(e instanceof Error ? e.message : String(e), true);
    }
    render();
  });

  document.getElementById("btn-submit-bid")?.addEventListener("click", () => {
    try {
      simSubmitSealedBid(sim, formBidder, Number(formBidAmount), formProposal);
      setBanner(`${ROLE_META[formBidder].short} submitted a sealed FHE bid. Competitors cannot decrypt it, and the bidder cannot decrypt withinBudget!`);
    } catch (e) {
      setBanner(e instanceof Error ? e.message : String(e), true);
    }
    render();
  });

  document.getElementById("btn-fill-all-bids")?.addEventListener("click", () => {
    const presets: Array<{ who: "agentA" | "agentB" | "agentC"; amt: number; uri: string }> = [
      { who: "agentA", amt: 12500, uri: "ipfs://QmAlphaOverBudget" },
      { who: "agentB", amt: 8200, uri: "ipfs://QmBetaFormalVerify" },
      { who: "agentC", amt: 6800, uri: "ipfs://QmGammaZamaGuard" }
    ];
    for (const p of presets) {
      if (!sim.bids.some((b) => b.bidder === p.who)) {
        simSubmitSealedBid(sim, p.who, p.amt, p.uri);
      }
    }
    setBanner("Submitted 3 competing sealed bids (12,500 over-budget, 8,200 valid, 6,800 lowest). Switch to Sponsor to see FHE-selected lowest valid bid!");
    render();
  });

  document.getElementById("btn-award-bounty")?.addEventListener("click", () => {
    try {
      const custom = formCustomAward.trim() !== "" ? Number(formCustomAward) : undefined;
      simAwardBounty(sim, formAwardWinner, custom);
      setBanner(`Bounty awarded to ${ROLE_META[formAwardWinner].short}. Winner now has ACL access to awardAmount & totalPaid.`);
    } catch (e) {
      setBanner(e instanceof Error ? e.message : String(e), true);
    }
    render();
  });

  document.getElementById("btn-over-award-test")?.addEventListener("click", () => {
    try {
      const firstBidder = sim.bids[0]?.bidder ?? "agentA";
      simAwardBounty(sim, firstBidder, 99999);
      activeViewer = "sponsor";
      setBanner("Over-budget award (99,999 cUSDT) branchlessly rejected via FHE.select → approvedAward = 0 cUSDT with zero revert leak!");
    } catch (e) {
      setBanner(e instanceof Error ? e.message : String(e), true);
    }
    render();
  });

  document.getElementById("btn-release-ms")?.addEventListener("click", () => {
    try {
      simReleaseMilestone(sim, Number(formMilestone));
      setBanner("Confidential milestone executed via ERC-7984 cUSDT! Check Winner & Sponsor views vs. Public Observer.");
    } catch (e) {
      setBanner(e instanceof Error ? e.message : String(e), true);
    }
    render();
  });

  document.getElementById("btn-over-ms")?.addEventListener("click", () => {
    try {
      simReleaseMilestone(sim, 99000);
      setBanner("Over-allocation milestone (99,000 cUSDT) branchlessly clamped to encrypted 0 via FHE.select (zero underflow!).");
    } catch (e) {
      setBanner(e instanceof Error ? e.message : String(e), true);
    }
    render();
  });

  document.getElementById("btn-refund-surplus")?.addEventListener("click", () => {
    try {
      simRefundUnusedBudget(sim);
      setBanner("Executed refundUnusedBudget — unallocated surplus returned while unpaid winner milestones stay cryptographically locked!");
    } catch (e) {
      setBanner(e instanceof Error ? e.message : String(e), true);
    }
    render();
  });

  document.getElementById("btn-complete-bounty")?.addEventListener("click", () => {
    try {
      simCompleteBounty(sim);
      setBanner("Bounty atomically settled & completed! Remaining award paid to winner and unused escrow returned to sponsor.");
    } catch (e) {
      setBanner(e instanceof Error ? e.message : String(e), true);
    }
    render();
  });

  document.getElementById("btn-allow-auditor")?.addEventListener("click", () => {
    try {
      simAllowAuditorView(sim);
      activeViewer = "auditor";
      setBanner("Selective Compliance Disclosure active! You are now inspecting the decrypted audit trail as Compliance Auditor while Public Observer remains blind.");
    } catch (e) {
      setBanner(e instanceof Error ? e.message : String(e), true);
    }
    render();
  });

  document.getElementById("btn-view-as-auditor")?.addEventListener("click", () => {
    activeViewer = "auditor";
    render();
  });

  document.getElementById("btn-probe-rpc")?.addEventListener("click", async () => {
    rpcProbeMsg = await probeEscrowContract(wallet.escrowAddress);
    render();
  });
}

// Start preloaded with the 3-agent demo ready to inspect on first paint!
runQuickScenario();
