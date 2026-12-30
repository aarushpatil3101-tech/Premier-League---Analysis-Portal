import { lazy, Suspense, useMemo } from "react";
import { Tile, Money, useApi, euros } from "./ui";
import type { Mover } from "./Pitch";

const Pitch = lazy(() => import("./Pitch"));
type Live = { gameweek: number; risers: Mover[]; fallers: Mover[] };
type Club = { team: string; total: number; averageAge: number | null; top: { id: number; name: string; value: number }[] };
type Gap = { id: number; name: string; estimateEur: number; listedEur: number; gap: number };

export default function Home({ onSelect }: { onSelect: (id: number) => void }) {
  const live = useApi<Live>("/api/live/movers", 60_000);
  const clubs = useApi<Club[]>("/api/clubs");
  const gaps = useApi<{ higher: Gap[]; lower: Gap[] }>("/api/value-gaps");
  const key = live ? JSON.stringify([...live.risers, ...live.fallers]) : "[]";
  const movers = useMemo<Mover[]>(() => JSON.parse(key), [key]);

  return (
    <div className="grid">
      {!live && <p className="w12">Waking the server. This can take a minute.</p>}
      {live && (
        <>
          <Tile className="w12">
            <h2>Gameweek {live.gameweek}</h2>
            <small>Live form values. Tap a marker to open the player. An indicator, not a market price.</small>
            <Suspense fallback={<div className="pitch" />}><Pitch movers={movers} onSelect={onSelect} /></Suspense>
          </Tile>
          {([["Rising", live.risers, "up"], ["Falling", live.fallers, "down"]] as const).map(([title, rows, tone]) => (
            <Tile key={title} className="w6">
              <h3 className={tone}>{title}</h3>
              {rows[0] && <><Money value={rows[0].liveEur} /><small>{rows[0].name}</small></>}
              {rows.map((r) => (
                <button key={r.id} className="row" onClick={() => onSelect(r.id)}>
                  <span>{r.name}</span><span className={tone}>{r.changeEur > 0 ? "+" : "−"}{euros(Math.abs(r.changeEur))}</span>
                </button>
              ))}
            </Tile>
          ))}
        </>
      )}
      {clubs && (
        <Tile className="w12">
          <h3>Squad values, mid-2026 listings</h3>
          <div className="scroll">
            {clubs.map((c) => (
              <details key={c.team}>
                <summary className="row"><span>{c.team}</span>
                  <span>{euros(c.total)} <small>age {c.averageAge?.toFixed(1)}</small></span></summary>
                {c.top.map((p) => (
                  <button key={p.id} className="row" onClick={() => onSelect(p.id)}>
                    <small>{p.name}</small><small>{euros(p.value)}</small>
                  </button>
                ))}
              </details>
            ))}
          </div>
        </Tile>
      )}
      {gaps && ([["Model rates higher", gaps.higher, "up"], ["Model rates lower", gaps.lower, "down"]] as const).map(([title, rows, tone]) => (
        <Tile key={title} className="w6">
          <h3>{title}</h3>
          {rows.map((r) => (
            <button key={r.id} className="row" onClick={() => onSelect(r.id)}>
              <span>{r.name}<br /><small>{euros(r.estimateEur)} vs {euros(r.listedEur)}</small></span>
              <span className={tone}>{r.gap > 0 ? "+" : ""}{r.gap}%</span>
            </button>
          ))}
        </Tile>
      ))}
    </div>
  );
}
