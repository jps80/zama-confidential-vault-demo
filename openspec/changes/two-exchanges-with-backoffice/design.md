# Design: two-exchanges-with-backoffice

## Decisions

### D1. One engine, two brands
`src/lib/exchanges.ts` holds each exchange's id, name, customer, theme class and custody address:
- env `NEXT_PUBLIC_NORVANE_CUSTODY` / `NEXT_PUBLIC_KESTREL_CUSTODY`;
- or an override saved from the back-office ("Use the connected account as custody").

Routes are `/[exchange]` and `/[exchange]/admin`, both client-rendered. The theme is a CSS class on the page root.

### D2. Ledger per exchange
The ledger key includes the exchange id. Positions also cover cancel and redeem: `cancelled`, `redeeming` (with a redeem batch reference) and `redeemed` (with the USDC credited).

### D3. Redemption uses the same batch engine
- **Quit:** `useQuit(batchRef)`.
- **Redeem:** `useRedeem({ vault, amount: shares })` returns a `JoinOutcome` on the redeem batcher. The position follows it with the same progress hook. When it is paid out, the credited USDC is `shares × rate / 10^decimals`, the batcher's own formula.

### D4. Isolation check
In the back-office, each participant row reads `ACL.persistAllowed(handle, thisExchangeCustody)` live:
- **own entries:** decrypted with `useDecryptValues` under the exchange's permit;
- **other entries:** shown as "No access", with the false ACL result.

### D5. The demo mode stays
`/demo` (guided replay of the recorded run) remains the brief's wallet-free demo mode. It is linked from the hub.
