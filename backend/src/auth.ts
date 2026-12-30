import bcrypt from "bcryptjs";
import cookieParser from "cookie-parser";
import express, { Router, type Request, type Response } from "express";
import rateLimit from "express-rate-limit";
import jwt from "jsonwebtoken";
import { prisma } from "./db.js";

export const account = Router();
account.use(express.json(), cookieParser());

function secret() {
  const value = process.env.JWT_SECRET;
  if (!value) throw new Error("JWT_SECRET is not set");
  return value;
}

const cookie = {
  httpOnly: true, // page scripts cannot read it
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

function signIn(res: Response, user: { id: number; email: string }) {
  const token = jwt.sign({ sub: String(user.id) }, secret(), { expiresIn: "7d" });
  res.cookie("token", token, cookie).json({ email: user.email });
}

function userId(req: Request): number | null {
  try {
    const data = jwt.verify(req.cookies.token, secret()) as { sub: string };
    return Number(data.sub);
  } catch {
    return null;
  }
}

function credentials(req: Request) {
  const email = String(req.body?.email ?? "").trim().toLowerCase();
  const password = String(req.body?.password ?? "");
  return { email, password };
}

// Slows down password guessing: 10 tries per email every 15 minutes
const limit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  keyGenerator: (req) => credentials(req).email,
});

account.post("/auth/register", limit, async (req, res) => {
  const { email, password } = credentials(req);
  if (!email.includes("@") || password.length < 8 || password.length > 72) {
    res.status(400).json({ error: "Use a valid email and 8 to 72 characters" });
    return;
  }
  if (await prisma.user.findUnique({ where: { email } })) {
    res.status(409).json({ error: "That email already has an account" });
    return;
  }
  const passwordHash = await bcrypt.hash(password, 12);
  signIn(res, await prisma.user.create({ data: { email, passwordHash } }));
});

account.post("/auth/login", limit, async (req, res) => {
  const { email, password } = credentials(req);
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    res.status(401).json({ error: "Wrong email or password" });
    return;
  }
  signIn(res, user);
});

account.post("/auth/logout", (_req, res) => {
  res.clearCookie("token", cookie).json({ ok: true });
});

account.get("/auth/me", async (req, res) => {
  const id = userId(req);
  const user = id ? await prisma.user.findUnique({ where: { id } }) : null;
  res.json({ email: user?.email ?? null });
});

account.get("/watchlist", async (req, res) => {
  const id = userId(req);
  if (!id) {
    res.status(401).json({ error: "Please log in" });
    return;
  }
  const rows = await prisma.watch.findMany({
    where: { userId: id },
    include: { player: true },
  });
  res.json(rows.map((r) => r.player));
});

account.post("/watchlist/:playerId", async (req, res) => {
  const id = userId(req);
  const playerId = Number(req.params.playerId);
  if (!id) {
    res.status(401).json({ error: "Please log in" });
    return;
  }
  if (!Number.isInteger(playerId) ||
      !(await prisma.player.findUnique({ where: { id: playerId } }))) {
    res.status(404).json({ error: "Player not found" });
    return;
  }
  await prisma.watch.upsert({
    where: { userId_playerId: { userId: id, playerId } },
    create: { userId: id, playerId },
    update: {},
  });
  res.json({ ok: true });
});

account.delete("/watchlist/:playerId", async (req, res) => {
  const id = userId(req);
  const playerId = Number(req.params.playerId);
  if (!id || !Number.isInteger(playerId)) {
    res.status(401).json({ error: "Please log in" });
    return;
  }
  await prisma.watch.deleteMany({ where: { userId: id, playerId } });
  res.json({ ok: true });
});
