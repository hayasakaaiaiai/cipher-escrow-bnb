/**
 * CipherEscrow FHEVM Ciphertext & ACL Simulator Engine
 *
 * Mirrors `CipherEscrow.sol` and `ConfidentialUSDT.sol` (OpenZeppelin ERC-7984)
 * opcode-for-opcode so judges can inspect FHE handles, branchless `FHE.select`
 * execution, and Zama persistent ACL rules interactively with $0 wallet gas.
 */

export type ViewerRole =
  | "public"
  | "sponsor"
  | "agentA"
  | "agentB"
  | "agentC"
  | "auditor";

export type BountyStatus = "Idle" | "Open" | "Awarded" | "Completed" | "Cancelled";

export type FheValueType = "euint64" | "ebool" | "eaddress";

export interface EncryptedHandle<T = number | boolean | string> {
  handle: string;
  fheType: FheValueType;
  plaintext: T;
  acl: Set<ViewerRole>;
}

export interface SealedBidRecord {
  bidder: "agentA" | "agentB" | "agentC";
  label: string;
  address: string;
  proposalUri: string;
  submittedAt: string;
  amount: EncryptedHandle<number>;
  withinBudget: EncryptedHandle<boolean>;
}

export interface OpcodeLogEntry {
  id: number;
  timestamp: string;
  action: string;
  caller: ViewerRole;
  opcodes: string[];
  handlesCreated: string[];
  privacyNote: string;
}

export interface EscrowSimulationState {
  bountyId: number;
  title: string;
  titleHash: string;
  deadlineLabel: string;
  status: BountyStatus;
  winner: ("agentA" | "agentB" | "agentC") | null;
  auditorAuthorized: boolean;
  milestoneCount: number;
  // Encrypted on-chain registers
  budget: EncryptedHandle<number> | null;
  remainingEscrow: EncryptedHandle<number> | null;
  awardAmount: EncryptedHandle<number> | null;
  totalPaid: EncryptedHandle<number> | null;
  lowestValidBid: EncryptedHandle<number> | null;
  hasValidBid: EncryptedHandle<boolean> | null;
  awardAccepted: EncryptedHandle<boolean> | null;
  lowestValidBidder: EncryptedHandle<string> | null;
  // ERC-7984 cUSDT confidential balances
  balances: Record<"sponsor" | "escrow" | "agentA" | "agentB" | "agentC", EncryptedHandle<number>>;
  // Sealed bids
  bids: SealedBidRecord[];
  // FHE execution trace
  logs: OpcodeLogEntry[];
  // Internal deterministic nonce for handle generation
  nonce: number;
}

export const ROLE_META: Record<
  ViewerRole,
  { name: string; short: string; address: string; badge: string }
> = {
  public: {
    name: "Public Observer",
    short: "Public",
    address: "0x0000...0000 (Unprivileged)",
    badge: "Zero ACL"
  },
  sponsor: {
    name: "Protocol Sponsor",
    short: "Sponsor",
    address: "0x71C9...4B82",
    badge: "Bounty Creator"
  },
  agentA: {
    name: "Agent Alpha (AuditBot)",
    short: "Agent A",
    address: "0xA104...9E11",
    badge: "Sealed Bidder"
  },
  agentB: {
    name: "Agent Beta (FormalVerify)",
    short: "Agent B",
    address: "0xB208...3C44",
    badge: "Sealed Bidder"
  },
  agentC: {
    name: "Agent Gamma (ZamaGuard)",
    short: "Agent C",
    address: "0xC312...7F90",
    badge: "Sealed Bidder"
  },
  auditor: {
    name: "Compliance Auditor",
    short: "Auditor",
    address: "0xD900...A1D7",
    badge: "Selective ACL"
  }
};

export const INITIAL_SPONSOR_BALANCE = 50000;
const MAX_UINT64_SENTINEL = Number.MAX_SAFE_INTEGER;

function fnvMix(seed: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < seed.length; i++) {
    const c = seed.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + (i << 3);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const p1 = (h1 >>> 0).toString(16).padStart(8, "0");
  const p2 = (h2 >>> 0).toString(16).padStart(8, "0");
  const p3 = ((h1 ^ (h2 >>> 5)) >>> 0).toString(16).padStart(8, "0");
  const p4 = ((Math.imul(h1, 0x27d4eb2d) ^ h2) >>> 0).toString(16).padStart(8, "0");
  return `${p1}${p2}${p3}${p4}`;
}

