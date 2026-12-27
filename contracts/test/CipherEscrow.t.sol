// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FhevmTest} from "forge-fhevm/FhevmTest.sol";
import {FHE, ebool, euint64, eaddress, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ConfidentialUSDT} from "../src/ConfidentialUSDT.sol";
import {CipherEscrow} from "../src/CipherEscrow.sol";
import {ZamaBnbConfigLib} from "../src/ZamaBnbConfig.sol";
import {CoprocessorConfig} from "@fhevm/solidity/lib/Impl.sol";

contract CipherEscrowTest is FhevmTest {
    uint256 internal constant SPONSOR_PK = 0xA11CE;
    uint256 internal constant AGENT_A_PK = 0xB0B01;
    uint256 internal constant AGENT_B_PK = 0xB0B02;
    uint256 internal constant AGENT_C_PK = 0xB0B03;
    uint256 internal constant AUDITOR_PK = 0xC0FFEE;
    uint256 internal constant OBSERVER_PK = 0xBAD001;

    address internal sponsor;
    address internal agentA;
    address internal agentB;
    address internal agentC;
    address internal auditor;
    address internal observer;

    ConfidentialUSDT internal cusdt;
    CipherEscrow internal escrow;

    uint64 internal constant ONE_CUSDT = 1e6;
    bytes32 internal constant TITLE_HASH = keccak256("ipfs://QmCipherEscrowAuditSpecV1");

    function setUp() public override {
        super.setUp();
        disableHCUDepthLimit();

        sponsor = vm.addr(SPONSOR_PK);
        agentA = vm.addr(AGENT_A_PK);
        agentB = vm.addr(AGENT_B_PK);
        agentC = vm.addr(AGENT_C_PK);
        auditor = vm.addr(AUDITOR_PK);
        observer = vm.addr(OBSERVER_PK);

        cusdt = new ConfidentialUSDT();
        escrow = new CipherEscrow(address(cusdt));

        // Mint 100,000 cUSDT to sponsor via testnet faucet and grant operator permission to escrow
        cusdt.mint(sponsor, 100_000 * ONE_CUSDT);
        vm.prank(sponsor);
        cusdt.setOperator(address(escrow), uint48(block.timestamp + 30 days));
    }

    // --- Internal Test Helpers ---

    function _createBounty(address caller, uint64 budgetAmount, uint64 deadlineOffset) internal returns (uint256) {
        (externalEuint64 encBudget, bytes memory proof) = encryptUint64(budgetAmount, caller, address(escrow));
        vm.prank(caller);
        return escrow.createBounty(TITLE_HASH, uint64(block.timestamp + deadlineOffset), encBudget, proof);
    }

    function _submitBid(uint256 bountyId, address bidder, uint64 bidAmount, string memory uri) internal {
        (externalEuint64 encBid, bytes memory proof) = encryptUint64(bidAmount, bidder, address(escrow));
        vm.prank(bidder);
        escrow.submitSealedBid(bountyId, encBid, proof, uri);
    }

    function _releaseMilestone(uint256 bountyId, uint64 amount) internal returns (euint64) {
        (externalEuint64 encPay, bytes memory proof) = encryptUint64(amount, sponsor, address(escrow));
        vm.prank(sponsor);
        return escrow.releaseMilestone(bountyId, encPay, proof);
    }

    function _userDecryptUint64(euint64 handle, uint256 userPk, address contractAddr) internal returns (uint64) {
        address user = vm.addr(userPk);
        bytes memory sig = signUserDecrypt(userPk, contractAddr);
        return uint64(userDecrypt(euint64.unwrap(handle), user, contractAddr, sig));
    }

    function _userDecryptBool(ebool handle, uint256 userPk, address contractAddr) internal returns (bool) {
        address user = vm.addr(userPk);
        bytes memory sig = signUserDecrypt(userPk, contractAddr);
        return userDecrypt(ebool.unwrap(handle), user, contractAddr, sig) != 0;
    }

    function _userDecryptAddress(eaddress handle, uint256 userPk, address contractAddr) internal returns (address) {
        address user = vm.addr(userPk);
        bytes memory sig = signUserDecrypt(userPk, contractAddr);
        return address(uint160(userDecrypt(eaddress.unwrap(handle), user, contractAddr, sig)));
    }

    // =========================================================================
    // 1. Core End-to-End Sealed-Bid Lifecycle & Lowest-Valid-Bid FHE Selection
    // =========================================================================

    function test_EndToEnd_SealedBidSelection_Milestones_AndRefund() public {
        uint64 budget = 10_000 * ONE_CUSDT;
        uint256 bountyId = _createBounty(sponsor, budget, 7 days);

        // Verify sponsor balance decreased and escrow holds exact encrypted budget
        assertEq(decrypt(cusdt.confidentialBalanceOf(sponsor)), 90_000 * ONE_CUSDT);
        assertEq(decrypt(cusdt.confidentialBalanceOf(address(escrow))), budget);

        // Three competing AI agents submit sealed bids:
        // - Agent A: 12,500 cUSDT (OVER BUDGET -> homomorphically rejected)
        // - Agent B:  8,200 cUSDT (valid)
        // - Agent C:  6,800 cUSDT (valid & lowest!)
        _submitBid(bountyId, agentA, 12_500 * ONE_CUSDT, "ipfs://agent-a-proposal");
        _submitBid(bountyId, agentB, 8_200 * ONE_CUSDT, "ipfs://agent-b-proposal");
        _submitBid(bountyId, agentC, 6_800 * ONE_CUSDT, "ipfs://agent-c-proposal");

        {
            (
                euint64 encBudget,
                euint64 encRemaining,
                ,
                ,
                euint64 encLowestBid,
                ebool encHasValid,
                ,
                eaddress encLowestBidder
            ) = escrow.getBountyEncryptedState(bountyId);

            // Sponsor decrypts winning sealed bid via EIP-712 userDecrypt
            assertEq(_userDecryptUint64(encBudget, SPONSOR_PK, address(escrow)), budget);
            assertEq(_userDecryptUint64(encRemaining, SPONSOR_PK, address(escrow)), budget);
            assertTrue(_userDecryptBool(encHasValid, SPONSOR_PK, address(escrow)));
            assertEq(_userDecryptUint64(encLowestBid, SPONSOR_PK, address(escrow)), 6_800 * ONE_CUSDT);
            assertEq(_userDecryptAddress(encLowestBidder, SPONSOR_PK, address(escrow)), agentC);
        }

        {
            (, , , ebool aValid,) = escrow.getSealedBid(bountyId, agentA);
            (, , , ebool bValid,) = escrow.getSealedBid(bountyId, agentB);
            (, , , ebool cValid,) = escrow.getSealedBid(bountyId, agentC);
            assertFalse(_userDecryptBool(aValid, SPONSOR_PK, address(escrow)));
            assertTrue(_userDecryptBool(bValid, SPONSOR_PK, address(escrow)));
            assertTrue(_userDecryptBool(cValid, SPONSOR_PK, address(escrow)));
        }

        // Sponsor awards directly using Agent C's sealed bid ciphertext
        vm.prank(sponsor);
        escrow.awardSubmittedBid(bountyId, agentC);

        // Sponsor immediately reclaims unused surplus (10,000 - 6,800 = 3,200 cUSDT) while 6,800 stays locked!
        vm.prank(sponsor);
        assertEq(decrypt(escrow.refundUnusedBudget(bountyId)), 3_200 * ONE_CUSDT);
        assertEq(decrypt(cusdt.confidentialBalanceOf(sponsor)), 93_200 * ONE_CUSDT);
        assertEq(decrypt(cusdt.confidentialBalanceOf(address(escrow))), 6_800 * ONE_CUSDT);

        // Calling refundUnusedBudget again cannot rug-pull Agent C's committed 6,800 cUSDT
        vm.prank(sponsor);
        assertEq(decrypt(escrow.refundUnusedBudget(bountyId)), 0);
        assertEq(decrypt(cusdt.confidentialBalanceOf(address(escrow))), 6_800 * ONE_CUSDT);

        // Release Milestone 1 (2,800 cUSDT) and Milestone 2 (4,000 cUSDT)
        assertEq(decrypt(_releaseMilestone(bountyId, 2_800 * ONE_CUSDT)), 2_800 * ONE_CUSDT);
        assertEq(decrypt(_releaseMilestone(bountyId, 4_000 * ONE_CUSDT)), 4_000 * ONE_CUSDT);

        // Agent C decrypts their final confidential cUSDT balance & totalPaid
        assertEq(_userDecryptUint64(cusdt.confidentialBalanceOf(agentC), AGENT_C_PK, address(cusdt)), 6_800 * ONE_CUSDT);
        {
            (, euint64 remAfter, euint64 awardAmt, euint64 totPaid, , , ebool accepted,) =
                escrow.getBountyEncryptedState(bountyId);
            assertTrue(_userDecryptBool(accepted, AGENT_C_PK, address(escrow)));
            assertEq(_userDecryptUint64(awardAmt, AGENT_C_PK, address(escrow)), 6_800 * ONE_CUSDT);
            assertEq(_userDecryptUint64(totPaid, AGENT_C_PK, address(escrow)), 6_800 * ONE_CUSDT);
            assertEq(decrypt(remAfter), 0);
            assertEq(decrypt(cusdt.confidentialBalanceOf(address(escrow))), 0);
        }
    }

    // =========================================================================
    // 2. Branchless Over-Budget Rejection via FHE.select (Zero Revert Leak!)
    // =========================================================================

    function test_OverBudgetAwardAndOverAllocationMilestone_BranchlessZero() public {
        uint256 bountyId = _createBounty(sponsor, 5_000 * ONE_CUSDT, 3 days);
        _submitBid(bountyId, agentA, 4_000 * ONE_CUSDT, "ipfs://agent-a");

        // Sponsor attempts to award 9,000 cUSDT (> 5,000 budget): branchless rejection to 0!
        (externalEuint64 encOverAward, bytes memory proofAward) =
            encryptUint64(9_000 * ONE_CUSDT, sponsor, address(escrow));
        vm.prank(sponsor);
        escrow.awardBounty(bountyId, agentA, encOverAward, proofAward);

        (, , euint64 awardAmt, , , , ebool accepted,) = escrow.getBountyEncryptedState(bountyId);
        assertFalse(decrypt(accepted));
        assertEq(decrypt(awardAmt), 0);

        // Subsequent milestone release for 1,000 cUSDT resolves to 0 (cannot exceed awardAmount = 0)
        (externalEuint64 encPay, bytes memory proofPay) = encryptUint64(1_000 * ONE_CUSDT, sponsor, address(escrow));
        vm.prank(sponsor);
        euint64 paid = escrow.releaseMilestone(bountyId, encPay, proofPay);
        assertEq(decrypt(paid), 0);
        assertEq(decrypt(cusdt.confidentialBalanceOf(agentA)), 0);

        // Sponsor can safely recover the full 5,000 cUSDT unused budget
        vm.prank(sponsor);
        euint64 refunded = escrow.refundUnusedBudget(bountyId);
        assertEq(decrypt(refunded), 5_000 * ONE_CUSDT);
        assertEq(decrypt(cusdt.confidentialBalanceOf(sponsor)), 100_000 * ONE_CUSDT);
    }

    function test_OverAllocationMilestone_DoesNotUnderflowOrLeak() public {
        uint256 bountyId = _createBounty(sponsor, 10_000 * ONE_CUSDT, 3 days);
        _submitBid(bountyId, agentA, 6_000 * ONE_CUSDT, "ipfs://agent-a");

        (externalEuint64 encAward, bytes memory proofAward) =
            encryptUint64(6_000 * ONE_CUSDT, sponsor, address(escrow));
        vm.prank(sponsor);
        escrow.awardBounty(bountyId, agentA, encAward, proofAward);

        // Pay Milestone 1: 4,000 cUSDT (valid)
        (externalEuint64 encM1, bytes memory proofM1) = encryptUint64(4_000 * ONE_CUSDT, sponsor, address(escrow));
        vm.prank(sponsor);
        assertEq(decrypt(escrow.releaseMilestone(bountyId, encM1, proofM1)), 4_000 * ONE_CUSDT);

        // Attempt Milestone 2: 3,000 cUSDT (> 2,000 remaining award) -> branchlessly pays 0!
        (externalEuint64 encM2Bad, bytes memory proofM2Bad) = encryptUint64(3_000 * ONE_CUSDT, sponsor, address(escrow));
        vm.prank(sponsor);
        assertEq(decrypt(escrow.releaseMilestone(bountyId, encM2Bad, proofM2Bad)), 0);
        assertEq(decrypt(cusdt.confidentialBalanceOf(agentA)), 4_000 * ONE_CUSDT);

        // Complete bounty atomically settles final 2,000 cUSDT to agentA and refunds 4,000 cUSDT to sponsor!
        vm.prank(sponsor);
        (euint64 finalPaid, euint64 finalRefunded) = escrow.completeBounty(bountyId);
        assertEq(decrypt(finalPaid), 2_000 * ONE_CUSDT);
        assertEq(decrypt(finalRefunded), 4_000 * ONE_CUSDT);
        assertEq(decrypt(cusdt.confidentialBalanceOf(agentA)), 6_000 * ONE_CUSDT);
        assertEq(decrypt(cusdt.confidentialBalanceOf(sponsor)), 94_000 * ONE_CUSDT);
        assertEq(decrypt(cusdt.confidentialBalanceOf(address(escrow))), 0);
    }

    function test_AllBidsOverBudget_HasValidBidStaysFalse() public {
        uint256 bountyId = _createBounty(sponsor, 2_000 * ONE_CUSDT, 3 days);
        _submitBid(bountyId, agentA, 2_001 * ONE_CUSDT, "ipfs://over-1");
        _submitBid(bountyId, agentB, 9_999 * ONE_CUSDT, "ipfs://over-2");

        (, , , , euint64 lowestBid, ebool hasValid, , eaddress lowestBidder) = escrow.getBountyEncryptedState(bountyId);
        assertFalse(decrypt(hasValid));
        assertEq(decrypt(lowestBid), type(uint64).max);
        assertEq(decrypt(lowestBidder), address(0));

        // Even if sponsor mistakenly calls awardSubmittedBid on over-budget agentA, approved award = 0
        vm.prank(sponsor);
        escrow.awardSubmittedBid(bountyId, agentA);
        (, , euint64 awardAmt, , , , ebool accepted,) = escrow.getBountyEncryptedState(bountyId);
        assertFalse(decrypt(accepted));
        assertEq(decrypt(awardAmt), 0);
    }

    // =========================================================================
    // 3. Solvency Invariant: Underfunded Sponsor Cannot Inflate Escrow
    // =========================================================================

    function test_Solvency_UnderfundedSponsorCannotDrainPooledEscrow() public {
        // Honest sponsor locks 50,000 cUSDT in Bounty #1
        _createBounty(sponsor, 50_000 * ONE_CUSDT, 7 days);

        // Attacker (`observer`) has ONLY 100 cUSDT, sets operator, and tries to create a 20,000 cUSDT bounty
        cusdt.mint(observer, 100 * ONE_CUSDT);
        vm.prank(observer);
        cusdt.setOperator(address(escrow), uint48(block.timestamp + 7 days));

        uint256 fakeBountyId = _createBounty(observer, 20_000 * ONE_CUSDT, 7 days);

        // ERC-7984 tryDecrease fails branchlessly -> actualLocked = 0!
        (euint64 fakeBudget, euint64 fakeRem, , , , , ,) = escrow.getBountyEncryptedState(fakeBountyId);
        assertEq(decrypt(fakeBudget), 0);
        assertEq(decrypt(fakeRem), 0);
        assertEq(decrypt(cusdt.confidentialBalanceOf(address(escrow))), 50_000 * ONE_CUSDT);

        // Cancelling the underfunded bounty refunds 0, leaving Bounty #1's 50,000 cUSDT untouched!
        vm.prank(observer);
        euint64 cancelledRefund = escrow.cancelBounty(fakeBountyId);
        assertEq(decrypt(cancelledRefund), 0);
        assertEq(decrypt(cusdt.confidentialBalanceOf(observer)), 100 * ONE_CUSDT);
        assertEq(decrypt(cusdt.confidentialBalanceOf(address(escrow))), 50_000 * ONE_CUSDT);
    }

    // =========================================================================
    // 4. Cryptographic ACL Privacy & Selective Compliance Auditor Verification
    // =========================================================================

    function test_ACL_StrictConfidentiality_AndSelectiveAuditorDisclosure() public {
        uint256 bountyId = _createBounty(sponsor, 15_000 * ONE_CUSDT, 5 days);
        _submitBid(bountyId, agentA, 11_000 * ONE_CUSDT, "ipfs://bid-a");
        _submitBid(bountyId, agentB, 9_500 * ONE_CUSDT, "ipfs://bid-b");

        {
            (
                euint64 encBudget,
                euint64 encRemaining,
                ,
                ,
                euint64 encLowestBid,
                ebool encHasValid,
                ,
                eaddress encLowestBidder
            ) = escrow.getBountyEncryptedState(bountyId);
            (, , euint64 bidA, ebool bidAValid,) = escrow.getSealedBid(bountyId, agentA);
            (, , euint64 bidB, ,) = escrow.getSealedBid(bountyId, agentB);

            // 1. Public observer has ZERO ACL permissions on any handle
            assertFalse(_acl.persistAllowed(euint64.unwrap(encBudget), observer));
            assertFalse(_acl.persistAllowed(euint64.unwrap(encLowestBid), observer));
            assertFalse(_acl.persistAllowed(euint64.unwrap(bidA), observer));
            assertFalse(_acl.persistAllowed(euint64.unwrap(bidB), observer));

            // 2. Agent A CAN decrypt own bid, CANNOT decrypt Agent B's bid, budget, or own `withinBudget`
            assertEq(_userDecryptUint64(bidA, AGENT_A_PK, address(escrow)), 11_000 * ONE_CUSDT);
            assertFalse(_acl.persistAllowed(euint64.unwrap(bidB), agentA));
            assertFalse(_acl.persistAllowed(euint64.unwrap(encBudget), agentA));
            assertFalse(_acl.persistAllowed(euint64.unwrap(encLowestBid), agentA));
            assertFalse(_acl.persistAllowed(ebool.unwrap(bidAValid), agentA));

            // 3. Auditor has ZERO ACL permissions BEFORE `allowAuditorView`
            assertFalse(_acl.persistAllowed(euint64.unwrap(encBudget), auditor));
            assertFalse(_acl.persistAllowed(euint64.unwrap(bidA), auditor));
            assertFalse(_acl.persistAllowed(euint64.unwrap(bidB), auditor));

            // 4. Sponsor grants selective compliance disclosure to `auditor`
            vm.prank(sponsor);
            escrow.allowAuditorView(bountyId, auditor);
            assertTrue(escrow.isAuditor(bountyId, auditor));

            // Auditor can now EIP-712 `userDecrypt` the entire bounty audit trail!
            assertEq(_userDecryptUint64(encBudget, AUDITOR_PK, address(escrow)), 15_000 * ONE_CUSDT);
            assertEq(_userDecryptUint64(encRemaining, AUDITOR_PK, address(escrow)), 15_000 * ONE_CUSDT);
            assertEq(_userDecryptUint64(encLowestBid, AUDITOR_PK, address(escrow)), 9_500 * ONE_CUSDT);
            assertTrue(_userDecryptBool(encHasValid, AUDITOR_PK, address(escrow)));
            assertEq(_userDecryptAddress(encLowestBidder, AUDITOR_PK, address(escrow)), agentB);
            assertEq(_userDecryptUint64(bidA, AUDITOR_PK, address(escrow)), 11_000 * ONE_CUSDT);
            assertEq(_userDecryptUint64(bidB, AUDITOR_PK, address(escrow)), 9_500 * ONE_CUSDT);
        }

        // Future state updates (award + milestone) also propagate ACL to active auditors automatically!
        vm.prank(sponsor);
        escrow.awardSubmittedBid(bountyId, agentB);
        _releaseMilestone(bountyId, 4_500 * ONE_CUSDT);

        {
            (, euint64 remAfter, euint64 awardAfter, euint64 paidAfter, , , ,) =
                escrow.getBountyEncryptedState(bountyId);
            (, , euint64 bidA, ,) = escrow.getSealedBid(bountyId, agentA);
            assertEq(_userDecryptUint64(awardAfter, AUDITOR_PK, address(escrow)), 9_500 * ONE_CUSDT);
            assertEq(_userDecryptUint64(paidAfter, AUDITOR_PK, address(escrow)), 4_500 * ONE_CUSDT);
            assertEq(_userDecryptUint64(remAfter, AUDITOR_PK, address(escrow)), 10_500 * ONE_CUSDT);

            // Winner (`agentB`) can decrypt award & totalPaid, CANNOT decrypt sponsor's surplus or losing bidA!
            assertEq(_userDecryptUint64(awardAfter, AGENT_B_PK, address(escrow)), 9_500 * ONE_CUSDT);
            assertEq(_userDecryptUint64(paidAfter, AGENT_B_PK, address(escrow)), 4_500 * ONE_CUSDT);
            assertFalse(_acl.persistAllowed(euint64.unwrap(remAfter), agentB));
            assertFalse(_acl.persistAllowed(euint64.unwrap(bidA), agentB));

            // Public observer STILL sees nothing after auditor disclosure!
            assertFalse(_acl.persistAllowed(euint64.unwrap(awardAfter), observer));
            assertFalse(_acl.persistAllowed(euint64.unwrap(paidAfter), observer));
        }
    }

    // =========================================================================
    // 5. Cancellation, Encrypted Faucet & Access Control Reverts
    // =========================================================================

    function test_CancelOpenBounty_FullConfidentialRefund() public {
        uint256 bountyId = _createBounty(sponsor, 25_000 * ONE_CUSDT, 2 days);
        assertEq(decrypt(cusdt.confidentialBalanceOf(sponsor)), 75_000 * ONE_CUSDT);

        vm.prank(sponsor);
        euint64 refunded = escrow.cancelBounty(bountyId);
        assertEq(decrypt(refunded), 25_000 * ONE_CUSDT);
        assertEq(decrypt(cusdt.confidentialBalanceOf(sponsor)), 100_000 * ONE_CUSDT);
        assertEq(decrypt(cusdt.confidentialBalanceOf(address(escrow))), 0);

        (, , , , , CipherEscrow.BountyStatus status, ,) = escrow.getBountyMeta(bountyId);
        assertEq(uint8(status), uint8(CipherEscrow.BountyStatus.Cancelled));

        // Cannot submit bid on cancelled bounty
        (externalEuint64 encBid, bytes memory proof) = encryptUint64(1_000 * ONE_CUSDT, agentA, address(escrow));
        vm.prank(agentA);
        vm.expectRevert(
            abi.encodeWithSelector(
                CipherEscrow.InvalidBountyStatus.selector,
                CipherEscrow.BountyStatus.Cancelled,
                CipherEscrow.BountyStatus.Open
            )
        );
        escrow.submitSealedBid(bountyId, encBid, proof, "ipfs://late");
    }

    function test_EncryptedMintFaucet_AndCapEnforcement() public {
        (externalEuint64 encMint, bytes memory proof) = encryptUint64(7_500 * ONE_CUSDT, agentA, address(cusdt));
        vm.prank(agentA);
        euint64 minted = cusdt.mintEncrypted(agentA, encMint, proof);
        assertEq(decrypt(minted), 7_500 * ONE_CUSDT);
        assertEq(_userDecryptUint64(cusdt.confidentialBalanceOf(agentA), AGENT_A_PK, address(cusdt)), 7_500 * ONE_CUSDT);

        // Plaintext faucet rejects amount above cap
        uint64 overCap = cusdt.MAX_FAUCET_MINT() + 1;
        vm.expectRevert(abi.encodeWithSelector(ConfidentialUSDT.FaucetCapExceeded.selector, overCap, cusdt.MAX_FAUCET_MINT()));
        cusdt.mint(agentA, overCap);
    }

    function test_AccessControlAndValidationReverts() public {
        // Invalid title hash & past deadline
        (externalEuint64 encB, bytes memory pB) = encryptUint64(1_000 * ONE_CUSDT, sponsor, address(escrow));
        vm.prank(sponsor);
        vm.expectRevert(CipherEscrow.InvalidTitleHash.selector);
        escrow.createBounty(bytes32(0), uint64(block.timestamp + 1 days), encB, pB);

        vm.prank(sponsor);
        vm.expectRevert(abi.encodeWithSelector(CipherEscrow.InvalidDeadline.selector, uint64(block.timestamp), block.timestamp));
        escrow.createBounty(TITLE_HASH, uint64(block.timestamp), encB, pB);

        uint256 bountyId = _createBounty(sponsor, 10_000 * ONE_CUSDT, 1 days);

        // Sponsor cannot bid on own bounty
        (externalEuint64 encSelf, bytes memory pSelf) = encryptUint64(5_000 * ONE_CUSDT, sponsor, address(escrow));
        vm.prank(sponsor);
        vm.expectRevert(CipherEscrow.SponsorCannotBid.selector);
        escrow.submitSealedBid(bountyId, encSelf, pSelf, "ipfs://self");

        // Duplicate bid rejected
        _submitBid(bountyId, agentA, 5_000 * ONE_CUSDT, "ipfs://a1");
        (externalEuint64 encDup, bytes memory pDup) = encryptUint64(4_000 * ONE_CUSDT, agentA, address(escrow));
        vm.prank(agentA);
        vm.expectRevert(abi.encodeWithSelector(CipherEscrow.DuplicateBid.selector, bountyId, agentA));
        escrow.submitSealedBid(bountyId, encDup, pDup, "ipfs://a2");

        // Non-sponsor cannot award, cancel, or add auditor
        (externalEuint64 encAw, bytes memory pAw) = encryptUint64(5_000 * ONE_CUSDT, observer, address(escrow));
        vm.prank(observer);
        vm.expectRevert(abi.encodeWithSelector(CipherEscrow.UnauthorizedSponsor.selector, observer, sponsor));
        escrow.awardBounty(bountyId, agentA, encAw, pAw);

        vm.prank(observer);
        vm.expectRevert(abi.encodeWithSelector(CipherEscrow.UnauthorizedSponsor.selector, observer, sponsor));
        escrow.cancelBounty(bountyId);

        vm.prank(observer);
        vm.expectRevert(abi.encodeWithSelector(CipherEscrow.UnauthorizedSponsor.selector, observer, sponsor));
        escrow.allowAuditorView(bountyId, auditor);

        // Bidding after deadline reverts
        vm.warp(block.timestamp + 1 days + 1);
        (externalEuint64 encLate, bytes memory pLate) = encryptUint64(4_500 * ONE_CUSDT, agentB, address(escrow));
        vm.prank(agentB);
        vm.expectRevert();
        escrow.submitSealedBid(bountyId, encLate, pLate, "ipfs://late");

        // Awarding a non-bidder reverts
        vm.prank(sponsor);
        vm.expectRevert(abi.encodeWithSelector(CipherEscrow.BidderNotFound.selector, bountyId, agentC));
        escrow.awardSubmittedBid(bountyId, agentC);

        // Award then verify cancel reverts & non-sponsor milestone release reverts
        vm.prank(sponsor);
        escrow.awardSubmittedBid(bountyId, agentA);

        vm.prank(sponsor);
        vm.expectRevert(
            abi.encodeWithSelector(
                CipherEscrow.InvalidBountyStatus.selector,
                CipherEscrow.BountyStatus.Awarded,
                CipherEscrow.BountyStatus.Open
            )
        );
        escrow.cancelBounty(bountyId);

        (externalEuint64 encM, bytes memory pM) = encryptUint64(1_000 * ONE_CUSDT, agentA, address(escrow));
        vm.prank(agentA);
        vm.expectRevert(abi.encodeWithSelector(CipherEscrow.UnauthorizedSponsor.selector, agentA, sponsor));
        escrow.releaseMilestone(bountyId, encM, pM);
    }

    // =========================================================================
    // 6. Fuzz Tests: Conservation of Encrypted Value & Lowest-Valid-Bid Invariant
    // =========================================================================

    function testFuzz_LowestValidBidSelection(uint64 budgetRaw, uint64 bid1Raw, uint64 bid2Raw, uint64 bid3Raw) public {
        uint64 budget = uint64(bound(budgetRaw, 1, 50_000 * ONE_CUSDT));
        uint64 bid1 = uint64(bound(bid1Raw, 0, 80_000 * ONE_CUSDT));
        uint64 bid2 = uint64(bound(bid2Raw, 0, 80_000 * ONE_CUSDT));
        uint64 bid3 = uint64(bound(bid3Raw, 0, 80_000 * ONE_CUSDT));

        uint256 bountyId = _createBounty(sponsor, budget, 7 days);
        _submitBid(bountyId, agentA, bid1, "ipfs://1");
        _submitBid(bountyId, agentB, bid2, "ipfs://2");
        _submitBid(bountyId, agentC, bid3, "ipfs://3");

        uint64 expectedBest = type(uint64).max;
        address expectedBidder = address(0);
        bool expectedHasValid = false;

        if (bid1 > 0 && bid1 <= budget) {
            expectedBest = bid1;
            expectedBidder = agentA;
            expectedHasValid = true;
        }
        if (bid2 > 0 && bid2 <= budget && (!expectedHasValid || bid2 < expectedBest)) {
            expectedBest = bid2;
            expectedBidder = agentB;
            expectedHasValid = true;
        }
        if (bid3 > 0 && bid3 <= budget && (!expectedHasValid || bid3 < expectedBest)) {
            expectedBest = bid3;
            expectedBidder = agentC;
            expectedHasValid = true;
        }

        (, , , , euint64 lowestBid, ebool hasValid, , eaddress lowestBidder) = escrow.getBountyEncryptedState(bountyId);
        assertEq(decrypt(hasValid), expectedHasValid);
        assertEq(decrypt(lowestBid), expectedBest);
        assertEq(decrypt(lowestBidder), expectedBidder);
    }

    function testFuzz_MilestoneAndRefund_ConservesExactSupply(
        uint64 budgetRaw,
        uint64 awardRaw,
        uint64 m1Raw,
        uint64 m2Raw
    ) public {
        uint64 budget = uint64(bound(budgetRaw, 1, 50_000 * ONE_CUSDT));
        uint64 award = uint64(bound(awardRaw, 1, 70_000 * ONE_CUSDT));
        uint64 m1 = uint64(bound(m1Raw, 0, 70_000 * ONE_CUSDT));
        uint64 m2 = uint64(bound(m2Raw, 0, 70_000 * ONE_CUSDT));

        uint64 sponsorStart = decrypt(cusdt.confidentialBalanceOf(sponsor));
        uint256 bountyId = _createBounty(sponsor, budget, 7 days);
        _submitBid(bountyId, agentA, award, "ipfs://fuzz-bid");

        (externalEuint64 encAward, bytes memory pAward) = encryptUint64(award, sponsor, address(escrow));
        vm.prank(sponsor);
        escrow.awardBounty(bountyId, agentA, encAward, pAward);

        (externalEuint64 encM1, bytes memory pM1) = encryptUint64(m1, sponsor, address(escrow));
        vm.prank(sponsor);
        escrow.releaseMilestone(bountyId, encM1, pM1);

        (externalEuint64 encM2, bytes memory pM2) = encryptUint64(m2, sponsor, address(escrow));
        vm.prank(sponsor);
        escrow.releaseMilestone(bountyId, encM2, pM2);

        vm.prank(sponsor);
        escrow.completeBounty(bountyId);

        // Exact conservation invariant: sponsorEnd + winnerEnd == sponsorStart, escrow == 0!
        uint64 sponsorEnd = decrypt(cusdt.confidentialBalanceOf(sponsor));
        uint64 winnerEnd = decrypt(cusdt.confidentialBalanceOf(agentA));
        uint64 escrowEnd = decrypt(cusdt.confidentialBalanceOf(address(escrow)));

        assertEq(escrowEnd, 0);
        assertEq(uint256(sponsorEnd) + uint256(winnerEnd), uint256(sponsorStart));

        uint64 expectedAward = award <= budget ? award : 0;
        assertEq(winnerEnd, expectedAward);
        assertEq(sponsorEnd, sponsorStart - expectedAward);
    }

    // =========================================================================
    // 7. BNB Smart Chain Testnet (Chain ID 97) Configuration Verification
    // =========================================================================

    function test_BscTestnetConfig_MatchesOfficialZamaAddresses() public {
        vm.chainId(97);
        CoprocessorConfig memory cfg = ZamaBnbConfigLib.getCoprocessorConfig();
        assertEq(cfg.ACLAddress, 0x9Adac873Ae2f737AF011f0778305Cff0B220ac36);
        assertEq(cfg.CoprocessorAddress, 0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08);
        assertEq(cfg.KMSVerifierAddress, 0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB);
        assertEq(ZamaBnbConfigLib.getConfidentialProtocolId(), 10001);

        // Unsupported chain reverts cleanly
        vm.chainId(999999);
        vm.expectRevert(abi.encodeWithSelector(ZamaBnbConfigLib.ZamaProtocolUnsupported.selector, 999999));
        this._probeUnsupportedConfig();
    }

    function _probeUnsupportedConfig() external view {
        ZamaBnbConfigLib.getCoprocessorConfig();
    }
}
