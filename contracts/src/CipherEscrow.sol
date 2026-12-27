// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint64, eaddress, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {IERC7984} from "@openzeppelin/confidential-contracts/interfaces/IERC7984.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {ZamaBnbConfig} from "./ZamaBnbConfig.sol";

/**
 * @title  CipherEscrow
 * @notice Confidential AI-Agent Sealed-Bid Bounty & Milestone Escrow Protocol built on
 *         Zama FHEVM + OpenZeppelin Confidential ERC-7984 (cUSDT / cUSDC) for BNB Smart Chain.
 *
 * @dev    Privacy & Confidentiality Design (Zero Plaintext Financial Leaks):
 *         1. Bounty budgets, contractor/agent bids, lowest-valid-bid selection, winning-bidder
 *            pointer, negotiated awards, milestone payouts, and unused budget refunds remain
 *            encrypted end-to-end as FHEVM ciphertexts (`euint64`, `ebool`, `eaddress`).
 *         2. Branchless Execution: Over-budget bids, over-budget awards, and over-allocation
 *            milestone payouts NEVER revert on encrypted predicates — they resolve cleanly via
 *            `FHE.select` to encrypted `0` or no-op updates, eliminating revert-oracle leakage.
 *         3. Solvency Invariant: `createBounty` credits the actual `euint64` transferred handle
 *            returned by `IERC7984.confidentialTransferFrom` (NOT the caller's requested input),
 *            preventing underfunded sponsors from inflating pooled escrow balances.
 *         4. Anti-Budget-Probing ACL: Bidders receive ACL decrypt rights ONLY for their own
 *            submitted `bid.amount` — NEVER for `bid.withinBudget`, `bounty.budget`, or
 *            `bounty.lowestValidBid`. This blocks Sybil binary-search attacks on the secret budget.
 *         5. Selective Compliance Disclosure: Sponsors can authorize one or more designated
 *            auditors (`allowAuditorView`) via Zama persistent ACL (`FHE.allow`) to decrypt the
 *            full bounty audit trail without exposing anything publicly.
 */
