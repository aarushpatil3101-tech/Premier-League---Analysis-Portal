import { useEffect, useState } from "react";

type Row = { id: number; name: string; team: string | null;
  estimateEur: number; listedEur: number; gap: number };

const euros = (v: number) => `€${(v / 1_000_000).toFixed(1)}m`;

export default function ValueGaps({ onSelect }: { onSelect: (id: number) => void }) {
  const [data, setData] = useState<{ higher: Row[]; lower: Row[] } | null>(null);

  useEffect(() => {
    fetch("/api/value-gaps")
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then(setData)
      .catch(() => {});
  }, []);

  if (!data) return <p>Loading value gaps...</p>;

  const list = (title: string, rows: Row[]) => (
    <>
      <h3>{title}</h3>
      {rows.map((r) => (
        <button key={r.id} onClick={() => onSelect(r.id)}>
          {r.name} · {r.team} · model {euros(r.estimateEur)} vs listed{" "}
          {euros(r.listedEur)} ({r.gap > 0 ? "+" : ""}{r.gap}%)
        </button>
      ))}
    </>
  );

  return (
    <section>
      {list("Model rates higher (possibly undervalued)", data.higher)}
      {list("Model rates lower (possibly overvalued)", data.lower)}
      <small>Players listed at €10m or more with at least 900 minutes in 2025/26.</small>
    </section>
  );
}