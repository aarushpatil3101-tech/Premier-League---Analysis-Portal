import { useEffect, useState } from "react";

type Current = { starts: number; minutes: number; goals: number;
  assists: number; yellowCards: number; redCards: number; news: string };

export default function CurrentSeason({ id }: { id: number }) {
  const [data, setData] = useState<Current | null>(null);
  const [message, setMessage] = useState("Loading this season...");

  useEffect(() => {
    fetch(`/api/players/${id}/current`)
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then(setData)
      .catch(() => setMessage("This season's stats are unavailable."));
  }, [id]);

  if (!data) return <p>{message}</p>;

  return (
    <>
      <h3>This season (Premier League)</h3>
      {data.news && <p><strong>News:</strong> {data.news}</p>}
      <p>Starts: {data.starts} · Minutes: {data.minutes} · Goals: {data.goals}{" "}
        · Assists: {data.assists} · Yellows: {data.yellowCards} · Reds:{" "}
        {data.redCards}</p>
    </>
  );
}