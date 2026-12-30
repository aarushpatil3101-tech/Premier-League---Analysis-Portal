import { useEffect, useState } from "react";

type Club = { team: string; total: number; players: number; valued: number;
  averageAge: number | null;
  positions: { name: string; players: number; value: number }[];
  top: { id: number; name: string; value: number }[] };

const euros = (v: number) => `€${(v / 1_000_000).toFixed(0)}m`;

export default function Clubs({ onSelect }: { onSelect: (id: number) => void }) {
  const [clubs, setClubs] = useState<Club[]>([]);
  const [open, setOpen] = useState("");

  useEffect(() => {
    fetch("/api/clubs")
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then(setClubs)
      .catch(() => {});
  }, []);

  return (
    <section>
      <h3>Squad values</h3>
      {clubs.map((c, i) => (
        <div key={c.team}>
          <button onClick={() => setOpen(open === c.team ? "" : c.team)}>
            {i + 1}. {c.team} · {euros(c.total)} · average age{" "}
            {c.averageAge?.toFixed(1) ?? "?"}
          </button>
          {open === c.team && (
            <div>
              <p>Values found for {c.valued} of {c.players} players.</p>
              <ul>
                {c.positions.map((p) => (
                  <li key={p.name}>{p.name}: {p.players} players, {euros(p.value)}</li>
                ))}
              </ul>
              <p>Most valuable:</p>
              {c.top.map((p) => (
                <button key={p.id} onClick={() => onSelect(p.id)}>
                  {p.name} · {euros(p.value)}
                </button>
              ))}
            </div>
          )}
        </div>
      ))}
      <small>Listed values up to mid-2026, for players in this season's squads.</small>
    </section>
  );
}