export function makeHandle<T>(
  state: EscrowSimulationState,
  fheType: FheValueType,
  plaintext: T,
  allowedRoles: ViewerRole[]
): EncryptedHandle<T> {
  state.nonce += 1;
  const typeTag = fheType === "euint64" ? "05" : fheType === "ebool" ? "00" : "07";
  const a = fnvMix(`cipher-escrow:${state.nonce}:${fheType}:${String(plaintext)}:a`);
  const b = fnvMix(`cipher-escrow:${state.nonce}:${fheType}:${String(plaintext)}:b`);
  const handle = `0x${a}${b.slice(0, 28)}00${typeTag}`;
  const acl = new Set<ViewerRole>(allowedRoles);
  return { handle, fheType, plaintext, acl };
}

export function shortHandle(handle: string): string {
  if (handle.length <= 18) return handle;
  return `${handle.slice(0, 10)}…${handle.slice(-6)}`;
}

export function formatCUSDT(amount: number): string {
  return `${amount.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  })} cUSDT`;
}

export function canDecrypt(handle: EncryptedHandle<unknown> | null, viewer: ViewerRole): boolean {
  if (!handle) return false;
  return handle.acl.has(viewer);
}

export function viewHandle(
  handle: EncryptedHandle<number | boolean | string> | null,
  viewer: ViewerRole,
  kind: "currency" | "bool" | "address" = "currency"
): { authorized: boolean; display: string; rawHandle: string } {
  if (!handle) {
    return { authorized: false, display: "—", rawHandle: "0x00000000…000000" };
  }
  const authorized = canDecrypt(handle, viewer);
  if (!authorized) {
    return {
      authorized: false,
      display: "ENCRYPTED [ACL DENIED]",
      rawHandle: shortHandle(handle.handle)
    };
  }
  if (kind === "currency") {
    const v = handle.plaintext as number;
    if (v === MAX_UINT64_SENTINEL) {
      return { authorized: true, display: "None (type(uint64).max)", rawHandle: shortHandle(handle.handle) };
    }
    return { authorized: true, display: formatCUSDT(v), rawHandle: shortHandle(handle.handle) };
  }
  if (kind === "bool") {
    return {
      authorized: true,
      display: handle.plaintext ? "true (Valid)" : "false (Rejected / None)",
      rawHandle: shortHandle(handle.handle)
    };
  }
  const addr = String(handle.plaintext);
  return {
    authorized: true,
    display: addr === "0x0000...0000" ? "None (address(0))" : addr,
    rawHandle: shortHandle(handle.handle)
  };
}

function nowTime(): string {
  return new Date().toISOString().slice(11, 19) + " UTC";
}

function appendLog(
  state: EscrowSimulationState,
  action: string,
  caller: ViewerRole,
  opcodes: string[],
  handlesCreated: string[],
  privacyNote: string
): void {
  state.logs.unshift({
    id: state.logs.length + 1,
    timestamp: nowTime(),
    action,
    caller,
    opcodes,
    handlesCreated: handlesCreated.map(shortHandle),
    privacyNote
  });
}

function withAuditors(state: EscrowSimulationState, base: ViewerRole[]): ViewerRole[] {
  return state.auditorAuthorized ? [...base, "auditor"] : base;
}

export function createInitialState(): EscrowSimulationState {
  const state: EscrowSimulationState = {
    bountyId: 0,
    title: "BNB DeFi Vault FHE Security Audit",
    titleHash: "0x8e4c2b91f0a5d172c6438e12a98b0f7e51d2a49918b3c0a76f43d92014c8a6b1",
    deadlineLabel: "7 days from creation",
    status: "Idle",
    winner: null,
    auditorAuthorized: false,
    milestoneCount: 0,
    budget: null,
    remainingEscrow: null,
    awardAmount: null,
    totalPaid: null,
    lowestValidBid: null,
    hasValidBid: null,
    awardAccepted: null,
    lowestValidBidder: null,
    balances: {} as EscrowSimulationState["balances"],
    bids: [],
    logs: [],
    nonce: 100
  };

  state.balances = {
    sponsor: makeHandle(state, "euint64", INITIAL_SPONSOR_BALANCE, ["sponsor"]),
    escrow: makeHandle(state, "euint64", 0, []),
    agentA: makeHandle(state, "euint64", 0, ["agentA"]),
    agentB: makeHandle(state, "euint64", 0, ["agentB"]),
    agentC: makeHandle(state, "euint64", 0, ["agentC"])
  };

  return state;
}

