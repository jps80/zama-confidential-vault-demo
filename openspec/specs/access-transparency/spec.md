# access-transparency Specification

## Purpose

Makes the confidentiality model visible and checkable at every step: who sent each transaction, who may use each encrypted value and by which ACL grant, and who can decrypt it, how and when.

## Requirements

### Requirement: Per-step access card
For every step of the flow, the app SHALL show an access card with: the transaction sender (user, keeper or anyone), the contract called, a link to the transaction on a Sepolia explorer, and each encrypted value the step creates or changes.

#### Scenario: Deposit step
- **WHEN** the deposit join is mined
- **THEN** the card names the user as sender, the confidential asset and the batcher as contracts involved, and lists the user's joined amount, the user's running deposit in the batch and the batch total as encrypted values

#### Scenario: Step sent by the keeper
- **WHEN** a dispatch, finalize or claim was sent by an address other than the user
- **THEN** the card names that address as the sender and says the action is permissionless

### Requirement: ACL grant per encrypted value
For each encrypted value on a card, the app SHALL state which addresses can use it and by which grant: persistent (`allow`, `allowThis`), transient for the current transaction only (`allowTransient`), or public (`makePubliclyDecryptable`).

#### Scenario: User's own deposit
- **WHEN** the card shows the user's joined amount
- **THEN** it says the batcher holds persistent access to compute with it, the user holds persistent access to decrypt it, and nobody else can decrypt it

#### Scenario: Batch total at dispatch
- **WHEN** the card shows the batch total after dispatch
- **THEN** it says the total was made publicly decryptable, so anyone can learn the aggregate, but not any individual amount

### Requirement: On-chain verification of ACL claims
Where an encrypted handle is known, the app SHALL check access on-chain against the FHEVM ACL contract for the user and the relevant contracts, and SHALL show the result next to the claim. A mismatch SHALL be shown as a mismatch, not hidden.

#### Scenario: Verified grant
- **WHEN** the ACL contract confirms that the user is allowed on their deposit handle
- **THEN** the claim is marked as verified on-chain

#### Scenario: Claim cannot be verified
- **WHEN** a grant was transient or the handle is not readable
- **THEN** the claim is marked as "from contract source", with the source function named

### Requirement: Decryption explained
For each decryption the user triggers, the app SHALL say who decrypts, by what means and when: the user's EIP-712 permit, the relayer forwarding the request, the threshold KMS re-encrypting the value to the user's key, and no on-chain transaction.

#### Scenario: User decrypts balance
- **WHEN** the user reveals a balance
- **THEN** the card says that only the user's browser sees the cleartext, and that the relayer and each KMS node see only ciphertext

### Requirement: Plain-language mode
Each card SHALL have a one-line plain-language summary for business readers, with the technical detail available below it.

#### Scenario: Business reader
- **WHEN** the card is collapsed
- **THEN** only the plain-language summary is shown, for example "You sent this. Only you and the vault contract can use this amount. Only you can read it."
