import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Tile } from "./ui";

type Watched = { id: number; name: string; currentTeam: string | null };
const pill = { border: "1px solid #ffffff40", borderRadius: 99, padding: "9px 18px", marginRight: 8 };

async function send(url: string, method = "GET", body?: object) {
  const res = await fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error ?? "Something went wrong. Wait a little and try again.");
  return data;
}

export function useAccount() {
  const [email, setEmail] = useState<string | null>(null);
  const [watch, setWatch] = useState<Watched[]>([]);

  const refresh = useCallback(async () => {
    const me = await send("/api/auth/me");
    setEmail(me.email);
    setWatch(me.email ? await send("/api/watchlist") : []);
  }, []);
  useEffect(() => { refresh().catch(() => {}); }, [refresh]);

  return {
    email, watch,
    async signIn(mode: "login" | "register", address: string, password: string) {
      await send(`/api/auth/${mode}`, "POST", { email: address, password });
      await refresh();
    },
    async signOut() { await send("/api/auth/logout", "POST"); await refresh(); },
    async toggle(id: number) {
      const following = watch.some((p) => p.id === id);
      await send(`/api/watchlist/${id}`, following ? "DELETE" : "POST");
      await refresh();
    },
  };
}
export type Account = ReturnType<typeof useAccount>;

export function FollowButton({ account, id }: { account: Account; id: number }) {
  if (!account.email) return <small>Log in to follow this player.</small>;
  const following = account.watch.some((p) => p.id === id);
  return (
    <button style={pill} onClick={() => account.toggle(id).catch((e) => alert(e.message))}>
      {following ? "Unfollow" : "Follow"}
    </button>
  );
}

export function AccountPanel({ account, onSelect }: { account: Account; onSelect: (id: number) => void }) {
  const [address, setAddress] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");

  const run = (mode: "login" | "register") => {
    setMessage("");
    account.signIn(mode, address, password).then(() => setPassword("")).catch((e) => setMessage(e.message));
  };

  if (account.email) {
    return (
      <Tile className="">
        <h3>Your watchlist</h3>
        {account.watch.length === 0 && <p>Search for a player and press Follow.</p>}
        {account.watch.map((p) => (
          <button key={p.id} className="row" onClick={() => onSelect(p.id)}><span>{p.name}</span><small>{p.currentTeam}</small></button>
        ))}
        <p><small>{account.email}</small></p>
        <button style={pill} onClick={() => account.signOut().catch(() => {})}>Log out</button>
      </Tile>
    );
  }

  return (
    <Tile className="">
      <h3>Log in or create an account</h3>
      <form onSubmit={(e: FormEvent) => { e.preventDefault(); run("login"); }}
        style={{ display: "grid", gap: 10, maxWidth: 360 }}>
        <input type="email" required placeholder="Email" aria-label="Email" autoComplete="email"
          value={address} onChange={(e) => setAddress(e.target.value)} />
        <input type="password" required minLength={8} placeholder="Password, 8 or more characters" aria-label="Password"
          autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <div>
          <button style={pill}>Log in</button>
          <button type="button" style={pill} onClick={() => run("register")}>Create account</button>
        </div>
        {message && <p className="down">{message}</p>}
      </form>
    </Tile>
  );
}
