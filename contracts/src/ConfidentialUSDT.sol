// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ERC7984} from "@openzeppelin/confidential-contracts/token/ERC7984/ERC7984.sol";
import {ZamaBnbConfig} from "./ZamaBnbConfig.sol";

/**
 * @title  ConfidentialUSDT (cUSDT)
 * @notice OpenZeppelin ERC-7984 confidential stablecoin mock for BNB Smart Chain Testnet
 *         and local Foundry FHEVM verification.
 * @dev    Uses 6 decimals (inherited from ERC7984). Includes capped testnet faucet minting
 *         (`mint` and `mintEncrypted`) so judges and builders can test CipherEscrow end-to-end
 *         at $0 real cost. In production, CipherEscrow accepts any standard IERC7984 token
 *         (including Zama's official BSC Testnet cUSDCMock at 0xbD875FBC6048461f703691793049Da082CeF9e78).
 */
contract ConfidentialUSDT is ERC7984, ZamaBnbConfig {
    /// @notice Maximum faucet mint per call (1,000,000 cUSDT with 6 decimals) to avoid overflow abuse on testnet.
    uint64 public constant MAX_FAUCET_MINT = 1_000_000 * 1e6;

    error FaucetCapExceeded(uint64 requested, uint64 cap);

    event TestnetFaucetMinted(address indexed to, euint64 indexed encryptedAmount);

    constructor() ERC7984("Confidential USDT", "cUSDT", "https://hayasakaaiaiai.github.io/cipher-escrow-bnb/") {}

    /**
     * @notice Testnet faucet: mints a plaintext amount directly into an encrypted ERC-7984 balance.
     * @param to Recipient address receiving confidential cUSDT.
     * @param clearAmount Amount in base units (6 decimals, max 1,000,000 cUSDT per call).
     */
    function mint(address to, uint64 clearAmount) external returns (euint64 minted) {
        if (clearAmount > MAX_FAUCET_MINT) {
            revert FaucetCapExceeded(clearAmount, MAX_FAUCET_MINT);
        }
        euint64 encAmount = FHE.asEuint64(clearAmount);
        minted = _mint(to, encAmount);
        emit TestnetFaucetMinted(to, minted);
    }

    /**
     * @notice Testnet faucet: mints an externally encrypted amount directly into an ERC-7984 balance
     *         so even the minted test amount stays hidden in calldata.
     * @param to Recipient address receiving confidential cUSDT.
     * @param encryptedAmount External FHE ciphertext handle.
     * @param inputProof Zama input proof binding ciphertext to caller and this token contract.
     */
    function mintEncrypted(
        address to,
        externalEuint64 encryptedAmount,
        bytes calldata inputProof
    ) external returns (euint64 minted) {
        euint64 encAmount = FHE.fromExternal(encryptedAmount, inputProof);
        // Branchlessly cap encrypted faucet mints to MAX_FAUCET_MINT to preserve overflow safety.
        euint64 cap = FHE.asEuint64(MAX_FAUCET_MINT);
        euint64 bounded = FHE.select(FHE.le(encAmount, cap), encAmount, cap);
        minted = _mint(to, bounded);
        emit TestnetFaucetMinted(to, minted);
    }
}
