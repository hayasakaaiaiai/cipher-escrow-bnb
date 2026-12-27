// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.27;

import {FHE} from "@fhevm/solidity/lib/FHE.sol";
import {CoprocessorConfig} from "@fhevm/solidity/lib/Impl.sol";

/**
 * @title  ZamaBnbConfigLib
 * @notice Official Zama Protocol FHEVM coprocessor configuration library supporting
 *         BNB Smart Chain Testnet (chainId 97), local Foundry/Anvil FHEVM (chainId 31337),
 *         Ethereum Mainnet (1), Ethereum Sepolia (11155111), Polygon (137), and Polygon Amoy (80002).
 * @dev    Addresses verified against Zama Protocol docs (`chains-and-rpc#testnet-bnb_smart_chain_testnet`)
 *         and Zama's production multi-chain config.
 */
library ZamaBnbConfigLib {
    error ZamaProtocolUnsupported(uint256 chainId);

    uint256 internal constant ETHEREUM_MAINNET = 1;
    uint256 internal constant BSC_TESTNET = 97;
    uint256 internal constant POLYGON_MAINNET = 137;
    uint256 internal constant POLYGON_AMOY = 80002;
    uint256 internal constant SEPOLIA = 11155111;
    uint256 internal constant LOCAL_ANVIL = 31337;

    function getCoprocessorConfig() internal view returns (CoprocessorConfig memory) {
        uint256 id = block.chainid;
        if (id == BSC_TESTNET) {
            return _getBnbTestnetConfig();
        } else if (id == LOCAL_ANVIL) {
            return _getLocalConfig();
        } else if (id == SEPOLIA) {
            return _getSepoliaConfig();
        } else if (id == ETHEREUM_MAINNET) {
            return _getEthereumConfig();
        } else if (id == POLYGON_MAINNET) {
            return _getPolygonMainnetConfig();
        } else if (id == POLYGON_AMOY) {
            return _getPolygonAmoyConfig();
        }
        revert ZamaProtocolUnsupported(id);
    }

    function getConfidentialProtocolId() internal view returns (uint256) {
        uint256 id = block.chainid;
        if (id == ETHEREUM_MAINNET || id == POLYGON_MAINNET) {
            return 1;
        } else if (id == BSC_TESTNET || id == SEPOLIA || id == POLYGON_AMOY) {
            return 10001;
        } else if (id == LOCAL_ANVIL) {
            return type(uint256).max;
        }
        return 0;
    }

    /// @dev BNB Smart Chain Testnet (chainId = 97) — Zama Protocol official deployment
    function _getBnbTestnetConfig() private pure returns (CoprocessorConfig memory) {
        return CoprocessorConfig({
            ACLAddress: 0x9Adac873Ae2f737AF011f0778305Cff0B220ac36,
            CoprocessorAddress: 0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08,
            KMSVerifierAddress: 0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB
        });
    }

    /// @dev Local Foundry / forge-fhevm / Anvil host contracts (chainId = 31337)
    function _getLocalConfig() private pure returns (CoprocessorConfig memory) {
        return CoprocessorConfig({
            ACLAddress: 0x50157CFfD6bBFA2DECe204a89ec419c23ef5755D,
            CoprocessorAddress: 0xe3a9105a3a932253A70F126eb1E3b589C643dD24,
            KMSVerifierAddress: 0x901F8942346f7AB3a01F6D7613119Bca447Bb030
        });
    }

    function _getSepoliaConfig() private pure returns (CoprocessorConfig memory) {
        return CoprocessorConfig({
            ACLAddress: 0xf0Ffdc93b7E186bC2f8CB3dAA75D86d1930A433D,
            CoprocessorAddress: 0x92C920834Ec8941d2C77D188936E1f7A6f49c127,
            KMSVerifierAddress: 0xbE0E383937d564D7FF0BC3b46c51f0bF8d5C311A
        });
    }

    function _getEthereumConfig() private pure returns (CoprocessorConfig memory) {
        return CoprocessorConfig({
            ACLAddress: 0xcA2E8f1F656CD25C01F05d0b243Ab1ecd4a8ffb6,
            CoprocessorAddress: 0xD82385dADa1ae3E969447f20A3164F6213100e75,
            KMSVerifierAddress: 0x77627828a55156b04Ac0DC0eb30467f1a552BB03
        });
    }

    function _getPolygonMainnetConfig() private pure returns (CoprocessorConfig memory) {
        return CoprocessorConfig({
            ACLAddress: 0x6737F17e31cf26a1b62fb0362acC5a16CB156F49,
            CoprocessorAddress: 0xAB0075E77fe06083f52bdf10e2ccDB3712483057,
            KMSVerifierAddress: 0x14e609595474874Dd6b6128376E336EfADfdBE37
        });
    }

    function _getPolygonAmoyConfig() private pure returns (CoprocessorConfig memory) {
        return CoprocessorConfig({
            ACLAddress: 0xD99Cb9Fc3c42c87f2A4A12e8Fd60318d6bDdf985,
            CoprocessorAddress: 0x89420269f61e4db00545cd99da0aEcA7fF0912f9,
            KMSVerifierAddress: 0xCD1D89E311bce4C8DEa9a0857a0c9A4E153D4041
        });
    }
}

/**
 * @title  ZamaBnbConfig
 * @notice Inherited by CipherEscrow and ConfidentialUSDT to auto-bind the Zama FHEVM coprocessor
 *         from `block.chainid` (BNB Smart Chain Testnet 97 and local Foundry FHEVM 31337).
 */
abstract contract ZamaBnbConfig {
    constructor() {
        FHE.setCoprocessor(ZamaBnbConfigLib.getCoprocessorConfig());
    }

    function confidentialProtocolId() public view returns (uint256) {
        return ZamaBnbConfigLib.getConfidentialProtocolId();
    }
}
