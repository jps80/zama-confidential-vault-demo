# Norvane Exchange × Zama Confidential Vaults

> Hosted app: _TBD_ · Video: _TBD_

A fictional centralized exchange, **Norvane Exchange**, offers its customers stablecoin yield ("Earn") through Zama Confidential Vaults on Sepolia. Customers subscribe in the exchange app. The exchange's omnibus custody address joins the vault batch with an encrypted amount, and only each batch's total is ever decrypted.

## Partner and why

- **Partner: an exchange, with an omnibus custody model.** Exchange customers never sign on-chain. The exchange signs every step from one custody address and keeps the per-customer split in its internal ledger. What confidentiality protects is the exchange's own flows (how much it allocates, when, and into which vault) from competitors and front-runners.
- **What was adapted:**
  - **Customer view:** an Earn page with no wallet vocabulary, a "How Confidential Vaults work" explainer, and positions whose status follows the real batch.
  - **Operations view:** the custody signer, four moments (Prefund, Subscribe, Settle, Deliver & reconcile), each with *who signs / who can read / what is public*, and the per-handle ACL detail on demand.
  - **Integration view:** the architecture (built by the exchange / provided by Zama / on-chain), the SDK 3.9.2 core calls behind each moment (`prepare*` methods for a custody pipeline), and a production checklist.
- **The MetaMask stand-in:** in this demo, MetaMask stands in for the exchange's custody signer (MPC/HSM in production). The app says so wherever a signature is asked for.
- **Caveats shown in the app:**
  - Per-customer privacy lives in the exchange's ledger, not on-chain.
  - The batch total is public, so the exchange's amount is hidden only when other depositors share the batch.

## How this repository was built

Spec-driven with [OpenSpec](https://github.com/Fission-AI/OpenSpec): `openspec/specs/` (current behaviour), `openspec/changes/` (proposals in progress) and `openspec/changes/archive/` (done). Run `npx @fission-ai/openspec list` to see where things stand.

## Run it

```bash
npm install
cp .env.example .env.local   # optional: every variable has a Sepolia default
npm run dev                  # http://localhost:3000
```

Needs Node 20+ and, for live steps, MetaMask on Sepolia with some Sepolia ETH. The relayer is reached through the same-origin proxy at `/api/relayer`; on Sepolia it needs no API key.

## Versions, addresses and the recorded run

- Zama SDK: `@zama-fhe/sdk` and `@zama-fhe/react-sdk` **3.9.2** (npm `latest`)
- Vault (Sepolia): deposit batcher `0x3bF788Df17883354e36ce484666AEDF480eC830E`, redeem batcher `0x348c6057d679C5F6Fab034d38872E40394B06849`
- Read from the batcher on-chain: cUSDCMock `0x7c5BF43B851c1dff1a4feE8dB225b87f2C223639`, share token `0x16F928eb87505eDD08554aa8B28c30f46F7B0c66`, ERC-4626 vault `0xAbca19eaBB28E7Af4D4497916e3212E705Bbed59`
- FHEVM ACL (Sepolia preset): `0xf0Ffdc93b7E186bC2f8CB3dAA75D86d1930A433D`
- Recorded run (13 Dec 2026, batch #692): `data/run-2026-12-13.json`

| Step | Sent by | Transaction |
|------|---------|-------------|
| Mint mock USDC | custody | `0x48b61317e20e14d111eba5668059c8d3d6c919f96db3abd8855c61335d6ab0b0` |
| Shield to cUSDC | custody | `0xe1a2b380a363f360de9b193a23d12c05b645dc481977c47b27751260d91f214b` |
| Join batch #692 | custody | `0xf56e451d0a2b2ee5da995f3726e94509fcd69355fa8a479e98dedcdc557f4242` |
| Dispatch | Zama keeper | `0x47553103654d91e24b0ce43837c09c58f351738f466eb1f23ab22c68936c4b30` |
| Finalize | Zama keeper | `0xa83670a49bf22c3f6286317b5246708db764ab6043b306597b65385a8b569f21` |
| Claim | Zama keeper | `0xe85b35cf641710fa17a3792c70c73c20b5943747848a85e58ca75d056cd506fe` |
| Claim (redundant, app bug since fixed) | custody | `0x1c99a5a19dd832bfa5cb1a82bd4de47387fadb8ee73261f05367056e48689564` |
