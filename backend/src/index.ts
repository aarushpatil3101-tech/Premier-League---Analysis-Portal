import { account } from "./auth.js";
import { getFplPlayers, getGameweek } from "./fpl.js";
import express from "express";
import { prisma } from "./db.js";

const app = express();
const port = Number(process.env.PORT) || 4000;

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.get("/api/players", async (req, res) => {
  const search = String(req.query.search ?? "").trim();
  const players = await prisma.player.findMany({
    where: { name: { contains: search, mode: "insensitive" } },
    orderBy: { name: "asc" },
    take: 20,
  });
  res.json(players);
});

app.get("/api/players/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "Invalid player id" });
    return;
  }

  const player = await prisma.player.findUnique({
    where: { id },
    include: {
      appearances: true,
      valuations: { orderBy: { date: "asc" } },
      transfers: { orderBy: { date: "asc" } },
      prediction: true,
    },
  });
  if (!player) {
    res.status(404).json({ error: "Player not found" });
    return;
  }

  // Add up appearances by season (July to June) and competition
  const totals = new Map<string, { season: string; competition: string;
    games: number; goals: number; assists: number; minutes: number }>();

  for (const a of player.appearances) {
    const year = a.date.getUTCFullYear();
    const start = a.date.getUTCMonth() >= 6 ? year : year - 1;
    const season = `${start}/${String(start + 1).slice(2)}`;
    const key = `${season} ${a.competition}`;
    const row = totals.get(key) ?? { season, competition: a.competition,
      games: 0, goals: 0, assists: 0, minutes: 0 };
    row.games += 1;
    row.goals += a.goals;
    row.assists += a.assists;
    row.minutes += a.minutes;
    totals.set(key, row);
  }

  const { appearances, ...details } = player;
  const seasons = [...totals.values()].sort((a, b) =>
    b.season.localeCompare(a.season));
  res.json({ ...details, seasons });
});

app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});

app.get("/api/players/:id/current", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "Invalid player id" });
    return;
  }
  const player = await prisma.player.findUnique({ where: { id } });
  const live = (await getFplPlayers()).find((p) => p.id === player?.fplId);
  if (!live) {
    res.status(404).json({ error: "No current data" });
    return;
  }
  res.json({
    starts: live.starts, minutes: live.minutes, goals: live.goals_scored,
    assists: live.assists, yellowCards: live.yellow_cards,
    redCards: live.red_cards, news: live.news,
  });
});

app.get("/api/value-gaps", async (_req, res) => {
  const played = await prisma.appearance.groupBy({
    by: ["playerId"],
    where: { date: { gte: new Date("2025-07-01") } },
    _sum: { minutes: true },
  });
  const enough = played
    .filter((p) => (p._sum.minutes ?? 0) >= 900)
    .map((p) => p.playerId);

  const predictions = await prisma.prediction.findMany({
    where: { listedEur: { gte: 10_000_000 }, playerId: { in: enough } },
    include: { player: true },
  });
  const rows = predictions
    .map((p) => ({
      id: p.playerId, name: p.player.name, team: p.player.currentTeam,
      estimateEur: p.estimateEur, listedEur: p.listedEur,
      gap: Math.round((p.estimateEur / p.listedEur - 1) * 100),
    }))
    .sort((a, b) => b.gap - a.gap);

  res.json({
    higher: rows.filter((r) => r.gap > 0).slice(0, 10),
    lower: rows.filter((r) => r.gap < 0).slice(-10).reverse(),
  });
});

app.get("/api/clubs", async (_req, res) => {
  const gone = (await getFplPlayers())
    .filter((p) => p.status === "u")
    .map((p) => p.id);
  const players = await prisma.player.findMany({
    where: { fplId: { notIn: gone } },
    include: { valuations: { orderBy: { date: "desc" }, take: 1 } },
  });
  const teams = [...new Set(players.map((p) => p.currentTeam ?? "Unknown"))];

  const clubs = teams.map((team) => {
    const squad = players
      .filter((p) => (p.currentTeam ?? "Unknown") === team)
      .map((p) => ({
        id: p.id, name: p.name, position: p.position ?? "Unknown",
        value: p.valuations[0]?.valueEur ?? 0,
        age: p.birthDate
          ? (Date.now() - p.birthDate.getTime()) / (365.25 * 86_400_000)
          : null,
      }))
      .sort((a, b) => b.value - a.value);

    const ages = squad.flatMap((p) => (p.age === null ? [] : [p.age]));
    const positions = ["Goalkeeper", "Defender", "Midfield", "Attack"].map((name) => {
      const group = squad.filter((p) => p.position === name);
      return { name, players: group.length,
        value: group.reduce((sum, p) => sum + p.value, 0) };
    });

    return {
      team,
      total: squad.reduce((sum, p) => sum + p.value, 0),
      players: squad.length,
      valued: squad.filter((p) => p.value > 0).length,
      averageAge: ages.length ? ages.reduce((a, b) => a + b, 0) / ages.length : null,
      positions,
      top: squad.slice(0, 5),
    };
  });

  res.json(clubs.sort((a, b) => b.total - a.total));
});
app.get("/api/live/movers", async (_req, res) => {
  const [fpl, week, players] = await Promise.all([
    getFplPlayers(),
    getGameweek(),
    prisma.player.findMany({
      include: { valuations: { orderBy: { date: "desc" }, take: 1 } },
    }),
  ]);

  const average = (list: number[]) =>
    list.reduce((a, b) => a + b, 0) / (list.length || 1);
  const form = new Map<number, number>();
  const points = new Map<number, number>();
  for (const type of [1, 2, 3, 4]) {
    const group = fpl.filter((p) => p.element_type === type);
    form.set(type, average(group.map((p) => Number(p.form)).filter((f) => f > 0)));
    points.set(type, average(group
      .filter((p) => week.stats.get(p.id)?.minutes > 0)
      .map((p) => week.stats.get(p.id).total_points)));
  }

  const rows = players.flatMap((player) => {
    const p = fpl.find((x) => x.id === player.fplId);
    const base = player.valuations[0]?.valueEur ?? 0;
    if (!p || p.status === "u" || base < 5_000_000 || Number(p.form) <= 0) return [];

    let score = Number(p.form) - form.get(p.element_type)!;
    const now = week.stats.get(p.id);
    if (now?.minutes > 0) {
      score = (2 * score + now.total_points - points.get(p.element_type)!) / 3;
    }
    const change = Math.max(-0.15, Math.min(0.15, score * 0.03));
    return [{ id: player.id, name: p.web_name, team: player.currentTeam,
      liveEur: Math.round(base * (1 + change)),
      changeEur: Math.round(base * change) }];
  }).sort((a, b) => b.changeEur - a.changeEur);

  res.json({
    gameweek: week.number,
    risers: rows.filter((r) => r.changeEur > 0).slice(0, 5),
    fallers: rows.filter((r) => r.changeEur < 0).slice(-5).reverse(),
  });
});

app.use("/api", account);