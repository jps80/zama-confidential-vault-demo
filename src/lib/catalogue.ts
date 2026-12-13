// ─── Step catalogue (spec: access-transparency; design D3/D4) ─────────────────
// What each step means, written twice: one plain line for business readers, and the
// technical detail for engineers. Every grant listed here comes from the contract source
// (OpenZeppelin confidential contracts: BatcherConfidential, ERC7984, ERC7984ERC20Wrapper),
// and the app checks it against the FHEVM ACL contract on-chain wherever a handle is readable.
import type { StepKind } from "@/lib/run";

export type Subject = "you" | "batcher" | "asset" | "share" | "public";

export interface ExpectedGrant {
  subject: Subject;
  allowed: boolean;
  /** The FHE call in the contract that gives (or would give) this access. */
  grant: string;
}

export interface StepInfo {
  title: string;
  /** One line a PM can repeat. */
  plain: string;
  sender: string;
  call: string;
  sdk: string;
  /** Who can decrypt what, how and when. */
  decryption: string;
  /** Expected ACL per recorded handle, by index of `step.handles`. */
  expected?: ExpectedGrant[][];
  /** Grants that cannot be checked afterwards (transient, or on values not stored). */
  sourceOnly?: string[];
}

export const CATALOGUE: Record<StepKind, StepInfo> = {
  mint: {
    title: "Mint test stablecoins",
    plain: "Treasury minted 100 test USDC to the omnibus address. A normal public token: anyone can see the amount.",
    sender: "Exchange custody",
    call: "underlying.mint(omnibus, amount): a public mock ERC-20 on Sepolia",
    sdk: "wagmi writeContract",
    decryption: "Nothing is encrypted yet. The amount is public in the transaction.",
  },
  shield: {
    title: "Shield into the confidential token",
    plain: "Custody turned public USDC into confidential USDC. From now on, only the exchange can read the omnibus balance.",
    sender: "Exchange custody",
    call: "underlying.approve + cAsset.wrap(omnibus, amount): ERC7984ERC20Wrapper",
    sdk: "useShield",
    decryption:
      "The encrypted omnibus balance can be decrypted by the exchange only, with a permit signed by its custody key. The shielded amount itself was a public ERC-20 transfer.",
    expected: [
      [
        { subject: "you", allowed: true, grant: "FHE.allow(balance, omnibus) in ERC7984._update" },
        { subject: "asset", allowed: true, grant: "FHE.allowThis(balance) in ERC7984._update" },
        { subject: "public", allowed: false, grant: "never made publicly decryptable" },
      ],
    ],
  },
  permit: {
    title: "Sign a decryption permit",
    plain: "Custody signed a message (not a transaction) that lets the exchange's backend ask for its own values.",
    sender: "Exchange custody, off-chain: EIP-712 signature, no gas",
    call: "No contract call. The permit names the contracts (tokens and batchers), the chain, and a 30-day validity.",
    sdk: "useGrantPermit",
    decryption:
      "The permit only lets the relayer accept requests from the omnibus address, for values it is already allowed on in the ACL. It grants no new access.",
  },
  "reveal-asset": {
    title: "Reconcile: read the omnibus cUSDC balance",
    plain: "The exchange decrypted its omnibus balance. Nobody else saw it.",
    sender: "Exchange, off-chain",
    call: "Read cAsset.confidentialBalanceOf(omnibus) → handle; relayer → Zama KMS user decryption",
    sdk: "useConfidentialBalance",
    decryption:
      "The KMS nodes check on-chain that the omnibus address is allowed on the handle, then re-encrypt the value to a key held only by the exchange. The relayer and each KMS node see only ciphertext. No transaction.",
  },
  deposit: {
    title: "Join the vault batch",
    plain: "Custody sent an encrypted amount to the vault's batch. Only the exchange can read it; the vault contract can only add it up.",
    sender: "Exchange custody",
    call: "cAsset.confidentialTransferAndCall(batcher, encryptedAmount, inputProof) → batcher.onConfidentialTransferReceived → _join",
    sdk: "useDeposit",
    decryption:
      "The amount was encrypted before leaving the exchange; its input proof binds it to the omnibus address and the token contract. The exchange can decrypt its deposit; the batcher can compute with it but cannot read it; nobody can decrypt the batch total yet.",
    expected: [
      [
        { subject: "you", allowed: true, grant: "FHE.allow(joinedAmount, omnibus) in _join" },
        { subject: "batcher", allowed: true, grant: "FHE.allowThis(joinedAmount) in _join" },
        { subject: "public", allowed: false, grant: "not publicly decryptable" },
      ],
      [
        { subject: "you", allowed: true, grant: "FHE.allow(deposits[batch][omnibus], omnibus) in _join" },
        { subject: "batcher", allowed: true, grant: "FHE.allowThis(deposits[batch][omnibus]) in _join" },
        { subject: "public", allowed: false, grant: "not publicly decryptable" },
      ],
      [
        { subject: "you", allowed: false, grant: "no grant to depositors" },
        { subject: "batcher", allowed: true, grant: "FHE.allowThis(totalDeposits) in _join" },
        { subject: "public", allowed: false, grant: "not yet: only at dispatch" },
      ],
    ],
    sourceOnly: ["FHE.allowTransient(amount, batcher) by the token during confidentialTransferAndCall: valid for that transaction only"],
  },
  dispatch: {
    title: "Batch closed and sent",
    plain: "The batch closed. Its total (and only its total) was marked for public decryption so it can be paid into the vault.",
    sender: "The keeper, or anyone: dispatchBatch() is permissionless",
    call: "batcher.dispatchBatch() → cAsset.unwrap(batcher, batcher, totalDeposits)",
    sdk: "useDispatch (fallback)",
    decryption:
      "The wrapper burns the batch total and calls FHE.makePubliclyDecryptable on it. Anyone can now ask the KMS for that one number, with a proof. Individual deposits stay encrypted.",
    expected: [
      [
        { subject: "you", allowed: false, grant: "no grant to depositors" },
        { subject: "batcher", allowed: true, grant: "FHE.allowThis(totalDeposits) in _join" },
        { subject: "public", allowed: false, grant: "the stored total is not the value made public" },
      ],
      [
        { subject: "you", allowed: false, grant: "no grant to depositors" },
        { subject: "asset", allowed: true, grant: "FHE.allowThis(burned) in ERC7984._update" },
        { subject: "public", allowed: true, grant: "FHE.makePubliclyDecryptable(unwrapAmount) in ERC7984ERC20Wrapper._unwrap" },
      ],
    ],
    sourceOnly: ["FHE.allowTransient(totalDeposits, cAsset) in dispatchBatch: valid for that transaction only"],
  },
  finalize: {
    title: "Batch settled",
    plain: "The batch total was decrypted publicly and paid into the yield vault. Everyone in the batch gets shares at the same rate.",
    sender: "The keeper, or anyone: dispatchBatchCallback() is permissionless",
    call: "batcher.dispatchBatchCallback(batchId, cleartextTotal, kmsProof) → FHE.checkSignatures → finalizeUnwrap → ERC-4626 deposit → wrap shares into cShare → exchange rate",
    sdk: "useFinalize (fallback)",
    decryption:
      "The cleartext total travels in the transaction with the KMS threshold signature; the contract verifies it on-chain before using it. That total and the exchange rate are public. Your share of it is not.",
  },
  claim: {
    title: "Shares delivered",
    plain: "The vault shares arrived at the omnibus address as a confidential token. Only the exchange can read how many.",
    sender: "The keeper, or anyone: claim(batchId, omnibus) is permissionless, and only ever pays the omnibus address",
    call: "batcher.claim(batchId, omnibus) → shares = deposit × rate (computed encrypted) → cShare.confidentialTransfer(omnibus, shares)",
    sdk: "useClaim (fallback)",
    decryption: "The exchange can decrypt the shares and its new balance. The keeper who sent the claim cannot.",
    expected: [
      [
        { subject: "you", allowed: true, grant: "FHE.allow(transferred, to) in ERC7984._update" },
        { subject: "share", allowed: true, grant: "FHE.allowThis(transferred) in ERC7984._update" },
        { subject: "public", allowed: false, grant: "not publicly decryptable" },
      ],
      [
        { subject: "you", allowed: true, grant: "FHE.allow(balance, omnibus) in ERC7984._update" },
        { subject: "share", allowed: true, grant: "FHE.allowThis(balance) in ERC7984._update" },
        { subject: "public", allowed: false, grant: "not publicly decryptable" },
      ],
    ],
    sourceOnly: ["FHE.allowTransient(shares, cShare) in _claim: valid for that transaction only"],
  },
  quit: {
    title: "Deposit taken back",
    plain: "Custody left the batch before it was sent, and the confidential USDC came back.",
    sender: "Exchange custody",
    call: "batcher.quit(batchId) → cAsset.confidentialTransfer(omnibus, deposit)",
    sdk: "useQuit",
    decryption: "Only the exchange can decrypt the amount returned.",
  },
  "reveal-share": {
    title: "Reconcile: read the omnibus share balance",
    plain: "The exchange decrypted its share balance, to allocate shares to customers in its ledger. Nobody else saw it.",
    sender: "Exchange, off-chain",
    call: "Read cShare.confidentialBalanceOf(omnibus) → handle; relayer → Zama KMS user decryption",
    sdk: "useConfidentialBalance",
    decryption: "Same as any balance: permit, relayer, KMS re-encryption to the exchange's key. No transaction.",
  },
};