export function simCreateBounty(
  state: EscrowSimulationState,
  title: string,
  budgetAmount: number
): EscrowSimulationState {
  const cleanBudget = Math.max(0, Math.floor(budgetAmount));
  const sponsorBal = state.balances.sponsor.plaintext;
  // Mirrors ERC-7984 FHESafeMath.tryDecrease: branchless 0 if sponsor underfunded!
  const actualLocked = cleanBudget <= sponsorBal ? cleanBudget : 0;

  state.bountyId = 1;
  state.title = title.trim() || "BNB DeFi Vault FHE Security Audit";
  state.titleHash = `0x${fnvMix(state.title)}${fnvMix(state.title + ":cid")}`;
  state.status = "Open";
  state.winner = null;
  state.milestoneCount = 0;
  state.bids = [];
  state.auditorAuthorized = false;

  state.balances.sponsor = makeHandle(state, "euint64", sponsorBal - actualLocked, ["sponsor"]);
  state.balances.escrow = makeHandle(state, "euint64", actualLocked, []);

  const locked = makeHandle(state, "euint64", actualLocked, withAuditors(state, ["sponsor"]));
  const zero = makeHandle(state, "euint64", 0, withAuditors(state, ["sponsor"]));
  const maxBid = makeHandle(state, "euint64", MAX_UINT64_SENTINEL, withAuditors(state, ["sponsor"]));
  const noValid = makeHandle(state, "ebool", false, withAuditors(state, ["sponsor"]));
  const notAcc = makeHandle(state, "ebool", false, withAuditors(state, ["sponsor"]));
  const zeroBidder = makeHandle(state, "eaddress", "0x0000...0000", withAuditors(state, ["sponsor"]));

  state.budget = locked;
  state.remainingEscrow = locked;
  state.awardAmount = zero;
  state.totalPaid = zero;
  state.lowestValidBid = maxBid;
  state.hasValidBid = noValid;
  state.awardAccepted = notAcc;
  state.lowestValidBidder = zeroBidder;

  appendLog(
    state,
    "createBounty(titleHash, deadline, encBudget, inputProof)",
    "sponsor",
    [
      "FHE.fromExternal(encryptedBudget, inputProof)",
      "FHE.allowTransient(requestedBudget, address(cUSDT))",
      "locked = cUSDT.confidentialTransferFrom(sponsor, escrow, requestedBudget)",
      "FHE.allowThis(locked); FHE.allow(locked, sponsor)"
    ],
    [locked.handle, state.balances.sponsor.handle],
    actualLocked > 0
      ? "Encrypted cUSDT locked in escrow. Zero plaintext budget emitted in calldata, state, or BountyCreated event."
      : "Underfunded sponsor handled branchlessly via ERC-7984 FHESafeMath.tryDecrease → locked encrypted 0 (solvency preserved)."
  );

  return state;
}

