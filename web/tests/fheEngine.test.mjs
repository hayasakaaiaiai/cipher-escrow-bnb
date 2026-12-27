import test from "node:test";
import assert from "node:assert/strict";
import {
  INITIAL_SPONSOR_BALANCE,
  canDecrypt,
  createInitialState,
  simAllowAuditorView,
  simAwardBounty,
  simCancelBounty,
  simCompleteBounty,
  simCreateBounty,
  simRefundUnusedBudget,
  simReleaseMilestone,
  simSubmitSealedBid,
  viewHandle
} from "../src/fheEngine.ts";

test("Sealed-bid FHE tournament selects lowest valid bid and enforces strict ACL boundaries", () => {
  const state = createInitialState();
  simCreateBounty(state, "BNB Vault Audit", 10000);

  // Over-budget bid, valid bid, and lowest valid bid
  simSubmitSealedBid(state, "agentA", 12500, "ipfs://a");
  simSubmitSealedBid(state, "agentB", 8200, "ipfs://b");
  simSubmitSealedBid(state, "agentC", 6800, "ipfs://c");

  // Sponsor sees lowest valid bid = 6800 (Agent C)
  assert.equal(state.hasValidBid?.plaintext, true);
  assert.equal(state.lowestValidBid?.plaintext, 6800);
  assert.match(String(state.lowestValidBidder?.plaintext), /Agent C/);

  // Public Observer has ZERO decrypt access
  assert.equal(canDecrypt(state.budget, "public"), false);
  assert.equal(canDecrypt(state.lowestValidBid, "public"), false);
  assert.equal(canDecrypt(state.bids[0].amount, "public"), false);
  assert.equal(viewHandle(state.budget, "public", "currency").display, "ENCRYPTED [ACL DENIED]");

  // Anti-budget-probing oracle defense: Agent A can read own bid, CANNOT read budget, Agent B bid, or own withinBudget
  assert.equal(canDecrypt(state.bids[0].amount, "agentA"), true);
  assert.equal(canDecrypt(state.bids[1].amount, "agentA"), false);
  assert.equal(canDecrypt(state.budget, "agentA"), false);
  assert.equal(canDecrypt(state.bids[0].withinBudget, "agentA"), false);

  // Auditor blocked BEFORE allowAuditorView, granted AFTER allowAuditorView
  assert.equal(canDecrypt(state.budget, "auditor"), false);
  assert.equal(canDecrypt(state.bids[2].amount, "auditor"), false);
  simAllowAuditorView(state);
  assert.equal(canDecrypt(state.budget, "auditor"), true);
  assert.equal(canDecrypt(state.lowestValidBid, "auditor"), true);
  assert.equal(canDecrypt(state.bids[2].amount, "auditor"), true);
  // Public STILL blocked after auditor disclosure!
  assert.equal(canDecrypt(state.budget, "public"), false);
});

test("Award, surplus refund protection, branchless over-pay rejection, and exact conservation", () => {
  const state = createInitialState();
  simCreateBounty(state, "Escrow Test", 10000);
  simSubmitSealedBid(state, "agentC", 6800, "ipfs://c");
  simAwardBounty(state, "agentC");

  // Sponsor immediately reclaims 3,200 unused surplus while 6,800 stays locked for Agent C
  simRefundUnusedBudget(state);
  assert.equal(state.remainingEscrow?.plaintext, 6800);
  assert.equal(state.balances.sponsor.plaintext, INITIAL_SPONSOR_BALANCE - 6800);

  // Calling refund again cannot touch committed 6,800
  simRefundUnusedBudget(state);
  assert.equal(state.remainingEscrow?.plaintext, 6800);

  // Milestone 1 pays 2,800
  simReleaseMilestone(state, 2800);
  assert.equal(state.totalPaid?.plaintext, 2800);
  assert.equal(state.balances.agentC.plaintext, 2800);

  // Winner can see awardAmount & totalPaid, CANNOT see sponsor remainingEscrow
  assert.equal(canDecrypt(state.awardAmount, "agentC"), true);
  assert.equal(canDecrypt(state.totalPaid, "agentC"), true);
  assert.equal(canDecrypt(state.remainingEscrow, "agentC"), false);

  // Over-allocation milestone (99,000) branchlessly resolves to 0
  simReleaseMilestone(state, 99000);
  assert.equal(state.totalPaid?.plaintext, 2800);
  assert.equal(state.balances.agentC.plaintext, 2800);

  // Complete bounty settles remaining 4,000 to winner and leaves escrow at 0
  simCompleteBounty(state);
  assert.equal(state.status, "Completed");
  assert.equal(state.remainingEscrow?.plaintext, 0);
  assert.equal(state.balances.escrow.plaintext, 0);
  assert.equal(state.balances.agentC.plaintext, 6800);
  assert.equal(state.balances.sponsor.plaintext + state.balances.agentC.plaintext, INITIAL_SPONSOR_BALANCE);
});

test("Underfunded solvency invariant and open bounty cancellation refund", () => {
  const s1 = createInitialState();
  simCreateBounty(s1, "Overfunded Attempt", INITIAL_SPONSOR_BALANCE + 10000);
  assert.equal(s1.budget?.plaintext, 0);
  assert.equal(s1.balances.escrow.plaintext, 0);
  assert.equal(s1.balances.sponsor.plaintext, INITIAL_SPONSOR_BALANCE);

  const s2 = createInitialState();
  simCreateBounty(s2, "Cancellable", 15000);
  assert.equal(s2.balances.sponsor.plaintext, INITIAL_SPONSOR_BALANCE - 15000);
  simCancelBounty(s2);
  assert.equal(s2.status, "Cancelled");
  assert.equal(s2.balances.sponsor.plaintext, INITIAL_SPONSOR_BALANCE);
  assert.equal(s2.balances.escrow.plaintext, 0);
});
