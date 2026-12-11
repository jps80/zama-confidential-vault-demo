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
    plain: "You got 100 test USDC. This is a normal public token: anyone can see the amount.",
    sender: "You",
    call: "underlying.mint(you, amount): a public mock ERC-20 on Sepolia",
    sdk: "wagmi writeContract",
    decryption: "Nothing is encrypted yet. The amount is public in the transaction.",
  },
  shield: {
    title: "Shield into the confidential token",
    plain: "You turned public USDC into confidential USDC. From now on, only you can read your balance.",
    sender: "You",
    call: "underlying.approve + cAsset.wrap(you, amount): ERC7984ERC20Wrapper",
    sdk: "useShield",
    decryption:
      "Your new encrypted balance can be decrypted by you only, with a signed permit. The shielded amount itself was a public ERC-20 transfer.",
    expected: [
      [
        { subject: "you", allowed: true, grant: "FHE.allow(balance, you) in ERC7984._update" },
        { subject: "asset", allowed: true, grant: "FHE.allowThis(balance) in ERC7984._update" },
        { subject: "public", allowed: false, grant: "never made publicly decryptable" },
      ],
    ],
  },
  permit: {
    title: "Sign a decryption permit",
    plain: "You signed a message (not a transaction) that lets your browser ask for your own values.",
    sender: "You, off-chain: EIP-712 signature, no gas",
    call: "No contract call. The permit names the contracts (tokens and batchers), the chain, and a 30-day validity.",
    sdk: "useGrantPermit",
    decryption:
      "The permit only lets the relayer accept requests from you, for values you are already allowed on in the ACL. It grants no new access.",
  },
  "reveal-asset": {
    title: "Reveal your confidential balance",
    plain: "Your browser decrypted your balance. Nobody else saw it.",
    sender: "You, off-chain",
    call: "Read cAsset.confidentialBalanceOf(you) → handle; relayer → Zama KMS user decryption",
    sdk: "useConfidentialBalance",
    decryption:
      "The KMS nodes check on-chain that you are allowed on the handle, then re-encrypt the value to a key that lives only in your browser. The relayer and each KMS node see only ciphertext. No transaction.",
  },
  deposit: {
    title: "Deposit into the batch",
    plain: "You sent an encrypted amount to the vault's batch. Only you can read it; the vault contract can only add it up.",
    sender: "You",
    call: "cAsset.confidentialTransferAndCall(batcher, encryptedAmount, inputProof) → batcher.onConfidentialTransferReceived → _join",
    sdk: "useDeposit",
    decryption:
      "The amount was encrypted in your browser; its input proof binds it to you and to the token contract. You can decrypt your deposit; the batcher can compute with it but cannot read it; nobody can decrypt the batch total yet.",
    expected: [
      [
        { subject: "you", allowed: true, grant: "FHE.allow(joinedAmount, you) in _join" },
        { subject: "batcher", allowed: true, grant: "FHE.allowThis(joinedAmount) in _join" },
        { subject: "public", allowed: false, grant: "not publicly decryptable" },
      ],
      [
        { subject: "you", allowed: true, grant: "FHE.allow(deposits[batch][you], you) in _join" },
        { subject: "batcher", allowed: true, grant: "FHE.allowThis(deposits[batch][you]) in _join" },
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
    title: "Batch sent to the vault",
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
    plain: "Your vault shares arrived as a confidential token. Only you can read how many.",
    sender: "The keeper, or anyone: claim(batchId, you) is permissionless, and only ever pays you",
    call: "batcher.claim(batchId, you) → shares = deposit × rate (computed encrypted) → cShare.confidentialTransfer(you, shares)",
    sdk: "useClaim (fallback)",
    decryption: "You can decrypt your shares and new balance. The keeper who sent the claim cannot.",
    expected: [
      [
        { subject: "you", allowed: true, grant: "FHE.allow(transferred, to) in ERC7984._update" },
        { subject: "share", allowed: true, grant: "FHE.allowThis(transferred) in ERC7984._update" },
        { subject: "public", allowed: false, grant: "not publicly decryptable" },
      ],
      [
        { subject: "you", allowed: true, grant: "FHE.allow(balance, you) in ERC7984._update" },
        { subject: "share", allowed: true, grant: "FHE.allowThis(balance) in ERC7984._update" },
        { subject: "public", allowed: false, grant: "not publicly decryptable" },
      ],
    ],
    sourceOnly: ["FHE.allowTransient(shares, cShare) in _claim: valid for that transaction only"],
  },
  quit: {
    title: "Deposit taken back",
    plain: "You left the batch before it was sent, and your confidential USDC came back.",
    sender: "You",
    call: "batcher.quit(batchId) → cAsset.confidentialTransfer(you, deposit)",
    sdk: "useQuit",
    decryption: "Only you can decrypt the amount returned.",
  },
  "reveal-share": {
    title: "Reveal your vault shares",
    plain: "Your browser decrypted your share balance. Nobody else saw it.",
    sender: "You, off-chain",
    call: "Read cShare.confidentialBalanceOf(you) → handle; relayer → Zama KMS user decryption",
    sdk: "useConfidentialBalance",
    decryption: "Same as any balance: permit, relayer, KMS re-encryption to your browser key. No transaction.",
  },
};