export function simSubmitSealedBid(
  state: EscrowSimulationState,
  bidder: "agentA" | "agentB" | "agentC",
  bidAmount: number,
  proposalUri: string
): EscrowSimulationState {
  if (state.status !== "Open" || !state.budget || !state.lowestValidBid || !state.hasValidBid || !state.lowestValidBidder) {
    throw new Error("Bounty must be Open to submit sealed bids.");
  }
  if (state.bids.some((b) => b.bidder === bidder)) {
    throw new Error(`${ROLE_META[bidder].short} already submitted a sealed bid.`);
  }

  const cleanBid = Math.max(0, Math.floor(bidAmount));
  const budgetVal = state.budget.plaintext;
  const isValid = cleanBid > 0 && cleanBid <= budgetVal;
  const prevHasValid = state.hasValidBid.plaintext;
  const prevLowest = state.lowestValidBid.plaintext;
  const isNewBest = isValid && (!prevHasValid || cleanBid < prevLowest);

  const nextLowestVal = isNewBest ? cleanBid : prevLowest;
  const nextBidderLabel = isNewBest
    ? `${ROLE_META[bidder].short} (${ROLE_META[bidder].address})`
    : state.lowestValidBidder.plaintext;
  const nextHasValidVal = prevHasValid || isValid;

  const bidHandle = makeHandle(state, "euint64", cleanBid, withAuditors(state, ["sponsor", bidder]));
  // Anti-budget-probing oracle defense: bidder NEVER gets ACL on `withinBudget`!
  const validHandle = makeHandle(state, "ebool", isValid, withAuditors(state, ["sponsor"]));

  state.lowestValidBid = makeHandle(state, "euint64", nextLowestVal, withAuditors(state, ["sponsor"]));
  state.lowestValidBidder = makeHandle(state, "eaddress", nextBidderLabel, withAuditors(state, ["sponsor"]));
  state.hasValidBid = makeHandle(state, "ebool", nextHasValidVal, withAuditors(state, ["sponsor"]));

  state.bids.push({
    bidder,
    label: ROLE_META[bidder].name,
    address: ROLE_META[bidder].address,
    proposalUri: proposalUri.trim() || `ipfs://QmProposal_${bidder}`,
    submittedAt: nowTime(),
    amount: bidHandle,
    withinBudget: validHandle
  });

  appendLog(
    state,
    `submitSealedBid(#1, encBid, inputProof, "${proposalUri}")`,
    bidder,
    [
      "bidAmt = FHE.fromExternal(encryptedBidAmount, inputProof)",
      "isValid = FHE.and(FHE.gt(bidAmt, 0), FHE.le(bidAmt, b.budget))",
      "isNewBest = FHE.and(isValid, FHE.or(FHE.not(b.hasValidBid), FHE.lt(bidAmt, b.lowestValidBid)))",
      "b.lowestValidBid = FHE.select(isNewBest, bidAmt, b.lowestValidBid)",
      "b.lowestValidBidder = FHE.select(isNewBest, FHE.asEaddress(msg.sender), b.lowestValidBidder)"
    ],
    [bidHandle.handle, validHandle.handle, state.lowestValidBid.handle],
    "Homomorphic tournament executed branchlessly. Competing bidders cannot decrypt this bid, and the bidder cannot decrypt `withinBudget` (blocks budget-probing oracles)."
  );

  return state;
}

export function simAwardBounty(
  state: EscrowSimulationState,
  winner: "agentA" | "agentB" | "agentC",
  customAwardAmount?: number
): EscrowSimulationState {
  if (state.status !== "Open" || !state.remainingEscrow || !state.totalPaid) {
    throw new Error("Bounty must be Open to award.");
  }
  const bid = state.bids.find((b) => b.bidder === winner);
  if (!bid) {
    throw new Error("Selected winner has not submitted a sealed bid.");
  }

  const requested = customAwardAmount !== undefined ? Math.max(0, Math.floor(customAwardAmount)) : bid.amount.plaintext;
  const remaining = state.remainingEscrow.plaintext;
  const accepted = requested > 0 && requested <= remaining;
  const approved = accepted ? requested : 0;

  state.status = "Awarded";
  state.winner = winner;
  state.awardAmount = makeHandle(state, "euint64", approved, withAuditors(state, ["sponsor", winner]));
  state.awardAccepted = makeHandle(state, "ebool", accepted, withAuditors(state, ["sponsor", winner]));
  state.totalPaid.acl.add(winner);

  const fnName =
    customAwardAmount !== undefined
      ? `awardBounty(#1, ${ROLE_META[winner].short}, encAward, proof)`
      : `awardSubmittedBid(#1, ${ROLE_META[winner].short})`;

  appendLog(
    state,
    fnName,
    "sponsor",
    [
      "withinEscrow = FHE.le(requestedAward, b.remainingEscrow)",
      "accepted = FHE.and(FHE.gt(requestedAward, 0), withinEscrow)",
      "approvedAward = FHE.select(accepted, requestedAward, FHE.asEuint64(0))",
      "FHE.allow(approvedAward, sponsor); FHE.allow(approvedAward, winner)"
    ],
    [state.awardAmount.handle, state.awardAccepted.handle],
    accepted
      ? `Winner (${ROLE_META[winner].short}) granted ACL on encrypted awardAmount & totalPaid. Losing bids and sponsor surplus remain hidden.`
      : "Over-budget award rejected branchlessly via FHE.select → approvedAward = encrypted 0 (zero revert oracle leak)."
  );

  return state;
}

