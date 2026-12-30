let cache: { time: number; players: any[] } | null = null;

// Fetch from FPL at most once every 5 minutes
export async function getFplPlayers() {
  if (cache && Date.now() - cache.time < 5 * 60 * 1000) return cache.players;

  const res = await fetch("https://fantasy.premierleague.com/api/bootstrap-static/",
    { headers: { "User-Agent": "Mozilla/5.0" } });
  if (!res.ok) throw new Error(`FPL returned ${res.status}`);

  const data = (await res.json()) as { elements: any[] };
  cache = { time: Date.now(), players: data.elements };
  return cache.players;
}