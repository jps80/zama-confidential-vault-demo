# Proposal: add-vault-deposit-flow

## Why

Quillow Wallet (fictional self-custody wallet) wants to offer stablecoin yield through Zama Confidential Vaults without exposing how much each user deposits. Before committing, its PMs, business stakeholders and engineers need to see one real deposit on Sepolia end to end. At every step they need to see who sent the transaction, who can use each encrypted value (ACL) and who can decrypt it. This change builds that live flow. It is also the critical path: a batch takes about an hour to settle, so the first real deposit must happen early.

## What Changes

- A wallet-style web app, branded Quillow, that connects MetaMask on Sepolia.
- **Fund**: mint the vault's mock USDC (public `mint`) and shield it into the confidential asset (cUSDC). The UI says the shielded amount is public.
- **Reveal balance**: decrypt the user's confidential balance only after a click, through a signed EIP-712 permit.
- **Deposit**: encrypt an amount in the browser and join the open deposit batch of one vault. The UI says "queued", not "deposited".
- **Track**: follow the batch through `pending → dispatched → finalized` (or `canceled`) with the earliest dispatch time. Offer `dispatch`, `finalize`, `claim` or `quit` only when the batch's `actions` list them, as a fallback when the keeper is late.
- **Receive**: decrypt the resulting confidential vault shares (cShare).
- **Access panel**: for every step, show the sender, each encrypted handle touched, the ACL grant behind each access, and who can decrypt it and how. Where possible, verify grants on-chain against the FHEVM ACL contract.
- **Run recorder**: record every step (tx hash, block, sender, handles, ACL results, decrypted values the user chose to reveal) and export it as JSON. The demo mode in a later change replays this file.

Out of scope for this change:
- Demo/replay mode and hosting (change `add-demo-replay`).
- Redemption through a redeem batch (optional later change `add-redeem-flow`).
- Vault groups and the multi-vault router: one vault on its own. The UI states that joining a single vault shows on-chain which vault was chosen.
- Real yield display (testnet vaults pay none), mainnet, other wallets than an injected EIP-1193 wallet.

## Capabilities

### New Capabilities
- `vault-deposit`: funding, confidential balance reveal, deposit into a confidential vault batch, batch tracking, fallback batch actions, and receiving vault shares.
- `access-transparency`: per-step explanation of transaction sender, ACL grants on each encrypted value, and decryption rights, backed by on-chain checks where possible.
- `run-recording`: capture of each live step into an exportable run file that later drives the demo mode.

### Modified Capabilities
- (none)

## Impact

- New Next.js app at the repository root; dependencies `@zama-fhe/sdk@3.9.2`, `@zama-fhe/react-sdk@3.9.2`, `wagmi`, `viem`, `@tanstack/react-query`.
- Server route `/api/relayer/*` proxying to `https://relayer.testnet.zama.org` (no API key on Sepolia).
- Sepolia contracts used: router preset `0xD5BBFF95F3401aeC3B111664F6b72EdAe73814e8` (not needed for single-vault joins), and vault `gauntlet-usdc-frontier-v2` (deposit batcher `0x3bF788Df17883354e36ce484666AEDF480eC830E`, redeem batcher `0x348c6057d679C5F6Fab034d38872E40394B06849`). Asset, share and ERC-4626 addresses are read from the batcher on-chain, not hard-coded.