export function simReleaseMilestone(
  state: EscrowSimulationState,
  payoutAmount: number
): EscrowSimulationState {
  if (state.status !== "Awarded" || !state.winner || !state.awardAmount || !state.totalPaid || !state.remainingEscrow) {
    throw new Error("Bounty must be Awarded to release milestones.");
  }

  const req = Math.max(0, Math.floor(payoutAmount));
  const remainingAward = state.awardAmount.plaintext - state.totalPaid.plaintext;
  const remainingEscrow = state.remainingEscrow.plaintext;
  const canPay = req <= remainingAward && req <= remainingEscrow;
  const actualPaid = canPay ? req : 0;

  const winner = state.winner;
  const newTotalPaid = state.totalPaid.plaintext + actualPaid;
  const newRemainingEscrow = remainingEscrow - actualPaid;
  const winnerNewBal = state.balances[winner].plaintext + actualPaid;

  state.milestoneCount += 1;
  state.totalPaid = makeHandle(state, "euint64", newTotalPaid, withAuditors(state, ["sponsor", winner]));
  // Winner does NOT get ACL on remainingEscrow (preserves sponsor's secret surplus!)
  state.remainingEscrow = makeHandle(state, "euint64", newRemainingEscrow, withAuditors(state, ["sponsor"]));
  state.balances[winner] = makeHandle(state, "euint64", winnerNewBal, [winner]);
  state.balances.escrow = makeHandle(state, "euint64", newRemainingEscrow, []);

  appendLog(
    state,
    `releaseMilestone(#1, encPayout, inputProof) [Milestone #${state.milestoneCount}]`,
    "sponsor",
    [
      "remainingAward = FHE.sub(b.awardAmount, b.totalPaid)",
      "canPay = FHE.and(FHE.le(req, remainingAward), FHE.le(req, b.remainingEscrow))",
      "safePayout = FHE.select(canPay, req, FHE.asEuint64(0))",
      "actualPaid = cUSDT.confidentialTransfer(winner, safePayout)"
    ],
    [state.totalPaid.handle, state.remainingEscrow.handle, state.balances[winner].handle],
    canPay
      ? `Confidential ERC-7984 payout transferred to ${ROLE_META[winner].short}. Public observers see only ciphertext handles.`
      : "Over-allocation milestone branchlessly clamped to encrypted 0 via FHE.select (zero underflow, zero revert side-channel)."
  );

  return state;
}

export function simRefundUnusedBudget(state: EscrowSimulationState): EscrowSimulationState {
  if (
    (state.status !== "Awarded" && state.status !== "Completed") ||
    !state.awardAmount ||
    !state.totalPaid ||
    !state.remainingEscrow
  ) {
    throw new Error("Bounty must be Awarded or Completed to refund unused budget.");
  }

  const unpaidAward = state.awardAmount.plaintext - state.totalPaid.plaintext;
  const remaining = state.remainingEscrow.plaintext;
  const hasSurplus = remaining > unpaidAward;
  const surplus = hasSurplus ? remaining - unpaidAward : 0;

  const newRemaining = remaining - surplus;
  const newSponsorBal = state.balances.sponsor.plaintext + surplus;

  state.remainingEscrow = makeHandle(state, "euint64", newRemaining, withAuditors(state, ["sponsor"]));
  state.balances.sponsor = makeHandle(state, "euint64", newSponsorBal, ["sponsor"]);
  state.balances.escrow = makeHandle(state, "euint64", newRemaining, []);

  appendLog(
    state,
    "refundUnusedBudget(#1)",
    "sponsor",
    [
      "unpaidAward = FHE.sub(b.awardAmount, b.totalPaid)",
      "hasSurplus = FHE.gt(b.remainingEscrow, unpaidAward)",
      "surplus = FHE.select(hasSurplus, FHE.sub(b.remainingEscrow, unpaidAward), 0)",
      "cUSDT.confidentialTransfer(sponsor, surplus)"
    ],
    [state.remainingEscrow.handle, state.balances.sponsor.handle],
    surplus > 0
      ? "Unallocated surplus refunded confidentially to sponsor while unpaid winner milestones remain cryptographically reserved."
      : "No unallocated surplus above winner's committed unpaidAward — refunded encrypted 0 (contractor rug-pull impossible)."
  );

  return state;
}

