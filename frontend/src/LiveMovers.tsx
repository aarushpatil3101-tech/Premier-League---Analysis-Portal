import { useEffect, useState } from "react";

type Row = { id: number; name: string; team: string; liveEur: number;
  changeEur: number };
type Data = { gameweek: number; risers: Row[]; fallers: Row[] };

const euros = (v: number) => `€${(v / 1_000_000).toFixed(1)}m`;

export default function LiveMovers({ onSelect }: { onSelect: (id: number) => void }) {
  const [data, setData] = useState<Data | null>(null);
  const [updated, setUpdated] = useState("");

  useEffect(() => {
    const load = () =>
      fetch("/api/live/movers")
        .then((res) => (res.ok ? res.json() : Promise.reject()))
        .then((d: Data) => {
          setData(d);
          setUpdated(new Date().toLocaleTimeString());
        })
        .catch(() => {});
    load();
    const timer = setInterval(load, 60_000);
    return () => clearInterval(timer);
  }, []);

  if (!data) return <p>Loading live values...</p>;

  const list = (title: string, rows: Row[]) => (
    <>
      <h4>{title}</h4>
      {rows.map((r) => (
        <button key={r.id} className={r.changeEur > 0 ? "up" : "down"}
          onClick={() => onSelect(r.id)}>
          {r.name} · {r.team} · {euros(r.liveEur)} (
          {r.changeEur > 0 ? "▲" : "▼"} {euros(Math.abs(r.changeEur))})
        </button>
      ))}
    </>
  );

  return (
    <section>
      <h3>Live form values · Gameweek {data.gameweek}</h3>
      <small>Updated {updated}. A form indicator, not a market price.</small>
      {list("Biggest risers", data.risers)}
      {list("Biggest fallers", data.fallers)}
    </section>
  );
}