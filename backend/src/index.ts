import { getFplPlayers } from "./fpl.js";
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