export function simCompleteBounty(state: EscrowSimulationState): EscrowSimulationState {
  if (state.status !== "Awarded" || !state.winner || !state.awardAmount || !state.totalPaid || !state.remainingEscrow) {
    throw new Error("Bounty must be Awarded to complete.");
  }

  const winner = state.winner;
  const unpaidAward = state.awardAmount.plaintext - state.totalPaid.plaintext;
  const remaining = state.remainingEscrow.plaintext;
  const finalPay = unpaidAward <= remaining ? unpaidAward : remaining;
  const finalRefund = remaining - finalPay;

  state.status = "Completed";
  state.totalPaid = makeHandle(state, "euint64", state.totalPaid.plaintext + finalPay, withAuditors(state, ["sponsor", winner]));
  state.remainingEscrow = makeHandle(state, "euint64", 0, withAuditors(state, ["sponsor"]));
  state.balances[winner] = makeHandle(state, "euint64", state.balances[winner].plaintext + finalPay, [winner]);
  state.balances.sponsor = makeHandle(state, "euint64", state.balances.sponsor.plaintext + finalRefund, ["sponsor"]);
  state.balances.escrow = makeHandle(state, "euint64", 0, []);

  appendLog(
    state,
    "completeBounty(#1)",
    "sponsor",
    [
      "payout = FHE.select(FHE.le(unpaidAward, b.remainingEscrow), unpaidAward, b.remainingEscrow)",
      "cUSDT.confidentialTransfer(winner, payout)",
      "afterPay = FHE.sub(b.remainingEscrow, payout)",
      "cUSDT.confidentialTransfer(sponsor, afterPay)"
    ],
    [state.totalPaid.handle, state.remainingEscrow.handle],
    "Atomic confidential settlement complete: remaining award delivered to winner and unused surplus returned to sponsor."
  );

  return state;
}

export function simCancelBounty(state: EscrowSimulationState): EscrowSimulationState {
  if (state.status !== "Open" || !state.remainingEscrow) {
    throw new Error("Only Open bounties can be cancelled.");
  }
  const locked = state.remainingEscrow.plaintext;
  state.status = "Cancelled";
  state.remainingEscrow = makeHandle(state, "euint64", 0, withAuditors(state, ["sponsor"]));
  state.balances.sponsor = makeHandle(state, "euint64", state.balances.sponsor.plaintext + locked, ["sponsor"]);
  state.balances.escrow = makeHandle(state, "euint64", 0, []);

  appendLog(
    state,
    "cancelBounty(#1)",
    "sponsor",
    [
      "FHE.allowTransient(b.remainingEscrow, address(cUSDT))",
      "refunded = cUSDT.confidentialTransfer(sponsor, b.remainingEscrow)",
      "b.remainingEscrow = FHE.sub(b.remainingEscrow, refunded)"
    ],
    [state.remainingEscrow.handle, state.balances.sponsor.handle],
    "Open bounty cancelled. 100% of locked cUSDT returned confidentially to sponsor."
  );

  return state;
}

export function simAllowAuditorView(state: EscrowSimulationState): EscrowSimulationState {
  if (state.status === "Idle" || !state.budget) {
    throw new Error("Create a bounty before authorizing an auditor.");
  }
  state.auditorAuthorized = true;

  const bountyHandles: Array<EncryptedHandle<unknown> | null> = [
    state.budget,
    state.remainingEscrow,
    state.awardAmount,
    state.totalPaid,
    state.lowestValidBid,
    state.hasValidBid,
    state.awardAccepted,
    state.lowestValidBidder
  ];
  for (const h of bountyHandles) {
    if (h) h.acl.add("auditor");
  }
  for (const bid of state.bids) {
    bid.amount.acl.add("auditor");
    bid.withinBudget.acl.add("auditor");
  }

  appendLog(
    state,
    `allowAuditorView(#1, ${ROLE_META.auditor.address})`,
    "sponsor",
    [
      "FHE.allow(b.budget, auditor); FHE.allow(b.remainingEscrow, auditor);",
      "FHE.allow(b.awardAmount, auditor); FHE.allow(b.totalPaid, auditor);",
      "FHE.allow(b.lowestValidBid, auditor); FHE.allow(b.lowestValidBidder, auditor);",
      "for (bidder in bidders) { FHE.allow(bid.amount, auditor); FHE.allow(bid.withinBudget, auditor); }"
    ],
    [state.budget.handle],
    "Selective compliance disclosure granted! Compliance Auditor can now decrypt the full audit trail while Public Observers remain 100% blind."
  );

  return state;
}
