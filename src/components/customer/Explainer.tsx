/**
 * "How Confidential Vaults work" (spec: exchange-earn). Written for product and business
 * readers: no handles, ACL or contract names.
 */
const STEPS = [
  {
    n: "1",
    title: "Subscribe",
    text: "You choose an amount. Norvane places it on-chain from its custody, encrypted before it leaves the exchange.",
  },
  {
    n: "2",
    title: "Batch",
    text: "Your amount joins a batch with other subscribers. Amounts are added up while still encrypted.",
  },
  {
    n: "3",
    title: "Vault",
    text: "When the batch closes, only its total is revealed and deposited into the yield vault in one transfer.",
  },
  {
    n: "4",
    title: "Shares",
    text: "Vault shares come back as a confidential token. Norvane reads its own balance and credits your account.",
  },
];

const ROWS: [string, string, string][] = [
  ["Your subscription amount", "Private", "Only Norvane, in its own books"],
  ["Norvane's amount in the batch", "Private", "Only Norvane"],
  ["That Norvane joined this vault's batch", "Public", "Anyone looking at the chain"],
  ["The batch total, across all subscribers", "Public", "Needed to deposit into the vault"],
  ["Shares Norvane received", "Private", "Only Norvane"],
];

export function Explainer() {
  return (
    <section className="panel explainer" id="how-it-works">
      <div className="panel-head">
        <div>
          <p className="eyebrow">Learn</p>
          <h3>How Confidential Vaults work</h3>
        </div>
      </div>
      <ol className="flow">
        {STEPS.map((s) => (
          <li key={s.n}>
            <span className="flow-n">{s.n}</span>
            <b>{s.title}</b>
            <p className="small muted">{s.text}</p>
          </li>
        ))}
      </ol>
      <table className="table">
        <thead>
          <tr>
            <th>What</th>
            <th>On-chain</th>
            <th>Who can see it</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map(([what, vis, who]) => (
            <tr key={what}>
              <td>{what}</td>
              <td>
                <span className={`status ${vis === "Public" ? "status-wait" : "status-ok"}`}>{vis}</span>
              </td>
              <td className="muted">{who}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="small muted pad">
        The encryption is Fully Homomorphic Encryption (FHE) by Zama: contracts compute on encrypted amounts without
        decrypting them. Decryption needs a threshold of independent key-management nodes, and only happens for whoever
        the contract allows.
      </p>
    </section>
  );
}
