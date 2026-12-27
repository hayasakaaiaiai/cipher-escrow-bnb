(function(){const t=document.createElement("link").relList;if(t&&t.supports&&t.supports("modulepreload"))return;for(const i of document.querySelectorAll('link[rel="modulepreload"]'))d(i);new MutationObserver(i=>{for(const r of i)if(r.type==="childList")for(const l of r.addedNodes)l.tagName==="LINK"&&l.rel==="modulepreload"&&d(l)}).observe(document,{childList:!0,subtree:!0});function n(i){const r={};return i.integrity&&(r.integrity=i.integrity),i.referrerPolicy&&(r.referrerPolicy=i.referrerPolicy),i.crossOrigin==="use-credentials"?r.credentials="include":i.crossOrigin==="anonymous"?r.credentials="omit":r.credentials="same-origin",r}function d(i){if(i.ep)return;i.ep=!0;const r=n(i);fetch(i.href,r)}})();const h={public:{name:"Public Observer",short:"Public",address:"0x0000...0000 (Unprivileged)",badge:"Zero ACL"},sponsor:{name:"Protocol Sponsor",short:"Sponsor",address:"0x71C9...4B82",badge:"Bounty Creator"},agentA:{name:"Agent Alpha (AuditBot)",short:"Agent A",address:"0xA104...9E11",badge:"Sealed Bidder"},agentB:{name:"Agent Beta (FormalVerify)",short:"Agent B",address:"0xB208...3C44",badge:"Sealed Bidder"},agentC:{name:"Agent Gamma (ZamaGuard)",short:"Agent C",address:"0xC312...7F90",badge:"Sealed Bidder"},auditor:{name:"Compliance Auditor",short:"Auditor",address:"0xD900...A1D7",badge:"Selective ACL"}},pe=5e4,le=Number.MAX_SAFE_INTEGER;function Z(e){let t=2166136261,n=2654435769;for(let a=0;a<e.length;a++){const u=e.charCodeAt(a);t^=u,t=Math.imul(t,16777619),n^=u+(a<<3),n=Math.imul(n,2246822507)}const d=(t>>>0).toString(16).padStart(8,"0"),i=(n>>>0).toString(16).padStart(8,"0"),r=((t^n>>>5)>>>0).toString(16).padStart(8,"0"),l=((Math.imul(t,668265261)^n)>>>0).toString(16).padStart(8,"0");return`${d}${i}${r}${l}`}function c(e,t,n,d){e.nonce+=1;const i=t==="euint64"?"05":t==="ebool"?"00":"07",r=Z(`cipher-escrow:${e.nonce}:${t}:${String(n)}:a`),l=Z(`cipher-escrow:${e.nonce}:${t}:${String(n)}:b`),a=`0x${r}${l.slice(0,28)}00${i}`,u=new Set(d);return{handle:a,fheType:t,plaintext:n,acl:u}}function A(e){return e.length<=18?e:`${e.slice(0,10)}…${e.slice(-6)}`}function me(e){return`${e.toLocaleString("en-US",{minimumFractionDigits:0,maximumFractionDigits:2})} cUSDT`}function be(e,t){return e?e.acl.has(t):!1}function G(e,t,n="currency"){if(!e)return{authorized:!1,display:"—",rawHandle:"0x00000000…000000"};if(!be(e,t))return{authorized:!1,display:"ENCRYPTED [ACL DENIED]",rawHandle:A(e.handle)};if(n==="currency"){const r=e.plaintext;return r===le?{authorized:!0,display:"None (type(uint64).max)",rawHandle:A(e.handle)}:{authorized:!0,display:me(r),rawHandle:A(e.handle)}}if(n==="bool")return{authorized:!0,display:e.plaintext?"true (Valid)":"false (Rejected / None)",rawHandle:A(e.handle)};const i=String(e.plaintext);return{authorized:!0,display:i==="0x0000...0000"?"None (address(0))":i,rawHandle:A(e.handle)}}function ce(){return new Date().toISOString().slice(11,19)+" UTC"}function S(e,t,n,d,i,r){e.logs.unshift({id:e.logs.length+1,timestamp:ce(),action:t,caller:n,opcodes:d,handlesCreated:i.map(A),privacyNote:r})}function f(e,t){return e.auditorAuthorized?[...t,"auditor"]:t}function D(){const e={bountyId:0,title:"BNB DeFi Vault FHE Security Audit",titleHash:"0x8e4c2b91f0a5d172c6438e12a98b0f7e51d2a49918b3c0a76f43d92014c8a6b1",deadlineLabel:"7 days from creation",status:"Idle",winner:null,auditorAuthorized:!1,milestoneCount:0,budget:null,remainingEscrow:null,awardAmount:null,totalPaid:null,lowestValidBid:null,hasValidBid:null,awardAccepted:null,lowestValidBidder:null,balances:{},bids:[],logs:[],nonce:100};return e.balances={sponsor:c(e,"euint64",pe,["sponsor"]),escrow:c(e,"euint64",0,[]),agentA:c(e,"euint64",0,["agentA"]),agentB:c(e,"euint64",0,["agentB"]),agentC:c(e,"euint64",0,["agentC"])},e}function W(e,t,n){const d=Math.max(0,Math.floor(n)),i=e.balances.sponsor.plaintext,r=d<=i?d:0;e.bountyId=1,e.title=t.trim()||"BNB DeFi Vault FHE Security Audit",e.titleHash=`0x${Z(e.title)}${Z(e.title+":cid")}`,e.status="Open",e.winner=null,e.milestoneCount=0,e.bids=[],e.auditorAuthorized=!1,e.balances.sponsor=c(e,"euint64",i-r,["sponsor"]),e.balances.escrow=c(e,"euint64",r,[]);const l=c(e,"euint64",r,f(e,["sponsor"])),a=c(e,"euint64",0,f(e,["sponsor"])),u=c(e,"euint64",le,f(e,["sponsor"])),y=c(e,"ebool",!1,f(e,["sponsor"])),E=c(e,"ebool",!1,f(e,["sponsor"])),k=c(e,"eaddress","0x0000...0000",f(e,["sponsor"]));return e.budget=l,e.remainingEscrow=l,e.awardAmount=a,e.totalPaid=a,e.lowestValidBid=u,e.hasValidBid=y,e.awardAccepted=E,e.lowestValidBidder=k,S(e,"createBounty(titleHash, deadline, encBudget, inputProof)","sponsor",["FHE.fromExternal(encryptedBudget, inputProof)","FHE.allowTransient(requestedBudget, address(cUSDT))","locked = cUSDT.confidentialTransferFrom(sponsor, escrow, requestedBudget)","FHE.allowThis(locked); FHE.allow(locked, sponsor)"],[l.handle,e.balances.sponsor.handle],r>0?"Encrypted cUSDT locked in escrow. Zero plaintext budget emitted in calldata, state, or BountyCreated event.":"Underfunded sponsor handled branchlessly via ERC-7984 FHESafeMath.tryDecrease → locked encrypted 0 (solvency preserved)."),e}function z(e,t,n,d){if(e.status!=="Open"||!e.budget||!e.lowestValidBid||!e.hasValidBid||!e.lowestValidBidder)throw new Error("Bounty must be Open to submit sealed bids.");if(e.bids.some(O=>O.bidder===t))throw new Error(`${h[t].short} already submitted a sealed bid.`);const i=Math.max(0,Math.floor(n)),r=e.budget.plaintext,l=i>0&&i<=r,a=e.hasValidBid.plaintext,u=e.lowestValidBid.plaintext,y=l&&(!a||i<u),E=y?i:u,k=y?`${h[t].short} (${h[t].address})`:e.lowestValidBidder.plaintext,N=a||l,L=c(e,"euint64",i,f(e,["sponsor",t])),T=c(e,"ebool",l,f(e,["sponsor"]));return e.lowestValidBid=c(e,"euint64",E,f(e,["sponsor"])),e.lowestValidBidder=c(e,"eaddress",k,f(e,["sponsor"])),e.hasValidBid=c(e,"ebool",N,f(e,["sponsor"])),e.bids.push({bidder:t,label:h[t].name,address:h[t].address,proposalUri:d.trim()||`ipfs://QmProposal_${t}`,submittedAt:ce(),amount:L,withinBudget:T}),S(e,`submitSealedBid(#1, encBid, inputProof, "${d}")`,t,["bidAmt = FHE.fromExternal(encryptedBidAmount, inputProof)","isValid = FHE.and(FHE.gt(bidAmt, 0), FHE.le(bidAmt, b.budget))","isNewBest = FHE.and(isValid, FHE.or(FHE.not(b.hasValidBid), FHE.lt(bidAmt, b.lowestValidBid)))","b.lowestValidBid = FHE.select(isNewBest, bidAmt, b.lowestValidBid)","b.lowestValidBidder = FHE.select(isNewBest, FHE.asEaddress(msg.sender), b.lowestValidBidder)"],[L.handle,T.handle,e.lowestValidBid.handle],"Homomorphic tournament executed branchlessly. Competing bidders cannot decrypt this bid, and the bidder cannot decrypt `withinBudget` (blocks budget-probing oracles)."),e}function _(e,t,n){if(e.status!=="Open"||!e.remainingEscrow||!e.totalPaid)throw new Error("Bounty must be Open to award.");const d=e.bids.find(y=>y.bidder===t);if(!d)throw new Error("Selected winner has not submitted a sealed bid.");const i=n!==void 0?Math.max(0,Math.floor(n)):d.amount.plaintext,r=e.remainingEscrow.plaintext,l=i>0&&i<=r,a=l?i:0;e.status="Awarded",e.winner=t,e.awardAmount=c(e,"euint64",a,f(e,["sponsor",t])),e.awardAccepted=c(e,"ebool",l,f(e,["sponsor",t])),e.totalPaid.acl.add(t);const u=n!==void 0?`awardBounty(#1, ${h[t].short}, encAward, proof)`:`awardSubmittedBid(#1, ${h[t].short})`;return S(e,u,"sponsor",["withinEscrow = FHE.le(requestedAward, b.remainingEscrow)","accepted = FHE.and(FHE.gt(requestedAward, 0), withinEscrow)","approvedAward = FHE.select(accepted, requestedAward, FHE.asEuint64(0))","FHE.allow(approvedAward, sponsor); FHE.allow(approvedAward, winner)"],[e.awardAmount.handle,e.awardAccepted.handle],l?`Winner (${h[t].short}) granted ACL on encrypted awardAmount & totalPaid. Losing bids and sponsor surplus remain hidden.`:"Over-budget award rejected branchlessly via FHE.select → approvedAward = encrypted 0 (zero revert oracle leak)."),e}function de(e,t){if(e.status!=="Awarded"||!e.winner||!e.awardAmount||!e.totalPaid||!e.remainingEscrow)throw new Error("Bounty must be Awarded to release milestones.");const n=Math.max(0,Math.floor(t)),d=e.awardAmount.plaintext-e.totalPaid.plaintext,i=e.remainingEscrow.plaintext,r=n<=d&&n<=i,l=r?n:0,a=e.winner,u=e.totalPaid.plaintext+l,y=i-l,E=e.balances[a].plaintext+l;return e.milestoneCount+=1,e.totalPaid=c(e,"euint64",u,f(e,["sponsor",a])),e.remainingEscrow=c(e,"euint64",y,f(e,["sponsor"])),e.balances[a]=c(e,"euint64",E,[a]),e.balances.escrow=c(e,"euint64",y,[]),S(e,`releaseMilestone(#1, encPayout, inputProof) [Milestone #${e.milestoneCount}]`,"sponsor",["remainingAward = FHE.sub(b.awardAmount, b.totalPaid)","canPay = FHE.and(FHE.le(req, remainingAward), FHE.le(req, b.remainingEscrow))","safePayout = FHE.select(canPay, req, FHE.asEuint64(0))","actualPaid = cUSDT.confidentialTransfer(winner, safePayout)"],[e.totalPaid.handle,e.remainingEscrow.handle,e.balances[a].handle],r?`Confidential ERC-7984 payout transferred to ${h[a].short}. Public observers see only ciphertext handles.`:"Over-allocation milestone branchlessly clamped to encrypted 0 via FHE.select (zero underflow, zero revert side-channel)."),e}function fe(e){if(e.status!=="Awarded"&&e.status!=="Completed"||!e.awardAmount||!e.totalPaid||!e.remainingEscrow)throw new Error("Bounty must be Awarded or Completed to refund unused budget.");const t=e.awardAmount.plaintext-e.totalPaid.plaintext,n=e.remainingEscrow.plaintext,i=n>t?n-t:0,r=n-i,l=e.balances.sponsor.plaintext+i;return e.remainingEscrow=c(e,"euint64",r,f(e,["sponsor"])),e.balances.sponsor=c(e,"euint64",l,["sponsor"]),e.balances.escrow=c(e,"euint64",r,[]),S(e,"refundUnusedBudget(#1)","sponsor",["unpaidAward = FHE.sub(b.awardAmount, b.totalPaid)","hasSurplus = FHE.gt(b.remainingEscrow, unpaidAward)","surplus = FHE.select(hasSurplus, FHE.sub(b.remainingEscrow, unpaidAward), 0)","cUSDT.confidentialTransfer(sponsor, surplus)"],[e.remainingEscrow.handle,e.balances.sponsor.handle],i>0?"Unallocated surplus refunded confidentially to sponsor while unpaid winner milestones remain cryptographically reserved.":"No unallocated surplus above winner's committed unpaidAward — refunded encrypted 0 (contractor rug-pull impossible)."),e}function he(e){if(e.status!=="Awarded"||!e.winner||!e.awardAmount||!e.totalPaid||!e.remainingEscrow)throw new Error("Bounty must be Awarded to complete.");const t=e.winner,n=e.awardAmount.plaintext-e.totalPaid.plaintext,d=e.remainingEscrow.plaintext,i=n<=d?n:d,r=d-i;return e.status="Completed",e.totalPaid=c(e,"euint64",e.totalPaid.plaintext+i,f(e,["sponsor",t])),e.remainingEscrow=c(e,"euint64",0,f(e,["sponsor"])),e.balances[t]=c(e,"euint64",e.balances[t].plaintext+i,[t]),e.balances.sponsor=c(e,"euint64",e.balances.sponsor.plaintext+r,["sponsor"]),e.balances.escrow=c(e,"euint64",0,[]),S(e,"completeBounty(#1)","sponsor",["payout = FHE.select(FHE.le(unpaidAward, b.remainingEscrow), unpaidAward, b.remainingEscrow)","cUSDT.confidentialTransfer(winner, payout)","afterPay = FHE.sub(b.remainingEscrow, payout)","cUSDT.confidentialTransfer(sponsor, afterPay)"],[e.totalPaid.handle,e.remainingEscrow.handle],"Atomic confidential settlement complete: remaining award delivered to winner and unused surplus returned to sponsor."),e}function ye(e){if(e.status!=="Open"||!e.remainingEscrow)throw new Error("Only Open bounties can be cancelled.");const t=e.remainingEscrow.plaintext;return e.status="Cancelled",e.remainingEscrow=c(e,"euint64",0,f(e,["sponsor"])),e.balances.sponsor=c(e,"euint64",e.balances.sponsor.plaintext+t,["sponsor"]),e.balances.escrow=c(e,"euint64",0,[]),S(e,"cancelBounty(#1)","sponsor",["FHE.allowTransient(b.remainingEscrow, address(cUSDT))","refunded = cUSDT.confidentialTransfer(sponsor, b.remainingEscrow)","b.remainingEscrow = FHE.sub(b.remainingEscrow, refunded)"],[e.remainingEscrow.handle,e.balances.sponsor.handle],"Open bounty cancelled. 100% of locked cUSDT returned confidentially to sponsor."),e}function ge(e){if(e.status==="Idle"||!e.budget)throw new Error("Create a bounty before authorizing an auditor.");e.auditorAuthorized=!0;const t=[e.budget,e.remainingEscrow,e.awardAmount,e.totalPaid,e.lowestValidBid,e.hasValidBid,e.awardAccepted,e.lowestValidBidder];for(const n of t)n&&n.acl.add("auditor");for(const n of e.bids)n.amount.acl.add("auditor"),n.withinBudget.acl.add("auditor");return S(e,`allowAuditorView(#1, ${h.auditor.address})`,"sponsor",["FHE.allow(b.budget, auditor); FHE.allow(b.remainingEscrow, auditor);","FHE.allow(b.awardAmount, auditor); FHE.allow(b.totalPaid, auditor);","FHE.allow(b.lowestValidBid, auditor); FHE.allow(b.lowestValidBidder, auditor);","for (bidder in bidders) { FHE.allow(bid.amount, auditor); FHE.allow(bid.withinBudget, auditor); }"],[e.budget.handle],"Selective compliance disclosure granted! Compliance Auditor can now decrypt the full audit trail while Public Observers remain 100% blind."),e}const x={chainIdHex:"0x61",chainIdDec:97,chainName:"BNB Smart Chain Testnet",nativeCurrency:{name:"tBNB",symbol:"tBNB",decimals:18},rpcUrls:["https://data-seed-prebsc-1-s1.bnbchain.org:8545"],blockExplorerUrls:["https://testnet.bscscan.com"]},F={acl:"0x9Adac873Ae2f737AF011f0778305Cff0B220ac36",coprocessor:"0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08",kmsVerifier:"0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB",confidentialTokenRegistry:"0x84c5B9669b1BA109D31096c64AFEF1473Ac4Db43",cUSDCMock:"0xbD875FBC6048461f703691793049Da082CeF9e78"},we=["function token() view returns (address)","function nextBountyId() view returns (uint256)","function confidentialProtocolId() view returns (uint256)","function createBounty(bytes32 titleHash, uint64 deadline, bytes32 encryptedBudget, bytes inputProof) returns (uint256)","function submitSealedBid(uint256 bountyId, bytes32 encryptedBidAmount, bytes inputProof, string proposalUri)","function awardBounty(uint256 bountyId, address winner, bytes32 encryptedAwardAmount, bytes inputProof)","function awardSubmittedBid(uint256 bountyId, address winner)","function releaseMilestone(uint256 bountyId, bytes32 encryptedPayout, bytes inputProof) returns (bytes32)","function refundUnusedBudget(uint256 bountyId) returns (bytes32)","function completeBounty(uint256 bountyId) returns (bytes32, bytes32)","function cancelBounty(uint256 bountyId) returns (bytes32)","function allowAuditorView(uint256 bountyId, address auditor)"];function Q(){return window.ethereum??null}function ve(){const e=typeof window<"u"&&!!Q();return{available:e,connected:!1,account:null,chainId:null,isBscTestnet:!1,escrowAddress:"",tokenAddress:F.cUSDCMock,statusMessage:e?"MetaMask detected — connect to switch to BSC Testnet (97).":"No browser wallet detected — FHE Simulator runs 100% locally at $0 gas."}}async function Ee(e){const t=Q();if(!t)return{...e,available:!1,statusMessage:"Install MetaMask or an EIP-1193 wallet to connect to BNB Smart Chain Testnet."};try{const n=await t.request({method:"eth_requestAccounts"}),d=(n==null?void 0:n[0])??null;if(!d)return{...e,statusMessage:"Wallet connection cancelled."};let i=await t.request({method:"eth_chainId"});if(parseInt(i,16)!==x.chainIdDec)try{await t.request({method:"wallet_switchEthereumChain",params:[{chainId:x.chainIdHex}]}),i=x.chainIdHex}catch(a){(a==null?void 0:a.code)===4902&&(await t.request({method:"wallet_addEthereumChain",params:[{chainId:x.chainIdHex,chainName:x.chainName,nativeCurrency:x.nativeCurrency,rpcUrls:x.rpcUrls,blockExplorerUrls:x.blockExplorerUrls}]}),i=x.chainIdHex)}const r=parseInt(i,16),l=r===x.chainIdDec;return{...e,available:!0,connected:!0,account:d,chainId:r,isBscTestnet:l,statusMessage:l?`Connected on BNB Smart Chain Testnet (Chain ID 97) — ${d.slice(0,6)}…${d.slice(-4)}`:`Connected on Chain ID ${r}. Click Switch Network for BSC Testnet (97).`}}catch(n){const d=n instanceof Error?n.message:String(n);return{...e,statusMessage:`Wallet error: ${d}`}}}async function xe(e){const t=Q();if(!t)return"Connect MetaMask to query on-chain state.";if(!/^0x[0-9a-fA-F]{40}$/.test(e))return"Enter a valid 42-char deployed CipherEscrow address (0x...).";try{const n=await t.request({method:"eth_getCode",params:[e,"latest"]});return!n||n==="0x"?`No contract bytecode found at ${e.slice(0,10)}… on connected network.`:`Verified bytecode (${Math.floor((n.length-2)/2)} bytes) live at ${e.slice(0,10)}…${e.slice(-6)}!`}catch(n){return`RPC check failed: ${n instanceof Error?n.message:String(n)}`}}function Be(){return`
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
</svg>`}let o=D(),v="public",w=ve(),V=null,Y="",U="BNB DeFi Vault FHE Security Audit",j="10000",C="agentA",I="12500",M="ipfs://QmAgentAlphaAuditPlan",$="agentC",R="",q="2800";function b(e){return e.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function p(e,t=!1){V={text:e,isError:t}}function ue(){o=D(),W(o,"BNB DeFi Vault FHE Security Audit",1e4),z(o,"agentA",12500,"ipfs://QmAlphaOverBudget"),z(o,"agentB",8200,"ipfs://QmBetaFormalVerify"),z(o,"agentC",6800,"ipfs://QmGammaZamaGuard"),v="public",$="agentC",q="2800",p("Loaded 3-Agent Sealed Auction! Notice Public Observer sees only opaque ciphertext handles — switch to Sponsor, Agent A/B/C, or Auditor to verify real Zama ACL boundaries."),m()}function Ae(){return`<svg width="34" height="34" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect x="2" y="2" width="32" height="32" rx="9" fill="#111827" stroke="#f0b90b" stroke-width="1.6"/>
    <path d="M18 8L26 12.5V21.5L18 26L10 21.5V12.5L18 8Z" stroke="#10b981" stroke-width="1.6" fill="rgba(16,185,129,0.12)"/>
    <circle cx="18" cy="17" r="3" fill="#f0b90b"/>
  </svg>`}function H(e,t,n,d){const i=G(n,v,d);return`
    <div class="${n?i.authorized?"reg-card dec":"reg-card redacted":"reg-card"}">
      <div class="reg-name">
        <span>${e}</span>
        <span class="reg-type">${t}</span>
      </div>
      <div class="reg-value">${b(i.display)}</div>
      <div class="reg-handle">handle: ${b(i.rawHandle)}</div>
    </div>
  `}function P(e,t){const n=o.balances[e],d=G(n,v,"currency");return`
    <div class="bal-card ${v===e?"active-bal":""}">
      <div class="bal-label">${t}</div>
      <div class="bal-val ${d.authorized?"ok":"locked"}">${d.authorized?b(d.display):"REDACTED"}</div>
      <div class="reg-handle">${b(A(n.handle))}</div>
    </div>
  `}function m(){var r,l;const e=document.getElementById("app");if(!e)return;const t=o.status==="Open"?"pill-gold":o.status==="Awarded"||o.status==="Completed"?"pill-emerald":o.status==="Cancelled"?"pill-rose":"",n=["public","sponsor","agentA","agentB","agentC","auditor"],d=o.bids.length===0?'<tr><td colspan="6" style="color:var(--text-muted);text-align:center;padding:18px;">No sealed bids submitted yet. Submit competing AI-agent bids on the left or click <strong>Load 3-Agent Sealed Auction</strong>.</td></tr>':o.bids.map(a=>{const u=G(a.amount,v,"currency"),y=G(a.withinBudget,v,"bool"),E=o.winner===a.bidder;return`
              <tr>
                <td>
                  <strong>${b(h[a.bidder].short)}</strong>
                  ${E?'<span class="pill pill-emerald" style="margin-left:6px;padding:2px 7px;font-size:0.67rem;">WINNER</span>':""}
                  <div class="mono" style="font-size:0.71rem;color:var(--text-muted);">${a.address}</div>
                </td>
                <td class="mono" style="font-size:0.75rem;color:var(--text-secondary);">${b(a.proposalUri)}</td>
                <td><span class="cipher-chip">${b(A(a.amount.handle))}</span></td>
                <td class="mono" style="font-weight:700;color:${u.authorized?"var(--emerald-bright)":"#fb7185"};">
                  ${b(u.display)}
                </td>
                <td class="mono" style="font-size:0.76rem;color:${y.authorized?"var(--gold)":"#fb7185"};">
                  ${b(y.display)}
                </td>
                <td>
                  ${o.status==="Open"?`<button class="btn btn-sm btn-emerald" data-award-bidder="${a.bidder}">Award Bid</button>`:`<span style="color:var(--text-muted);font-size:0.75rem;">${E?"Awarded":"Sealed"}</span>`}
                </td>
              </tr>
            `}).join(""),i=o.logs.length===0?'<div style="color:var(--text-muted);padding:16px;text-align:center;">FHEVM execution trace idle. Create an encrypted bounty or load the 3-agent demo to inspect Solidity FHE opcodes.</div>':o.logs.map(a=>`
              <div class="log-item">
                <div class="log-head">
                  <span>#${a.id} ${b(a.action)}</span>
                  <span style="color:var(--text-muted);font-weight:400;">${a.timestamp} · caller=${h[a.caller].short}</span>
                </div>
                ${a.opcodes.map(u=>`<div class="log-op">▸ ${b(u)}</div>`).join("")}
                <div style="margin-top:5px;color:var(--text-muted);font-size:0.71rem;">
                  handles: ${a.handlesCreated.map(u=>`<code>${b(u)}</code>`).join(" · ")}
                </div>
                <div class="log-note">${b(a.privacyNote)}</div>
              </div>
            `).join("");e.innerHTML=`
    <div class="shell">
      <header class="topbar">
        <div class="brand">
          ${Ae()}
          <div>
            <h2 class="brand-title">
              CipherEscrow
              <span class="pill pill-gold">BNB Chain × Zama FHEVM</span>
            </h2>
            <div class="brand-sub">Confidential AI-Agent Sealed-Bid Bounty &amp; Milestone Escrow · ERC-7984 cUSDT</div>
          </div>
        </div>
        <div class="topbar-right">
          <span class="pill ${w.isBscTestnet?"pill-emerald":"pill-gold"}">
            <span class="dot"></span>
            ${w.connected?`Chain ${w.chainId} · ${(r=w.account)==null?void 0:r.slice(0,6)}…${(l=w.account)==null?void 0:l.slice(-4)}`:"BSC Testnet (97) Ready"}
          </span>
          <button id="btn-connect-wallet" class="btn btn-gold btn-sm">
            ${w.connected?w.isBscTestnet?"Wallet Connected":"Switch to BSC Testnet":"Connect MetaMask (BSC 97)"}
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

      ${V?`<div class="toast ${V.isError?"toast-err":""}">${b(V.text)}</div>`:""}

      <section class="perspective-bar" aria-label="Decryption Perspective Switcher">
        <div class="perspective-label">
          <strong>Live Zama ACL Decryption Perspective: <span style="color:var(--gold);">${h[v].name}</span></strong>
          <span>Switch wallets to verify exact EIP-712 <code>userDecrypt</code> visibility vs. ciphertext redaction.</span>
        </div>
        <div class="role-tabs">
          ${n.map(a=>{let u="role-tab";v===a&&(u+=a==="public"?" active-rose":a==="auditor"&&o.auditorAuthorized?" active-emerald":" active");const y=a==="auditor"?o.auditorAuthorized?" (ACL ON)":" (LOCKED)":a===o.winner?" ★":"";return`<button class="${u}" data-viewer="${a}">${h[a].short}${y}</button>`}).join("")}
        </div>
      </section>

      <main class="workspace">
        <!-- LEFT CONTROL RAIL -->
        <div>
          <div class="panel">
            <div class="panel-header">
              <h3 class="panel-title"><span class="step-badge">1</span> Create Encrypted Bounty</h3>
              <span class="pill ${t}">${o.status}</span>
            </div>
            <div class="field">
              <label for="inp-title">Bounty Scope Title (Hashed on-chain as bytes32)</label>
              <input id="inp-title" class="input" value="${b(U)}" />
            </div>
            <div class="field">
              <label for="inp-budget">Encrypted Budget in cUSDT (Sponsor holds 50,000 cUSDT)</label>
              <input id="inp-budget" class="input" type="number" min="1" max="100000" value="${b(j)}" />
            </div>
            <div class="btn-row">
              <button id="btn-create-bounty" class="btn btn-gold">Encrypt &amp; Lock cUSDT</button>
              <button id="btn-underfunded-test" class="btn btn-sm" title="Test ERC-7984 solvency invariant with 90,000 cUSDT > 50,000 balance">Test Underfunded (90k)</button>
              ${o.status==="Open"?'<button id="btn-cancel-bounty" class="btn btn-sm btn-rose">Cancel &amp; Refund</button>':""}
            </div>
            <p class="hint">Calls <code>FHE.fromExternal</code> → <code>cUSDT.confidentialTransferFrom</code> and credits only the actual transferred handle.</p>
          </div>

          <div class="panel">
            <div class="panel-header">
              <h3 class="panel-title"><span class="step-badge">2</span> Submit Sealed Agent Bid</h3>
              <span class="pill">${o.bids.length} / 3 Bids</span>
            </div>
            <div class="row-2">
              <div class="field">
                <label for="sel-bidder">AI Agent / Bidder</label>
                <select id="sel-bidder" class="select">
                  <option value="agentA" ${C==="agentA"?"selected":""}>Agent Alpha</option>
                  <option value="agentB" ${C==="agentB"?"selected":""}>Agent Beta</option>
                  <option value="agentC" ${C==="agentC"?"selected":""}>Agent Gamma</option>
                </select>
              </div>
              <div class="field">
                <label for="inp-bid">Sealed Bid (cUSDT)</label>
                <input id="inp-bid" class="input" type="number" min="1" value="${b(I)}" />
              </div>
            </div>
            <div class="field">
              <label for="inp-proposal">Off-Chain Proposal URI</label>
              <input id="inp-proposal" class="input" value="${b(M)}" />
            </div>
            <div class="btn-row">
              <button id="btn-submit-bid" class="btn btn-emerald" ${o.status!=="Open"?"disabled":""}>Encrypt &amp; Submit Bid</button>
              <button id="btn-fill-all-bids" class="btn btn-sm" ${o.status!=="Open"?"disabled":""}>Auto-Bid 3 Agents</button>
            </div>
            <p class="hint">Runs branchless <code>FHE.le(bid, budget)</code> &amp; <code>FHE.select</code>. Try a bid above budget (e.g. 12,500) to see silent FHE filtering!</p>
          </div>

          <div class="panel">
            <div class="panel-header">
              <h3 class="panel-title"><span class="step-badge">3</span> Award &amp; Release Milestones</h3>
              <span class="pill">${o.milestoneCount} Paid</span>
            </div>
            <div class="row-2">
              <div class="field">
                <label for="sel-winner">Award Winner</label>
                <select id="sel-winner" class="select" ${o.status!=="Open"?"disabled":""}>
                  <option value="agentA" ${$==="agentA"?"selected":""}>Agent Alpha</option>
                  <option value="agentB" ${$==="agentB"?"selected":""}>Agent Beta</option>
                  <option value="agentC" ${$==="agentC"?"selected":""}>Agent Gamma</option>
                </select>
              </div>
              <div class="field">
                <label for="inp-custom-award">Custom Award (Optional)</label>
                <input id="inp-custom-award" class="input" type="number" placeholder="Use sealed bid" value="${b(R)}" ${o.status!=="Open"?"disabled":""} />
              </div>
            </div>
            <div class="btn-row" style="margin-bottom:14px;">
              <button id="btn-award-bounty" class="btn btn-gold" ${o.status!=="Open"||o.bids.length===0?"disabled":""}>Award Bounty</button>
              <button id="btn-over-award-test" class="btn btn-sm" ${o.status!=="Open"||o.bids.length===0?"disabled":""}>Test Over-Budget Award</button>
            </div>

            <div class="field">
              <label for="inp-milestone">Milestone Payout Amount (Encrypted cUSDT)</label>
              <input id="inp-milestone" class="input" type="number" min="1" value="${b(q)}" ${o.status!=="Awarded"?"disabled":""} />
            </div>
            <div class="btn-row">
              <button id="btn-release-ms" class="btn btn-emerald" ${o.status!=="Awarded"?"disabled":""}>Release Milestone</button>
              <button id="btn-over-ms" class="btn btn-sm" ${o.status!=="Awarded"?"disabled":""}>Test Over-Pay (99k)</button>
              <button id="btn-refund-surplus" class="btn btn-sm" ${o.status!=="Awarded"&&o.status!=="Completed"?"disabled":""}>Refund Surplus</button>
              <button id="btn-complete-bounty" class="btn btn-sm btn-gold" ${o.status!=="Awarded"?"disabled":""}>Complete &amp; Settle</button>
            </div>
          </div>

          <div class="panel">
            <div class="panel-header">
              <h3 class="panel-title"><span class="step-badge">4</span> Selective Compliance Disclosure</h3>
              <span class="pill ${o.auditorAuthorized?"pill-emerald":"pill-rose"}">${o.auditorAuthorized?"Auditor Active":"Auditor Locked"}</span>
            </div>
            <p style="font-size:0.82rem;color:var(--text-secondary);margin:0 0 12px;">
              Grant persistent Zama ACL (<code>FHE.allow</code>) to designated compliance auditor <code>${h.auditor.address}</code> without exposing any value publicly.
            </p>
            <div class="btn-row">
              <button id="btn-allow-auditor" class="btn btn-gold" ${o.status==="Idle"||o.auditorAuthorized?"disabled":""}>
                ${o.auditorAuthorized?"Auditor ACL Authorized ✓":"Authorize Auditor (allowAuditorView)"}
              </button>
              <button id="btn-view-as-auditor" class="btn btn-sm">Inspect as Auditor</button>
            </div>
          </div>
        </div>

        <!-- RIGHT ENCRYPTED VAULT & INSPECTOR -->
        <div>
          <div class="panel">
            <div class="panel-header">
              <h3 class="panel-title">On-Chain Encrypted Vault State — Bounty #${o.bountyId||"—"}</h3>
              <span class="mono" style="font-size:0.74rem;color:var(--text-muted);">titleHash: ${A(o.titleHash)}</span>
            </div>

            <div class="registers-grid">
              ${H("budget","euint64",o.budget,"currency")}
              ${H("remainingEscrow","euint64",o.remainingEscrow,"currency")}
              ${H("lowestValidBid","euint64",o.lowestValidBid,"currency")}
              ${H("lowestValidBidder","eaddress",o.lowestValidBidder,"address")}
              ${H("awardAmount","euint64",o.awardAmount,"currency")}
              ${H("totalPaid","euint64",o.totalPaid,"currency")}
            </div>

            <div style="font-size:0.74rem;font-family:var(--font-mono);color:var(--text-muted);margin-bottom:7px;text-transform:uppercase;letter-spacing:0.06em;">
              ERC-7984 cUSDT Confidential Token Balances (Viewable Only By Account Owner)
            </div>
            <div class="balances-grid">
              ${P("sponsor","Sponsor")}
              ${P("escrow","CipherEscrow")}
              ${P("agentA","Agent A")}
              ${P("agentB","Agent B")}
              ${P("agentC","Agent C")}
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
                <tbody>${d}</tbody>
              </table>
            </div>
          </div>

          <div class="panel">
            <div class="panel-header">
              <h3 class="panel-title">Solidity FHEVM Opcode Execution Trace</h3>
              <span class="mono" style="font-size:0.74rem;color:var(--text-secondary);">${o.logs.length} tx(s)</span>
            </div>
            <div class="terminal">${i}</div>
          </div>
        </div>
      </main>

      <section class="section-grid">
        <div class="panel">
          <div class="panel-header">
            <h3 class="panel-title">FHEVM Cryptographic Architecture &amp; ACL Matrix</h3>
            <span class="pill pill-gold">What Stays Encrypted &amp; Who Decrypts</span>
          </div>
          <div class="svg-frame">${Be()}</div>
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
            <div class="addr-row"><span>Zama ACL (BSC 97)</span><code>${F.acl}</code></div>
            <div class="addr-row"><span>Zama Coprocessor</span><code>${F.coprocessor}</code></div>
            <div class="addr-row"><span>Zama KMSVerifier</span><code>${F.kmsVerifier}</code></div>
            <div class="addr-row"><span>Token Registry</span><code>${F.confidentialTokenRegistry}</code></div>
            <div class="addr-row"><span>Official cUSDCMock</span><code>${F.cUSDCMock}</code></div>
          </div>

          <div class="field">
            <label for="inp-escrow-addr">Deployed CipherEscrow Address (BSC Testnet 97)</label>
            <input id="inp-escrow-addr" class="input" placeholder="0x... (paste after forge script broadcast)" value="${b(w.escrowAddress)}" />
          </div>
          <div class="btn-row">
            <button id="btn-probe-rpc" class="btn btn-sm btn-emerald">Verify Live Bytecode via MetaMask</button>
          </div>
          <p class="hint">${b(Y||w.statusMessage)}</p>
        </div>
      </section>

      <footer class="footer">
        <span>CipherEscrow — Built for BNB Privacy Hackathon (Zama Confidential Onchain Finance Track)</span>
        <span class="mono">@fhevm/solidity 0.13.0 · OpenZeppelin Confidential ERC-7984 · Foundry forge-fhevm</span>
      </footer>
    </div>
  `,Ce()}function Ce(){var y,E,k,N,L,T,O,K,X,J,ee,te,ne,oe,ie,ae,re,se;(y=document.getElementById("btn-connect-wallet"))==null||y.addEventListener("click",async()=>{w=await Ee(w),Y=w.statusMessage,m()}),(E=document.getElementById("btn-load-demo"))==null||E.addEventListener("click",()=>{ue()}),(k=document.getElementById("btn-reset-sim"))==null||k.addEventListener("click",()=>{o=D(),v="public",V=null,m()}),(N=document.getElementById("btn-download-abi"))==null||N.addEventListener("click",()=>{const s=new Blob([JSON.stringify(we,null,2)],{type:"application/json"}),g=URL.createObjectURL(s),B=document.createElement("a");B.href=g,B.download="CipherEscrow.abi.json",B.click(),URL.revokeObjectURL(g),p("Exported CipherEscrow human-readable ABI JSON."),m()}),document.querySelectorAll("[data-viewer]").forEach(s=>{s.addEventListener("click",()=>{v=s.dataset.viewer,m()})}),document.querySelectorAll("[data-award-bidder]").forEach(s=>{s.addEventListener("click",()=>{const g=s.dataset.awardBidder;try{_(o,g),p(`Awarded Bounty #1 to ${h[g].short} using their sealed bid ciphertext!`)}catch(B){p(B instanceof Error?B.message:String(B),!0)}m()})});const e=document.getElementById("inp-title"),t=document.getElementById("inp-budget"),n=document.getElementById("sel-bidder"),d=document.getElementById("inp-bid"),i=document.getElementById("inp-proposal"),r=document.getElementById("sel-winner"),l=document.getElementById("inp-custom-award"),a=document.getElementById("inp-milestone"),u=document.getElementById("inp-escrow-addr");e==null||e.addEventListener("input",()=>U=e.value),t==null||t.addEventListener("input",()=>j=t.value),n==null||n.addEventListener("change",()=>{C=n.value,C==="agentA"?(I="12500",M="ipfs://QmAgentAlphaAuditPlan"):C==="agentB"?(I="8200",M="ipfs://QmAgentBetaFormalVerify"):(I="6800",M="ipfs://QmAgentGammaZamaGuard"),m()}),d==null||d.addEventListener("input",()=>I=d.value),i==null||i.addEventListener("input",()=>M=i.value),r==null||r.addEventListener("change",()=>$=r.value),l==null||l.addEventListener("input",()=>R=l.value),a==null||a.addEventListener("input",()=>q=a.value),u==null||u.addEventListener("input",()=>w.escrowAddress=u.value),(L=document.getElementById("btn-create-bounty"))==null||L.addEventListener("click",()=>{o=D();const s=Number(j);if(!Number.isFinite(s)||s<=0){p("Enter a positive cUSDT budget amount.",!0),m();return}W(o,U,s),p("Encrypted bounty created & cUSDT locked! Switch between Public and Sponsor views to verify ciphertext privacy."),m()}),(T=document.getElementById("btn-underfunded-test"))==null||T.addEventListener("click",()=>{o=D(),W(o,U+" (Underfunded Solvency Test)",9e4),v="sponsor",p("Solvency invariant triggered: 90,000 > 50,000 balance → ERC-7984 tryDecrease transferred encrypted 0 without draining pooled escrow!"),m()}),(O=document.getElementById("btn-cancel-bounty"))==null||O.addEventListener("click",()=>{try{ye(o),p("Open bounty cancelled — 100% of encrypted cUSDT refunded confidentially to Sponsor.")}catch(s){p(s instanceof Error?s.message:String(s),!0)}m()}),(K=document.getElementById("btn-submit-bid"))==null||K.addEventListener("click",()=>{try{z(o,C,Number(I),M),p(`${h[C].short} submitted a sealed FHE bid. Competitors cannot decrypt it, and the bidder cannot decrypt withinBudget!`)}catch(s){p(s instanceof Error?s.message:String(s),!0)}m()}),(X=document.getElementById("btn-fill-all-bids"))==null||X.addEventListener("click",()=>{const s=[{who:"agentA",amt:12500,uri:"ipfs://QmAlphaOverBudget"},{who:"agentB",amt:8200,uri:"ipfs://QmBetaFormalVerify"},{who:"agentC",amt:6800,uri:"ipfs://QmGammaZamaGuard"}];for(const g of s)o.bids.some(B=>B.bidder===g.who)||z(o,g.who,g.amt,g.uri);p("Submitted 3 competing sealed bids (12,500 over-budget, 8,200 valid, 6,800 lowest). Switch to Sponsor to see FHE-selected lowest valid bid!"),m()}),(J=document.getElementById("btn-award-bounty"))==null||J.addEventListener("click",()=>{try{const s=R.trim()!==""?Number(R):void 0;_(o,$,s),p(`Bounty awarded to ${h[$].short}. Winner now has ACL access to awardAmount & totalPaid.`)}catch(s){p(s instanceof Error?s.message:String(s),!0)}m()}),(ee=document.getElementById("btn-over-award-test"))==null||ee.addEventListener("click",()=>{var s;try{const g=((s=o.bids[0])==null?void 0:s.bidder)??"agentA";_(o,g,99999),v="sponsor",p("Over-budget award (99,999 cUSDT) branchlessly rejected via FHE.select → approvedAward = 0 cUSDT with zero revert leak!")}catch(g){p(g instanceof Error?g.message:String(g),!0)}m()}),(te=document.getElementById("btn-release-ms"))==null||te.addEventListener("click",()=>{try{de(o,Number(q)),p("Confidential milestone executed via ERC-7984 cUSDT! Check Winner & Sponsor views vs. Public Observer.")}catch(s){p(s instanceof Error?s.message:String(s),!0)}m()}),(ne=document.getElementById("btn-over-ms"))==null||ne.addEventListener("click",()=>{try{de(o,99e3),p("Over-allocation milestone (99,000 cUSDT) branchlessly clamped to encrypted 0 via FHE.select (zero underflow!).")}catch(s){p(s instanceof Error?s.message:String(s),!0)}m()}),(oe=document.getElementById("btn-refund-surplus"))==null||oe.addEventListener("click",()=>{try{fe(o),p("Executed refundUnusedBudget — unallocated surplus returned while unpaid winner milestones stay cryptographically locked!")}catch(s){p(s instanceof Error?s.message:String(s),!0)}m()}),(ie=document.getElementById("btn-complete-bounty"))==null||ie.addEventListener("click",()=>{try{he(o),p("Bounty atomically settled & completed! Remaining award paid to winner and unused escrow returned to sponsor.")}catch(s){p(s instanceof Error?s.message:String(s),!0)}m()}),(ae=document.getElementById("btn-allow-auditor"))==null||ae.addEventListener("click",()=>{try{ge(o),v="auditor",p("Selective Compliance Disclosure active! You are now inspecting the decrypted audit trail as Compliance Auditor while Public Observer remains blind.")}catch(s){p(s instanceof Error?s.message:String(s),!0)}m()}),(re=document.getElementById("btn-view-as-auditor"))==null||re.addEventListener("click",()=>{v="auditor",m()}),(se=document.getElementById("btn-probe-rpc"))==null||se.addEventListener("click",async()=>{Y=await xe(w.escrowAddress),m()})}ue();
