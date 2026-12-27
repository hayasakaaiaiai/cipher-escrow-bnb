// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {Script, console2} from "forge-std/Script.sol";
import {ConfidentialUSDT} from "../src/ConfidentialUSDT.sol";
import {CipherEscrow} from "../src/CipherEscrow.sol";

/**
 * @title  DeployCipherEscrow
 * @notice Foundry broadcast deployment script for BNB Smart Chain Testnet (chainId = 97)
 *         and local Anvil FHEVM (chainId = 31337).
 *
 * @dev    Usage (deploy fresh cUSDT + CipherEscrow on BSC Testnet):
 *           forge script script/Deploy.s.sol:DeployCipherEscrow \
 *             --rpc-url bsc_testnet --broadcast --verify
 *
 *         Usage (attach directly to Zama's official BSC Testnet cUSDCMock):
 *           CONFIDENTIAL_TOKEN=0xbD875FBC6048461f703691793049Da082CeF9e78 \
 *           forge script script/Deploy.s.sol:DeployCipherEscrow \
 *             --rpc-url bsc_testnet --broadcast
 */
contract DeployCipherEscrow is Script {
    /// @notice Official Zama Protocol BSC Testnet cUSDCMock (ERC-7984) reference address.
    address public constant ZAMA_BSC_TESTNET_CUSDC = 0xbD875FBC6048461f703691793049Da082CeF9e78;

    function run() external returns (address tokenAddress, CipherEscrow escrow) {
        uint256 deployerPrivateKey = vm.envUint("DEPLOYER_PRIVATE_KEY");
        address configuredToken = vm.envOr("CONFIDENTIAL_TOKEN", address(0));
        uint64 initialFaucetMint = uint64(vm.envOr("INITIAL_FAUCET_MINT", uint256(50_000 * 1e6)));

        address deployer = vm.addr(deployerPrivateKey);
        console2.log("=== CipherEscrow Deployment ===");
        console2.log("Chain ID:  ", block.chainid);
        console2.log("Deployer:  ", deployer);

        vm.startBroadcast(deployerPrivateKey);

        if (configuredToken == address(0)) {
            ConfidentialUSDT cusdt = new ConfidentialUSDT();
            tokenAddress = address(cusdt);
            console2.log("Deployed ConfidentialUSDT (cUSDT):", tokenAddress);

            if (initialFaucetMint > 0) {
                cusdt.mint(deployer, initialFaucetMint);
                console2.log("Minted initial testnet cUSDT (base units):", initialFaucetMint);
            }
        } else {
            tokenAddress = configuredToken;
            console2.log("Using existing ERC-7984 token:", tokenAddress);
        }

        escrow = new CipherEscrow(tokenAddress);
        console2.log("Deployed CipherEscrow:", address(escrow));
        console2.log("Zama Confidential Protocol ID:", escrow.confidentialProtocolId());

        vm.stopBroadcast();
    }
}
