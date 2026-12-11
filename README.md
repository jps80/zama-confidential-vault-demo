# Quillow Wallet × Zama Confidential Vaults

> Hosted app: _TBD_ · Video: _TBD_

A fictional self-custody wallet, **Quillow**, offers its users stablecoin yield through Zama Confidential Vaults on Sepolia. Deposit amounts stay encrypted end to end. Only each batch's total is ever decrypted.

This repository is spec-driven with [OpenSpec](https://github.com/Fission-AI/OpenSpec):

- `openspec/config.yaml`: project context and constraints
- `openspec/changes/add-vault-deposit-flow/`: live deposit flow, access transparency, run recording
- `openspec/changes/add-demo-replay/`: wallet-free replay of the recorded Sepolia run

Run `npx @fission-ai/openspec list` to see progress.

_Setup, addresses, SDK version and transaction hashes are added as the work lands._