contract CipherEscrow is ZamaBnbConfig, ReentrancyGuard {
    enum BountyStatus {
        Open,
        Awarded,
        Completed,
        Cancelled
    }

    struct Bounty {
        address sponsor;
        address winner;
        address latestAuditor;
        bytes32 titleHash;
        uint64 deadline;
        BountyStatus status;
        uint32 bidCount;
        uint32 milestoneCount;
        // --- Encrypted FHEVM financial state ---
        euint64 budget;
        euint64 remainingEscrow;
        euint64 awardAmount;
        euint64 totalPaid;
        euint64 lowestValidBid;
        ebool hasValidBid;
        ebool awardAccepted;
        eaddress lowestValidBidder;
    }

    struct SealedBid {
        bool submitted;
        uint64 submittedAt;
        euint64 amount;
        ebool withinBudget;
        string proposalUri;
    }

    /// @notice Bounded to guarantee O(1) gas & HCU bounds during retroactive auditor ACL grants.
    uint32 public constant MAX_BIDS_PER_BOUNTY = 64;
    uint8 public constant MAX_AUDITORS_PER_BOUNTY = 8;

    IERC7984 public immutable token;
    uint256 public nextBountyId;

    mapping(uint256 bountyId => Bounty) private _bounties;
    mapping(uint256 bountyId => address[]) private _bountyBidders;
    mapping(uint256 bountyId => mapping(address bidder => SealedBid)) private _bids;
    mapping(uint256 bountyId => address[]) private _bountyAuditors;
    mapping(uint256 bountyId => mapping(address auditor => bool)) public isAuditor;

    // --- Custom Errors ---
    error InvalidTokenAddress();
    error InvalidTitleHash();
    error InvalidDeadline(uint64 deadline, uint256 currentTimestamp);
    error BountyNotFound(uint256 bountyId);
    error UnauthorizedSponsor(address caller, address sponsor);
    error InvalidBountyStatus(BountyStatus actual, BountyStatus expected);
    error BiddingDeadlinePassed(uint64 deadline, uint256 currentTimestamp);
    error SponsorCannotBid();
    error DuplicateBid(uint256 bountyId, address bidder);
    error EmptyProposalUri();
    error MaxBidsReached(uint256 bountyId);
    error InvalidWinner(address winner);
    error BidderNotFound(uint256 bountyId, address bidder);
    error InvalidAuditor(address auditor);
    error MaxAuditorsReached(uint256 bountyId);

    // --- Privacy-Preserving Events (ZERO plaintext amounts or encrypted booleans leaked) ---
    event BountyCreated(
        uint256 indexed bountyId,
        address indexed sponsor,
        bytes32 indexed titleHash,
        uint64 deadline
    );
    event SealedBidSubmitted(uint256 indexed bountyId, address indexed bidder, string proposalUri);
    event BountyAwarded(uint256 indexed bountyId, address indexed sponsor, address indexed winner);
    event MilestoneReleased(uint256 indexed bountyId, address indexed winner, uint32 indexed milestoneIndex);
    event UnusedBudgetRefunded(uint256 indexed bountyId, address indexed sponsor);
    event BountyCompleted(uint256 indexed bountyId, address indexed sponsor, address indexed winner);
    event BountyCancelled(uint256 indexed bountyId, address indexed sponsor);
    event AuditorAuthorized(uint256 indexed bountyId, address indexed sponsor, address indexed auditor);

    constructor(address confidentialToken_) {
        if (confidentialToken_ == address(0)) revert InvalidTokenAddress();
        token = IERC7984(confidentialToken_);
    }

    modifier bountyExists(uint256 bountyId) {
        if (_bounties[bountyId].sponsor == address(0)) revert BountyNotFound(bountyId);
        _;
    }

    modifier onlySponsor(uint256 bountyId) {
        address sponsor = _bounties[bountyId].sponsor;
        if (sponsor == address(0)) revert BountyNotFound(bountyId);
        if (msg.sender != sponsor) revert UnauthorizedSponsor(msg.sender, sponsor);
        _;
    }

    /**
     * @notice Creates a new confidential bounty and locks encrypted cUSDT budget from the sponsor.
     * @dev    Sponsor must first approve this contract as a time-bounded ERC-7984 operator via
     *         `token.setOperator(address(escrow), until)`. Credits the actual transferred ciphertext
     *         returned by `confidentialTransferFrom` so underfunded calls safely lock encrypted `0`.
     * @param titleHash Keccak256 hash of the bounty scope / IPFS specification CID.
     * @param deadline Unix timestamp after which sealed bids can no longer be submitted.
     * @param encryptedBudget Externally encrypted budget handle (`externalEuint64`).
     * @param inputProof Zama input proof binding `encryptedBudget` to `msg.sender` and this contract.
     */
    function createBounty(
        bytes32 titleHash,
        uint64 deadline,
        externalEuint64 encryptedBudget,
        bytes calldata inputProof
    ) external nonReentrant returns (uint256 bountyId) {
        if (titleHash == bytes32(0)) revert InvalidTitleHash();
        if (deadline <= block.timestamp) revert InvalidDeadline(deadline, block.timestamp);

        euint64 requestedBudget = FHE.fromExternal(encryptedBudget, inputProof);
        FHE.allowTransient(requestedBudget, address(token));
        euint64 lockedBudget = token.confidentialTransferFrom(msg.sender, address(this), requestedBudget);

        bountyId = ++nextBountyId;
        Bounty storage b = _bounties[bountyId];
        b.sponsor = msg.sender;
        b.titleHash = titleHash;
        b.deadline = deadline;
        b.status = BountyStatus.Open;
        _initBountyRegisters(bountyId, b, lockedBudget, msg.sender);

        emit BountyCreated(bountyId, msg.sender, titleHash, deadline);
    }

    /**
     * @notice Submits a sealed contractor / AI-agent bid encrypted under FHE.
     * @dev    Homomorphically evaluates `(bid > 0) && (bid <= budget)` and updates the encrypted
     *         `(lowestValidBid, lowestValidBidder, hasValidBid)` tournament registers using
     *         branchless `FHE.select` without revealing any losing bid or whether a bid exceeded budget.
     */
    function submitSealedBid(
        uint256 bountyId,
        externalEuint64 encryptedBidAmount,
        bytes calldata inputProof,
        string calldata proposalUri
    ) external nonReentrant bountyExists(bountyId) {
        Bounty storage b = _bounties[bountyId];
        if (b.status != BountyStatus.Open) revert InvalidBountyStatus(b.status, BountyStatus.Open);
        if (block.timestamp > b.deadline) revert BiddingDeadlinePassed(b.deadline, block.timestamp);
        if (msg.sender == b.sponsor) revert SponsorCannotBid();
        if (bytes(proposalUri).length == 0) revert EmptyProposalUri();
        if (_bids[bountyId][msg.sender].submitted) revert DuplicateBid(bountyId, msg.sender);
        if (b.bidCount >= MAX_BIDS_PER_BOUNTY) revert MaxBidsReached(bountyId);

        euint64 bidAmt = FHE.fromExternal(encryptedBidAmount, inputProof);
        ebool isValid = _updateLowestBid(bountyId, b, bidAmt, msg.sender);

        b.bidCount += 1;
        _bountyBidders[bountyId].push(msg.sender);
        _bids[bountyId][msg.sender] = SealedBid({
            submitted: true,
            submittedAt: uint64(block.timestamp),
            amount: bidAmt,
            withinBudget: isValid,
            proposalUri: proposalUri
        });

        // Bidder may decrypt ONLY their own bid amount — never `withinBudget` or `lowestValidBid`
        // (prevents Sybil binary-search oracle attacks against the sponsor's confidential budget).
        _allowUint(bountyId, bidAmt, b.sponsor, msg.sender);
        _allowBool(bountyId, isValid, b.sponsor, address(0));

        emit SealedBidSubmitted(bountyId, msg.sender, proposalUri);
    }

    /**
     * @notice Awards an open bounty to a bidder with an encrypted negotiated award amount.
     * @dev    Checks `FHE.le(requestedAward, remainingEscrow)` branchlessly: if the requested
     *         award exceeds locked escrow, `awardAmount` resolves cleanly to encrypted `0` and
     *         `awardAccepted` resolves to encrypted `false` with zero plaintext leakage.
     */
    function awardBounty(
        uint256 bountyId,
        address winner,
        externalEuint64 encryptedAwardAmount,
        bytes calldata inputProof
    ) external nonReentrant onlySponsor(bountyId) {
        Bounty storage b = _bounties[bountyId];
        if (b.status != BountyStatus.Open) revert InvalidBountyStatus(b.status, BountyStatus.Open);
        if (winner == address(0) || winner == b.sponsor) revert InvalidWinner(winner);
        if (!_bids[bountyId][winner].submitted) revert BidderNotFound(bountyId, winner);

        euint64 requestedAward = FHE.fromExternal(encryptedAwardAmount, inputProof);
        ebool nonZero = FHE.gt(requestedAward, FHE.asEuint64(0));
        ebool withinEscrow = FHE.le(requestedAward, b.remainingEscrow);
        ebool accepted = FHE.and(nonZero, withinEscrow);
        euint64 approvedAward = FHE.select(accepted, requestedAward, FHE.asEuint64(0));

        _finalizeAward(bountyId, b, winner, approvedAward, accepted);
    }

    /**
     * @notice Convenience award path: awards the bounty directly at the winner's sealed bid amount
     *         without requiring the sponsor to re-encrypt the ciphertext off-chain.
     * @dev    Branchlessly rejects an over-budget bid via `FHE.select(bid.withinBudget, bid.amount, 0)`.
     */
    function awardSubmittedBid(uint256 bountyId, address winner) external nonReentrant onlySponsor(bountyId) {
        Bounty storage b = _bounties[bountyId];
        if (b.status != BountyStatus.Open) revert InvalidBountyStatus(b.status, BountyStatus.Open);
        if (winner == address(0) || winner == b.sponsor) revert InvalidWinner(winner);

        SealedBid storage winningBid = _bids[bountyId][winner];
        if (!winningBid.submitted) revert BidderNotFound(bountyId, winner);

        ebool withinEscrow = FHE.le(winningBid.amount, b.remainingEscrow);
        ebool accepted = FHE.and(winningBid.withinBudget, withinEscrow);
        euint64 approvedAward = FHE.select(accepted, winningBid.amount, FHE.asEuint64(0));

        _finalizeAward(bountyId, b, winner, approvedAward, accepted);
    }

    /**
     * @notice Releases an encrypted milestone payout in cUSDT to the awarded contractor/agent.
     * @dev    Verifies both `payout <= (awardAmount - totalPaid)` and `payout <= remainingEscrow`
     *         entirely under FHE. Any over-allocation payout resolves branchlessly to encrypted `0`
     *         via `FHE.select`, preventing underflow and revert-side-channel leaks.
     */
    function releaseMilestone(
        uint256 bountyId,
        externalEuint64 encryptedPayout,
        bytes calldata inputProof
    ) external nonReentrant onlySponsor(bountyId) returns (euint64 actualPaid) {
        Bounty storage b = _bounties[bountyId];
        if (b.status != BountyStatus.Awarded) revert InvalidBountyStatus(b.status, BountyStatus.Awarded);

        euint64 safePayout = _computeSafeMilestonePayout(b, encryptedPayout, inputProof);
        FHE.allowTransient(safePayout, address(token));
        actualPaid = token.confidentialTransfer(b.winner, safePayout);

        b.totalPaid = FHE.add(b.totalPaid, actualPaid);
        b.remainingEscrow = FHE.sub(b.remainingEscrow, actualPaid);
        b.milestoneCount += 1;

        _allowUint(bountyId, actualPaid, b.sponsor, b.winner);
        _allowUint(bountyId, b.totalPaid, b.sponsor, b.winner);
        // Winner does NOT receive ACL on `remainingEscrow` so sponsor's unallocated surplus stays private.
        _allowUint(bountyId, b.remainingEscrow, b.sponsor, address(0));

        emit MilestoneReleased(bountyId, b.winner, b.milestoneCount);
    }

    /**
     * @notice Refunds unallocated encrypted surplus (`remainingEscrow - unpaidAward`) back to the sponsor.
     * @dev    Cryptographically preserves `unpaidAward = awardAmount - totalPaid` locked for the
     *         winner while awarded, preventing sponsor rug-pulls on committed milestone funds.
     */
    function refundUnusedBudget(uint256 bountyId)
        external
        nonReentrant
        onlySponsor(bountyId)
        returns (euint64 actualRefunded)
    {
        Bounty storage b = _bounties[bountyId];
        if (b.status != BountyStatus.Awarded && b.status != BountyStatus.Completed) {
            revert InvalidBountyStatus(b.status, BountyStatus.Awarded);
        }

        euint64 unpaidAward = FHE.sub(b.awardAmount, b.totalPaid);
        ebool hasSurplus = FHE.gt(b.remainingEscrow, unpaidAward);
        euint64 surplus = FHE.select(hasSurplus, FHE.sub(b.remainingEscrow, unpaidAward), FHE.asEuint64(0));

        FHE.allowTransient(surplus, address(token));
        actualRefunded = token.confidentialTransfer(b.sponsor, surplus);

        euint64 newRemainingEscrow = FHE.sub(b.remainingEscrow, actualRefunded);
        b.remainingEscrow = newRemainingEscrow;

        _allowUint(bountyId, actualRefunded, b.sponsor, address(0));
        _allowUint(bountyId, newRemainingEscrow, b.sponsor, address(0));

        emit UnusedBudgetRefunded(bountyId, b.sponsor);
    }

    /**
     * @notice Atomically settles any remaining unpaid award to the winner, refunds leftover surplus
     *         to the sponsor, and marks the bounty `Completed`.
     */
    function completeBounty(uint256 bountyId)
        external
        nonReentrant
        onlySponsor(bountyId)
        returns (euint64 finalPaid, euint64 finalRefunded)
    {
        Bounty storage b = _bounties[bountyId];
        if (b.status != BountyStatus.Awarded) revert InvalidBountyStatus(b.status, BountyStatus.Awarded);

        b.status = BountyStatus.Completed;

        euint64 unpaidAward = FHE.sub(b.awardAmount, b.totalPaid);
        ebool canCover = FHE.le(unpaidAward, b.remainingEscrow);
        euint64 payout = FHE.select(canCover, unpaidAward, b.remainingEscrow);

        FHE.allowTransient(payout, address(token));
        finalPaid = token.confidentialTransfer(b.winner, payout);

        euint64 afterPayEscrow = FHE.sub(b.remainingEscrow, finalPaid);
        FHE.allowTransient(afterPayEscrow, address(token));
        finalRefunded = token.confidentialTransfer(b.sponsor, afterPayEscrow);

        euint64 newTotalPaid = FHE.add(b.totalPaid, finalPaid);
        euint64 newRemainingEscrow = FHE.sub(afterPayEscrow, finalRefunded);

        b.totalPaid = newTotalPaid;
        b.remainingEscrow = newRemainingEscrow;

        _allowUint(bountyId, finalPaid, b.sponsor, b.winner);
        _allowUint(bountyId, newTotalPaid, b.sponsor, b.winner);
        _allowUint(bountyId, finalRefunded, b.sponsor, address(0));
        _allowUint(bountyId, newRemainingEscrow, b.sponsor, address(0));

        emit BountyCompleted(bountyId, b.sponsor, b.winner);
    }

    /**
     * @notice Cancels an open (unawarded) bounty and confidentially refunds 100% of locked escrow
     *         back to the sponsor.
     */
    function cancelBounty(uint256 bountyId)
        external
        nonReentrant
        onlySponsor(bountyId)
        returns (euint64 actualRefunded)
    {
        Bounty storage b = _bounties[bountyId];
        if (b.status != BountyStatus.Open) revert InvalidBountyStatus(b.status, BountyStatus.Open);

        b.status = BountyStatus.Cancelled;
        euint64 locked = b.remainingEscrow;
        FHE.allowTransient(locked, address(token));
        actualRefunded = token.confidentialTransfer(b.sponsor, locked);

        euint64 newRemainingEscrow = FHE.sub(locked, actualRefunded);
        b.remainingEscrow = newRemainingEscrow;

        _allowUint(bountyId, actualRefunded, b.sponsor, address(0));
        _allowUint(bountyId, newRemainingEscrow, b.sponsor, address(0));

        emit BountyCancelled(bountyId, b.sponsor);
    }

    /**
     * @notice Selective Compliance Disclosure: grants a designated auditor persistent Zama ACL
     *         (`FHE.allow`) to decrypt this bounty's encrypted state and all sealed bids without
     *         exposing any values publicly.
     */
    function allowAuditorView(uint256 bountyId, address auditor) external onlySponsor(bountyId) {
        if (auditor == address(0)) revert InvalidAuditor(auditor);
        if (!isAuditor[bountyId][auditor]) {
            if (_bountyAuditors[bountyId].length >= MAX_AUDITORS_PER_BOUNTY) {
                revert MaxAuditorsReached(bountyId);
            }
            isAuditor[bountyId][auditor] = true;
            _bountyAuditors[bountyId].push(auditor);
        }

        Bounty storage b = _bounties[bountyId];
        b.latestAuditor = auditor;

        FHE.allow(b.budget, auditor);
        FHE.allow(b.remainingEscrow, auditor);
        FHE.allow(b.awardAmount, auditor);
        FHE.allow(b.totalPaid, auditor);
        FHE.allow(b.lowestValidBid, auditor);
        FHE.allow(b.hasValidBid, auditor);
        FHE.allow(b.awardAccepted, auditor);
        FHE.allow(b.lowestValidBidder, auditor);

        address[] storage bidders = _bountyBidders[bountyId];
        uint256 len = bidders.length;
        for (uint256 i = 0; i < len; ++i) {
            SealedBid storage sb = _bids[bountyId][bidders[i]];
            FHE.allow(sb.amount, auditor);
            FHE.allow(sb.withinBudget, auditor);
        }

        emit AuditorAuthorized(bountyId, b.sponsor, auditor);
    }

    // --- View Functions ---

    function getBountyMeta(uint256 bountyId)
        external
        view
        bountyExists(bountyId)
        returns (
            address sponsor,
            address winner,
            address latestAuditor,
            bytes32 titleHash,
            uint64 deadline,
            BountyStatus status,
            uint32 bidCount,
            uint32 milestoneCount
        )
    {
        Bounty storage b = _bounties[bountyId];
        return (
            b.sponsor,
            b.winner,
            b.latestAuditor,
            b.titleHash,
            b.deadline,
            b.status,
            b.bidCount,
            b.milestoneCount
        );
    }

    function getBountyEncryptedState(uint256 bountyId)
        external
        view
        bountyExists(bountyId)
        returns (
            euint64 budget,
            euint64 remainingEscrow,
            euint64 awardAmount,
            euint64 totalPaid,
            euint64 lowestValidBid,
            ebool hasValidBid,
            ebool awardAccepted,
            eaddress lowestValidBidder
        )
    {
        Bounty storage b = _bounties[bountyId];
        return (
            b.budget,
            b.remainingEscrow,
            b.awardAmount,
            b.totalPaid,
            b.lowestValidBid,
            b.hasValidBid,
            b.awardAccepted,
            b.lowestValidBidder
        );
    }

    function getSealedBid(uint256 bountyId, address bidder)
        external
        view
        bountyExists(bountyId)
        returns (bool submitted, uint64 submittedAt, euint64 amount, ebool withinBudget, string memory proposalUri)
    {
        SealedBid storage sb = _bids[bountyId][bidder];
        return (sb.submitted, sb.submittedAt, sb.amount, sb.withinBudget, sb.proposalUri);
    }

    function getBountyBidders(uint256 bountyId) external view bountyExists(bountyId) returns (address[] memory) {
        return _bountyBidders[bountyId];
    }

    function getBountyAuditors(uint256 bountyId) external view bountyExists(bountyId) returns (address[] memory) {
        return _bountyAuditors[bountyId];
    }

    // --- Internal Helpers ---

    function _initBountyRegisters(
        uint256 bountyId,
        Bounty storage b,
        euint64 lockedBudget,
        address sponsor
    ) internal {
        euint64 zero = FHE.asEuint64(0);
        euint64 maxBid = FHE.asEuint64(type(uint64).max);
        ebool noValidBid = FHE.asEbool(false);
        ebool notAwarded = FHE.asEbool(false);
        eaddress noBidder = FHE.asEaddress(address(0));

        b.budget = lockedBudget;
        b.remainingEscrow = lockedBudget;
        b.awardAmount = zero;
        b.totalPaid = zero;
        b.lowestValidBid = maxBid;
        b.hasValidBid = noValidBid;
        b.awardAccepted = notAwarded;
        b.lowestValidBidder = noBidder;

        _allowUint(bountyId, lockedBudget, sponsor, address(0));
        _allowUint(bountyId, zero, sponsor, address(0));
        _allowUint(bountyId, maxBid, sponsor, address(0));
        _allowBool(bountyId, noValidBid, sponsor, address(0));
        _allowBool(bountyId, notAwarded, sponsor, address(0));
        _allowAddr(bountyId, noBidder, sponsor);
    }

    function _computeSafeMilestonePayout(
        Bounty storage b,
        externalEuint64 encryptedPayout,
        bytes calldata inputProof
    ) internal returns (euint64) {
        euint64 requestedPayout = FHE.fromExternal(encryptedPayout, inputProof);
        euint64 remainingAward = FHE.sub(b.awardAmount, b.totalPaid);
        ebool canPay = FHE.and(
            FHE.le(requestedPayout, remainingAward),
            FHE.le(requestedPayout, b.remainingEscrow)
        );
        return FHE.select(canPay, requestedPayout, FHE.asEuint64(0));
    }

    function _updateLowestBid(
        uint256 bountyId,
        Bounty storage b,
        euint64 bidAmt,
        address bidder
    ) internal returns (ebool isValid) {
        isValid = FHE.and(FHE.gt(bidAmt, FHE.asEuint64(0)), FHE.le(bidAmt, b.budget));
        ebool improvesBest = FHE.or(FHE.not(b.hasValidBid), FHE.lt(bidAmt, b.lowestValidBid));
        ebool isNewBest = FHE.and(isValid, improvesBest);

        euint64 nextLowestBid = FHE.select(isNewBest, bidAmt, b.lowestValidBid);
        eaddress nextLowestBidder = FHE.select(isNewBest, FHE.asEaddress(bidder), b.lowestValidBidder);
        ebool nextHasValidBid = FHE.or(b.hasValidBid, isValid);

        b.lowestValidBid = nextLowestBid;
        b.lowestValidBidder = nextLowestBidder;
        b.hasValidBid = nextHasValidBid;

        _allowUint(bountyId, nextLowestBid, b.sponsor, address(0));
        _allowAddr(bountyId, nextLowestBidder, b.sponsor);
        _allowBool(bountyId, nextHasValidBid, b.sponsor, address(0));
    }

    function _finalizeAward(
        uint256 bountyId,
        Bounty storage b,
        address winner,
        euint64 approvedAward,
        ebool accepted
    ) internal {
        b.status = BountyStatus.Awarded;
        b.winner = winner;
        b.awardAmount = approvedAward;
        b.awardAccepted = accepted;

        _allowUint(bountyId, approvedAward, b.sponsor, winner);
        _allowBool(bountyId, accepted, b.sponsor, winner);
        // Grant winner ACL on initial `totalPaid` so they can track milestone payments from 0.
        FHE.allow(b.totalPaid, winner);

        emit BountyAwarded(bountyId, b.sponsor, winner);
    }

    function _allowUint(uint256 bountyId, euint64 handle, address partyA, address partyB) internal {
        FHE.allowThis(handle);
        if (partyA != address(0)) FHE.allow(handle, partyA);
        if (partyB != address(0)) FHE.allow(handle, partyB);
        address[] storage auditors = _bountyAuditors[bountyId];
        uint256 len = auditors.length;
        for (uint256 i = 0; i < len; ++i) {
            FHE.allow(handle, auditors[i]);
        }
    }

    function _allowBool(uint256 bountyId, ebool handle, address partyA, address partyB) internal {
        FHE.allowThis(handle);
        if (partyA != address(0)) FHE.allow(handle, partyA);
        if (partyB != address(0)) FHE.allow(handle, partyB);
        address[] storage auditors = _bountyAuditors[bountyId];
        uint256 len = auditors.length;
        for (uint256 i = 0; i < len; ++i) {
            FHE.allow(handle, auditors[i]);
        }
    }

    function _allowAddr(uint256 bountyId, eaddress handle, address partyA) internal {
        FHE.allowThis(handle);
        if (partyA != address(0)) FHE.allow(handle, partyA);
        address[] storage auditors = _bountyAuditors[bountyId];
        uint256 len = auditors.length;
        for (uint256 i = 0; i < len; ++i) {
            FHE.allow(handle, auditors[i]);
        }
    }
}
