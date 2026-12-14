import type { ViewRow, Visibility } from "@/lib/replay";

/** The same values, seen by anyone on-chain and by Norvane (spec: batch-visibility). */
export function VisibilityTable({ visibility, exchange }: { visibility: Visibility; exchange: string }) {
  return (
    <section className="vis">
      <Column title="What anyone sees on-chain" hint="Etherscan, a competitor, a front-runner" rows={visibility.publicRows} kind="public" />
      <Column title={`What ${exchange} sees`} hint="With its own custody key" rows={visibility.norvaneRows} kind="norvane" />
    </section>
  );
}

function Column({ title, hint, rows, kind }: { title: string; hint: string; rows: ViewRow[]; kind: "public" | "norvane" }) {
  return (
    <div className={`vis-col vis-${kind}`}>
      <p className="vis-title">{title}</p>
      <p className="small muted">{hint}</p>
      <dl>
        {rows.map((r, i) => (
          <div key={r.label + i} className="vis-row">
            <dt>{r.label}</dt>
            <dd className={`tone-${r.tone ?? "public"} ${r.mono ? "mono" : ""}`}>{r.mono ? shorten(r.value) : r.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Handles are 32 bytes: show enough to recognise them, and that they mean nothing. */
const shorten = (v: string) => (/^0x[0-9a-f]{64}$/i.test(v) ? `${v.slice(0, 18)}…${v.slice(-8)} 🔒` : v);
