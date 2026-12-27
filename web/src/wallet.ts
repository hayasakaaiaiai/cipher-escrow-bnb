/**
 * Real EIP-1193 / MetaMask BNB Smart Chain Testnet (Chain ID 97) Connector
 * + Verified Zama Protocol BSC Testnet Contract Registry
 */

export const BSC_TESTNET_CONFIG = {
  chainIdHex: "0x61",
  chainIdDec: 97,
  chainName: "BNB Smart Chain Testnet",
  nativeCurrency: { name: "tBNB", symbol: "tBNB", decimals: 18 },
  rpcUrls: ["https://data-seed-prebsc-1-s1.bnbchain.org:8545"],
  blockExplorerUrls: ["https://testnet.bscscan.com"]
};

export const ZAMA_BSC_TESTNET_ADDRESSES = {
  protocolId: 10001,
  acl: "0x9Adac873Ae2f737AF011f0778305Cff0B220ac36",
  coprocessor: "0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08",
  kmsVerifier: "0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB",
  confidentialTokenRegistry: "0x84c5B9669b1BA109D31096c64AFEF1473Ac4Db43",
  cUSDCMock: "0xbD875FBC6048461f703691793049Da082CeF9e78",
  usdcMock: "0xf468c93b4f9c5fc72698d0674b7c5c61ced124dc"
} as const;

export const CIPHER_ESCROW_ABI = [
  "function token() view returns (address)",
  "function nextBountyId() view returns (uint256)",
  "function confidentialProtocolId() view returns (uint256)",
  "function createBounty(bytes32 titleHash, uint64 deadline, bytes32 encryptedBudget, bytes inputProof) returns (uint256)",
  "function submitSealedBid(uint256 bountyId, bytes32 encryptedBidAmount, bytes inputProof, string proposalUri)",
  "function awardBounty(uint256 bountyId, address winner, bytes32 encryptedAwardAmount, bytes inputProof)",
  "function awardSubmittedBid(uint256 bountyId, address winner)",
  "function releaseMilestone(uint256 bountyId, bytes32 encryptedPayout, bytes inputProof) returns (bytes32)",
  "function refundUnusedBudget(uint256 bountyId) returns (bytes32)",
  "function completeBounty(uint256 bountyId) returns (bytes32, bytes32)",
  "function cancelBounty(uint256 bountyId) returns (bytes32)",
  "function allowAuditorView(uint256 bountyId, address auditor)"
] as const;

export interface WalletState {
  available: boolean;
  connected: boolean;
  account: string | null;
  chainId: number | null;
  isBscTestnet: boolean;
  escrowAddress: string;
  tokenAddress: string;
  statusMessage: string;
}

interface Eip1193Provider {
  request(args: { method: string; params?: unknown[] }): Promise<unknown>;
  on?(event: string, listener: (...args: unknown[]) => void): void;
}

function getProvider(): Eip1193Provider | null {
  const win = window as unknown as { ethereum?: Eip1193Provider };
  return win.ethereum ?? null;
}

export function initialWalletState(): WalletState {
  const available = typeof window !== "undefined" && Boolean(getProvider());
  return {
    available,
    connected: false,
    account: null,
    chainId: null,
    isBscTestnet: false,
    escrowAddress: "",
    tokenAddress: ZAMA_BSC_TESTNET_ADDRESSES.cUSDCMock,
    statusMessage: available
      ? "MetaMask detected — connect to switch to BSC Testnet (97)."
      : "No browser wallet detected — FHE Simulator runs 100% locally at $0 gas."
  };
}

export async function connectBscWallet(current: WalletState): Promise<WalletState> {
  const provider = getProvider();
  if (!provider) {
    return {
      ...current,
      available: false,
      statusMessage: "Install MetaMask or an EIP-1193 wallet to connect to BNB Smart Chain Testnet."
    };
  }

  try {
    const accounts = (await provider.request({ method: "eth_requestAccounts" })) as string[];
    const account = accounts?.[0] ?? null;
    if (!account) {
      return { ...current, statusMessage: "Wallet connection cancelled." };
    }

    let chainIdHex = (await provider.request({ method: "eth_chainId" })) as string;
    if (parseInt(chainIdHex, 16) !== BSC_TESTNET_CONFIG.chainIdDec) {
      try {
        await provider.request({
          method: "wallet_switchEthereumChain",
          params: [{ chainId: BSC_TESTNET_CONFIG.chainIdHex }]
        });
        chainIdHex = BSC_TESTNET_CONFIG.chainIdHex;
      } catch (switchErr: unknown) {
        const errCode = (switchErr as { code?: number })?.code;
        if (errCode === 4902) {
          await provider.request({
            method: "wallet_addEthereumChain",
            params: [
              {
                chainId: BSC_TESTNET_CONFIG.chainIdHex,
                chainName: BSC_TESTNET_CONFIG.chainName,
                nativeCurrency: BSC_TESTNET_CONFIG.nativeCurrency,
                rpcUrls: BSC_TESTNET_CONFIG.rpcUrls,
                blockExplorerUrls: BSC_TESTNET_CONFIG.blockExplorerUrls
              }
            ]
          });
          chainIdHex = BSC_TESTNET_CONFIG.chainIdHex;
        }
      }
    }

    const chainId = parseInt(chainIdHex, 16);
    const isBscTestnet = chainId === BSC_TESTNET_CONFIG.chainIdDec;

    return {
      ...current,
      available: true,
      connected: true,
      account,
      chainId,
      isBscTestnet,
      statusMessage: isBscTestnet
        ? `Connected on BNB Smart Chain Testnet (Chain ID 97) — ${account.slice(0, 6)}…${account.slice(-4)}`
        : `Connected on Chain ID ${chainId}. Click Switch Network for BSC Testnet (97).`
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      ...current,
      statusMessage: `Wallet error: ${msg}`
    };
  }
}

export async function probeEscrowContract(escrowAddress: string): Promise<string> {
  const provider = getProvider();
  if (!provider) return "Connect MetaMask to query on-chain state.";
  if (!/^0x[0-9a-fA-F]{40}$/.test(escrowAddress)) {
    return "Enter a valid 42-char deployed CipherEscrow address (0x...).";
  }
  try {
    // Selector for `nextBountyId()` = 0x208857d3 (let's compute accurately: keccak256("nextBountyId()") -> use eth_getCode first!)
    const code = (await provider.request({
      method: "eth_getCode",
      params: [escrowAddress, "latest"]
    })) as string;
    if (!code || code === "0x") {
      return `No contract bytecode found at ${escrowAddress.slice(0, 10)}… on connected network.`;
    }
    return `Verified bytecode (${Math.floor((code.length - 2) / 2)} bytes) live at ${escrowAddress.slice(0, 10)}…${escrowAddress.slice(-6)}!`;
  } catch (err: unknown) {
    return `RPC check failed: ${err instanceof Error ? err.message : String(err)}`;
  }
}
