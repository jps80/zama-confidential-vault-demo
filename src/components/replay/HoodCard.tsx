import { getAddress } from "viem";
import { short, txUrl } from "@/lib/config";
import type { Scene } from "@/lib/replay";
import type { RunFile } from "@/lib/run";

/** "Under the hood" for one scene: who signed, who can see, what Zama did, and the on-chain proof. */
export function HoodCard({ scene, run, exchange }: { scene: Scene; run: RunFile; exchange: string }) {
  const hood = scene.hood;
  return (
    <article className="hood">
      <p className="eyebrow">Under the hood</p>
      {hood ? (
        <>
          <dl className="hood-who">
            <dt>Who signed</dt>
            <dd>{hood.whoSigned}</dd>
            <dt>Who can see it</dt>
            <dd>{hood.whoCanSee}</dd>
          </dl>
          <p className="hood-zama-title">What Zama&apos;s technology did</p>
          <ul className="hood-zama">
            {hood.zama.map((z) => (
              <li key={z}>{z}</li>
            ))}
          </ul>
          {hood.publicValues && hood.publicValues.length > 0 && (
            <dl className="hood-who">
              {hood.publicValues.map((v) => (
                <PublicValue key={v.label} label={v.label} value={v.value} />
              ))}
            </dl>
          )}
          {hood.tx && (
            <a className="hood-tx" href={txUrl(hood.tx.hash)} target="_blank" rel="noreferrer">
              {hood.tx.label} on Etherscan <span className="mono">{short(hood.tx.hash)}</span> ↗
            </a>
          )}
          {hood.handles && hood.handles.length > 0 && hood.acl && <AclTable scene={scene} run={run} exchange={exchange} />}
        </>
      ) : (
        <ul className="hood-zama">
          {scene.points?.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      )}
    </article>
  );
}

function PublicValue({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt>Public</dt>
      <dd>
        {label.replace(" (public)", "")}: <b>{value}</b>
      </dd>
    </>
  );
}

const asExchange = (label: string) =>
  label
    .replace(/^The amount you just joined with$/, "Amount joined")
    .replace(/^Shares sent to you by this claim$/, "Shares delivered")
    .replace(/^Your /, "Norvane's ");

/** The ACL checks recorded in the run, read from the FHEVM ACL contract on Sepolia at the time. */
function AclTable({ scene, run, exchange }: { scene: Scene; run: RunFile; exchange: string }) {
  const { handles = [], acl = [] } = scene.hood!;
  const who = (subject: string, label: string) => {
    if (subject === "public") return "Anyone (public decryption)";
    if (getAddress(subject) === getAddress(run.account)) return `${exchange} (omnibus)`;
    return label.replace("cUSDCMock contract", "cUSDC token").replace("cgtusdcf contract", "Share token");
  };
  return (
    <details className="hood-acl">
      <summary>Access control, checked on-chain</summary>
      <p className="small muted">
        Read from Zama&apos;s ACL contract on Sepolia when the step was recorded. ✓ allowed · ✗ not allowed.
      </p>
      {handles.map((h) => (
        <div key={h.handle} className="acl-block">
          <p className="small">
            <b>{asExchange(h.label).replace(/^Norvane's |^Omnibus /, `${exchange}'s `)}</b> <span className="mono muted">{short(h.handle)}</span>
          </p>
          <ul className="acl-list">
            {acl
              .filter((a) => a.handle === h.handle)
              .map((a) => (
                <li key={a.subject} className={a.allowed ? "yes" : "no"}>
                  {a.allowed ? "✓" : "✗"} {who(a.subject, a.subjectLabel)}
                </li>
              ))}
          </ul>
        </div>
      ))}
    </details>
  );
}
