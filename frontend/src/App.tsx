import { useState } from "react";
import Home from "./Home";
import CurrentSeason from "./CurrentSeason";
import { Tile, Money, useApi, euros } from "./ui";
import Method from "./Method";
import { useAccount, AccountPanel, FollowButton } from "./account";
import type { Account } from "./account";

type Player = { id: number; name: string; position: string | null; currentTeam: string | null };
type Detail = Player & {
  prediction: { estimateEur: number } | null;
  valuations: { date: string; valueEur: number }[];
  transfers: { id: number; date: string; fromClub: string; toClub: string }[];
  seasons: { season: string; competition: string; games: number; goals: number; assists: number; minutes: number }[];
};
const names: Record<string, string> = { GB1: "Premier League", FAC: "FA Cup", CGB: "League Cup", CL: "Champions League",
  EL: "Europa League", ES1: "La Liga", IT1: "Serie A", L1: "Bundesliga", FR1: "Ligue 1", FIWC: "World Cup", GBCS: "Community Shield" };

function PlayerView({ id, account }: { id: number; account: Account }) {
  const p = useApi<Detail>(`/api/players/${id}`);
  if (!p) return <p>Loading player...</p>;
  const latest = p.valuations.at(-1);
  const top = Math.max(...p.valuations.map((v) => v.valueEur), 1);
  return (
    <div className="grid">
      <Tile className="w12"><h2>{p.name}</h2><small>{p.currentTeam}, {p.position}</small><div style={{ marginTop: 12 }}><FollowButton account={account} id={id} /></div></Tile>
      {latest && <Tile className="w4"><h3>Listed value</h3><Money value={latest.valueEur} /><small>{latest.date.slice(0, 10)}</small></Tile>}
      {p.prediction && <Tile className="w4"><h3>Model estimate</h3><Money value={p.prediction.estimateEur} />
        <small>Half of test estimates were over 34% off.</small></Tile>}
      <Tile className="w4"><CurrentSeason id={id} /></Tile>
      <Tile className="w12">
        <h3>Value history, peak {euros(top)}</h3>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 2, height: 140 }}>
          {p.valuations.map((v) => (
            <div key={v.date} title={`${v.date.slice(0, 10)}: ${euros(v.valueEur)}`} className="bar"
              style={{ flex: 1, height: `${(v.valueEur / top) * 100}%` }} />
          ))}
        </div>
      </Tile>
      <Tile className="w8">
        <h3>Season stats</h3>
        <div className="scroll"><table>
          <thead><tr><th>Season</th><th>Competition</th><th>Games</th><th>Goals</th><th>Assists</th><th>Minutes</th></tr></thead>
          <tbody>{p.seasons.map((s) => (
            <tr key={s.season + s.competition}><td>{s.season}</td><td>{names[s.competition] ?? s.competition}</td>
              <td>{s.games}</td><td>{s.goals}</td><td>{s.assists}</td><td>{s.minutes}</td></tr>
          ))}</tbody>
        </table></div>
      </Tile>
      <Tile className="w4">
        <h3>Transfers</h3>
        {p.transfers.map((t) => <div key={t.id} className="row"><span>{t.fromClub} to {t.toClub}</span><small>{t.date.slice(0, 4)}</small></div>)}
        <small>Historical data from Transfermarkt, up to mid-2026.</small>
      </Tile>
    </div>
  );
}

function Results({ query, onSelect }: { query: string; onSelect: (id: number) => void }) {
  const results = useApi<Player[]>(`/api/players?search=${encodeURIComponent(query)}`);
  return (
    <Tile className="">
      {results?.length === 0 && <p>No players found. Try a surname.</p>}
      {results?.map((p) => (
        <button key={p.id} className="row" onClick={() => onSelect(p.id)}><span>{p.name}</span><small>{p.currentTeam}</small></button>
      ))}
    </Tile>
  );
}

export default function App() {
  const [search, setSearch] = useState("");
  const [id, setId] = useState<number | null>(null);
  const open = (next: number) => { setPanel(false); setMethod(false); setId(next); window.scrollTo(0, 0); };
  const query = search.trim();
  const account = useAccount();
  const [panel, setPanel] = useState(false);
  const [method, setMethod] = useState(false);
  return (
    <main>
      <nav className="glass">
        <button onClick={() => { setId(null); setSearch(""); setPanel(false); setMethod(false); }}><h1>PL Analysis Portal</h1></button>
        <input value={search} placeholder="Search a player" aria-label="Search a player"
          onChange={(e) => { setSearch(e.target.value); setId(null); setPanel(false); setMethod(false); }} />
        <button onClick={() => { setMethod(true); setPanel(false); window.scrollTo(0, 0); }}>Method</button>
        <button onClick={() => { setPanel(!panel); setMethod(false); }}>{account.email ? "Watchlist" : "Log in"}</button>
      </nav>
      {method ? <Method />
        : panel ? <AccountPanel account={account} onSelect={open} />
        : id !== null ? <PlayerView key={id} id={id} account={account} />
        : query.length >= 2 ? <Results query={query} onSelect={open} />
        : <Home onSelect={open} />}
    </main>
  );
}
