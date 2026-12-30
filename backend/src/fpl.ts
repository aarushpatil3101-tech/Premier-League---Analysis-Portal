const cache = new Map<string, { time: number; data: any }>();

async function get(path: string) {
  const hit = cache.get(path);
  if (hit && Date.now() - hit.time < 60_000) return hit.data;
  const res = await fetch(`https://fantasy.premierleague.com/api/${path}`,
    { headers: { "User-Agent": "Mozilla/5.0" } });
  if (!res.ok) throw new Error(`FPL returned ${res.status}`);
  const data = await res.json();
  cache.set(path, { time: Date.now(), data });
  return data;
}

export async function getFplPlayers(): Promise<any[]> {
  return (await get("bootstrap-static/")).elements;
}

export async function getGameweek() {
  const boot = await get("bootstrap-static/");
  const current = boot.events.find((e: any) => e.is_current);
  const live: any[] = current
    ? (await get(`event/${current.id}/live/`)).elements
    : [];
  return { number: current?.id ?? null,
    stats: new Map<number, any>(live.map((e) => [e.id, e.stats])) };
}