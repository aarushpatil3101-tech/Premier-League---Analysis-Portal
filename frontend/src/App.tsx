import CurrentSeason from "./CurrentSeason";
import { useEffect, useState } from "react";

type Player = { id: number; name: string; position: string | null;
  currentTeam: string | null; birthDate: string | null };

type Detail = Player & {
  prediction: { date: string; estimateEur: number; listedEur: number } | null;
  valuations: { date: string; valueEur: number }[];
  transfers: { id: number; date: string; fromClub: string; toClub: string;
    feeEur: number | null }[];
  seasons: { season: string; competition: string; games: number;
    goals: number; assists: number; minutes: number }[];
};

const competitions: Record<string, string> = {
  GB1: "Premier League", FAC: "FA Cup", CGB: "League Cup",
  CL: "Champions League", EL: "Europa League", ES1: "La Liga",
  IT1: "Serie A", L1: "Bundesliga", FR1: "Ligue 1",
    FIWC: "World Cup", GBCS: "Community Shield",
};

const euros = (v: number) => `€${(v / 1_000_000).toFixed(1)}m`;

function App() {
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<Player[]>([]);
  const [player, setPlayer] = useState<Detail | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (search.trim().length < 2) return;
    const timer = setTimeout(() => {
      fetch(`/api/players?search=${encodeURIComponent(search.trim())}`)
        .then((res) => (res.ok ? res.json() : Promise.reject()))
        .then((data: Player[]) => {
          setResults(data);
          setMessage(data.length ? "" : "No players found.");
        })
        .catch(() => setMessage("Could not reach the server. Try again."));
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  function open(id: number) {
    fetch(`/api/players/${id}`)
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then(setPlayer)
      .catch(() => setMessage("Could not load that player."));
  }

  const latest = player?.valuations.at(-1);

  return (
    <main>
      <h1>PL Analysis Portal</h1>
      <input
        value={search}
        placeholder="Search a player, e.g. Saka"
        onChange={(e) => { setSearch(e.target.value); setPlayer(null); }}
      />
      <p>{message}</p>

      {!player && search.trim().length >= 2 && results.map((p) => (
        <button key={p.id} onClick={() => open(p.id)}>
          {p.name} · {p.currentTeam}
        </button>
      ))}

      {player && (
        <section>
          <h2>{player.name}</h2>
          <p>{player.currentTeam} · {player.position} · Born{" "}
            {player.birthDate?.slice(0, 10) ?? "unknown"}</p>
          {latest && <p>Listed value: <strong>{euros(latest.valueEur)}</strong>{" "}
            (as of {latest.date.slice(0, 10)})</p>}
                    {player.prediction && (
            <p>
              Model estimate:{" "}
              <strong>{euros(player.prediction.estimateEur)}</strong> vs listed{" "}
              {euros(player.prediction.listedEur)} (
              {player.prediction.date.slice(0, 10)})
              <br />
              <small>An estimate only. In testing, half of estimates were more
                than 34% away from the listed value.</small>
            </p>
          )}
                    {player.prediction && (
            <p>
              Model estimate:{" "}
              <strong>{euros(player.prediction.estimateEur)}</strong> vs listed{" "}
              {euros(player.prediction.listedEur)} (
              {player.prediction.date.slice(0, 10)})
              <br />
              <small>An estimate only. In testing, half of estimates were more
                than 34% away from the listed value.</small>
            </p>
          )}
          <CurrentSeason key={player.id} id={player.id} />
          <h3>Season stats</h3>
          <table>
            <thead><tr><th>Season</th><th>Competition</th><th>Games</th>
              <th>Goals</th><th>Assists</th><th>Minutes</th></tr></thead>
            <tbody>
              {player.seasons.map((s) => (
                <tr key={s.season + s.competition}>
                  <td>{s.season}</td>
                  <td>{competitions[s.competition] ?? s.competition}</td>
                  <td>{s.games}</td><td>{s.goals}</td>
                  <td>{s.assists}</td><td>{s.minutes}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <h3>Transfers</h3>
          <ul>
            {player.transfers.map((t) => (
              <li key={t.id}>{t.date.slice(0, 10)}: {t.fromClub} → {t.toClub}
                {t.feeEur ? ` (${euros(t.feeEur)})` : ""}</li>
            ))}
          </ul>
          <small>Historical data from Transfermarkt, up to mid-2026.</small>
        </section>
      )}
    </main>
  );
}

export default App;