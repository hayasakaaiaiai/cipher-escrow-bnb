/**
 * Custom Inline SVG FHEVM Sealed-Bid Circuit & ACL Architecture Diagram
 * Zero external CDN dependencies — crisp vector rendering at any DPI.
 */
export function renderArchitectureSvg(): string {
  return `
<svg viewBox="0 0 980 340" width="100%" height="auto" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="CipherEscrow Zama FHEVM Architecture Diagram">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0d1421" />
      <stop offset="100%" stop-color="#080c14" />
    </linearGradient>
    <linearGradient id="goldBorder" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#f0b90b" stop-opacity="0.9" />
      <stop offset="100%" stop-color="#f59e0b" stop-opacity="0.4" />
    </linearGradient>
    <linearGradient id="emBorder" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#10b981" stop-opacity="0.9" />
      <stop offset="100%" stop-color="#34d399" stop-opacity="0.4" />
    </linearGradient>
    <marker id="arrowGold" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#f0b90b" />
    </marker>
    <marker id="arrowEm" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#10b981" />
    </marker>
    <marker id="arrowSlate" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748b" />
    </marker>
  </defs>

  <rect x="2" y="2" width="976" height="336" rx="14" fill="url(#bgGrad)" stroke="#1e293b" stroke-width="1.5" />

  <!-- Subtle background grid -->
  <g stroke="#1e293b" stroke-opacity="0.35" stroke-width="1">
    <line x1="250" y1="16" x2="250" y2="324" stroke-dasharray="4 4" />
    <line x1="690" y1="16" x2="690" y2="324" stroke-dasharray="4 4" />
  </g>

  <!-- Column headers -->
  <text x="125" y="34" fill="#94a3b8" font-size="11" font-family="ui-monospace, Menlo, monospace" text-anchor="middle" letter-spacing="1.4">CLIENT ENCRYPTION</text>
  <text x="470" y="34" fill="#f0b90b" font-size="11" font-family="ui-monospace, Menlo, monospace" text-anchor="middle" letter-spacing="1.4">BNB SMART CHAIN × ZAMA FHEVM</text>
  <text x="835" y="34" fill="#10b981" font-size="11" font-family="ui-monospace, Menlo, monospace" text-anchor="middle" letter-spacing="1.4">SELECTIVE DECRYPTION (ACL)</text>

  <!-- Left Box 1: Sponsor -->
  <rect x="24" y="58" width="202" height="96" rx="10" fill="#111827" stroke="url(#goldBorder)" stroke-width="1.5" />
  <text x="40" y="83" fill="#f8fafc" font-size="13" font-weight="700" font-family="system-ui, sans-serif">Protocol Sponsor</text>
  <text x="40" y="103" fill="#94a3b8" font-size="11" font-family="ui-monospace, Menlo, monospace">encrypt64(budget)</text>
  <text x="40" y="121" fill="#94a3b8" font-size="11" font-family="ui-monospace, Menlo, monospace">encrypt64(milestone)</text>
  <text x="40" y="140" fill="#f0b90b" font-size="10" font-family="ui-monospace, Menlo, monospace">+ ZK Input Proof</text>

  <!-- Left Box 2: Competing AI Agents -->
  <rect x="24" y="182" width="202" height="114" rx="10" fill="#111827" stroke="#334155" stroke-width="1.5" />
  <text x="40" y="207" fill="#f8fafc" font-size="13" font-weight="700" font-family="system-ui, sans-serif">AI Agents / Contractors</text>
  <text x="40" y="228" fill="#cbd5e1" font-size="11" font-family="ui-monospace, Menlo, monospace">Agent A: enc(bid_1)</text>
  <text x="40" y="246" fill="#cbd5e1" font-size="11" font-family="ui-monospace, Menlo, monospace">Agent B: enc(bid_2)</text>
  <text x="40" y="264" fill="#cbd5e1" font-size="11" font-family="ui-monospace, Menlo, monospace">Agent C: enc(bid_3)</text>
  <text x="40" y="284" fill="#10b981" font-size="10" font-family="ui-monospace, Menlo, monospace">Zero competitor visibility</text>

  <!-- Center Top Box: CipherEscrow.sol -->
  <rect x="280" y="58" width="380" height="142" rx="12" fill="#0f172a" stroke="url(#goldBorder)" stroke-width="1.8" />
  <text x="300" y="84" fill="#f0b90b" font-size="14" font-weight="700" font-family="ui-monospace, Menlo, monospace">CipherEscrow.sol</text>
  <text x="585" y="84" fill="#10b981" font-size="10" font-family="ui-monospace, Menlo, monospace" text-anchor="end">Branchless FHE</text>
  <line x1="296" y1="95" x2="644" y2="95" stroke="#1e293b" stroke-width="1" />
  <text x="300" y="116" fill="#e2e8f0" font-size="11" font-family="ui-monospace, Menlo, monospace">1. isValid = FHE.and(bid &gt; 0, FHE.le(bid, budget))</text>
  <text x="300" y="136" fill="#e2e8f0" font-size="11" font-family="ui-monospace, Menlo, monospace">2. lowest  = FHE.select(isBetter, bid, lowest)</text>
  <text x="300" y="156" fill="#e2e8f0" font-size="11" font-family="ui-monospace, Menlo, monospace">3. leader  = FHE.select(isBetter, eaddr, leader)</text>
  <text x="300" y="176" fill="#94a3b8" font-size="11" font-family="ui-monospace, Menlo, monospace">4. payout  = FHE.select(canPay, req, enc(0))</text>
  <text x="300" y="191" fill="#34d399" font-size="10" font-family="ui-monospace, Menlo, monospace">No plaintext amounts · No revert side-channels</text>

  <!-- Center Bottom Box: ERC-7984 cUSDT + Zama Coprocessor -->
  <rect x="280" y="220" width="182" height="84" rx="10" fill="#111827" stroke="url(#emBorder)" stroke-width="1.5" />
  <text x="296" y="244" fill="#10b981" font-size="12" font-weight="700" font-family="ui-monospace, Menlo, monospace">ERC-7984 cUSDT</text>
  <text x="296" y="264" fill="#cbd5e1" font-size="10.5" font-family="ui-monospace, Menlo, monospace">confidentialTransferFrom</text>
  <text x="296" y="282" fill="#cbd5e1" font-size="10.5" font-family="ui-monospace, Menlo, monospace">FHESafeMath.tryDecrease</text>
  <text x="296" y="297" fill="#64748b" font-size="9.5" font-family="ui-monospace, Menlo, monospace">cUSDCMock compatible</text>

  <rect x="478" y="220" width="182" height="84" rx="10" fill="#111827" stroke="#334155" stroke-width="1.5" />
  <text x="494" y="244" fill="#f8fafc" font-size="12" font-weight="700" font-family="ui-monospace, Menlo, monospace">Zama Host (BSC 97)</text>
  <text x="494" y="264" fill="#94a3b8" font-size="10" font-family="ui-monospace, Menlo, monospace">ACL: 0x9Adac8...ac36</text>
  <text x="494" y="280" fill="#94a3b8" font-size="10" font-family="ui-monospace, Menlo, monospace">Exec: 0x24f6bB...ce08</text>
  <text x="494" y="296" fill="#94a3b8" font-size="10" font-family="ui-monospace, Menlo, monospace">KMS: 0x1F7CAD...cdcB</text>

  <!-- Right Column: ACL Decryption Targets -->
  <rect x="716" y="58" width="240" height="72" rx="10" fill="#0c1f1a" stroke="#10b981" stroke-width="1.5" />
  <text x="732" y="81" fill="#34d399" font-size="12" font-weight="700" font-family="system-ui, sans-serif">Authorized Parties</text>
  <text x="732" y="100" fill="#cbd5e1" font-size="10.5" font-family="ui-monospace, Menlo, monospace">Sponsor → Budget, Bids, Winner</text>
  <text x="732" y="117" fill="#cbd5e1" font-size="10.5" font-family="ui-monospace, Menlo, monospace">Winner  → Award, Paid, Balance</text>

  <rect x="716" y="144" width="240" height="72" rx="10" fill="#1a170c" stroke="#f0b90b" stroke-width="1.5" />
  <text x="732" y="167" fill="#f0b90b" font-size="12" font-weight="700" font-family="system-ui, sans-serif">Selective Compliance Auditor</text>
  <text x="732" y="186" fill="#cbd5e1" font-size="10.5" font-family="ui-monospace, Menlo, monospace">allowAuditorView(id, auditor)</text>
  <text x="732" y="203" fill="#94a3b8" font-size="10.5" font-family="ui-monospace, Menlo, monospace">EIP-712 userDecrypt audit trail</text>

  <rect x="716" y="230" width="240" height="72" rx="10" fill="#1d0d13" stroke="#f43f5e" stroke-width="1.5" />
  <text x="732" y="253" fill="#fb7185" font-size="12" font-weight="700" font-family="system-ui, sans-serif">Public Chain &amp; Rivals</text>
  <text x="732" y="272" fill="#cbd5e1" font-size="10.5" font-family="ui-monospace, Menlo, monospace">Sees 0x7a9f... handles ONLY</text>
  <text x="732" y="289" fill="#94a3b8" font-size="10.5" font-family="ui-monospace, Menlo, monospace">KMS blocks decrypt (ACL=false)</text>

  <!-- Arrows -->
  <line x1="226" y1="106" x2="276" y2="106" stroke="#f0b90b" stroke-width="1.8" marker-end="url(#arrowGold)" />
  <line x1="226" y1="230" x2="276" y2="155" stroke="#10b981" stroke-width="1.8" marker-end="url(#arrowEm)" />
  <line x1="370" y1="200" x2="370" y2="218" stroke="#10b981" stroke-width="1.6" marker-end="url(#arrowEm)" />
  <line x1="568" y1="200" x2="568" y2="218" stroke="#64748b" stroke-width="1.6" marker-end="url(#arrowSlate)" />
  <line x1="660" y1="100" x2="712" y2="94" stroke="#10b981" stroke-width="1.8" marker-end="url(#arrowEm)" />
  <line x1="660" y1="145" x2="712" y2="178" stroke="#f0b90b" stroke-width="1.8" stroke-dasharray="5 3" marker-end="url(#arrowGold)" />
  <line x1="660" y1="180" x2="712" y2="262" stroke="#f43f5e" stroke-width="1.5" stroke-dasharray="3 3" />
</svg>`;
}
