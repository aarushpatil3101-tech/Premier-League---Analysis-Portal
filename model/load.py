import json
import os
from urllib.request import Request, urlopen
import pandas as pd
import psycopg
from dotenv import load_dotenv

load_dotenv("../backend/.env")

def read(name):
    return pd.read_csv(f"data/{name}.csv", low_memory=False)

def clean(v):
    if pd.isna(v):
        return None
    return v.item() if hasattr(v, "item") else v

def whole(v):
    return None if pd.isna(v) else int(v)

def copy(cur, table, columns, rows):
    names = ", ".join(f'"{c}"' for c in columns)
    with cur.copy(f'COPY "{table}" ({names}) FROM STDIN') as out:
        for row in rows:
            out.write_row([clean(v) for v in row])
    print(f"Loaded {table}")

url = "https://fantasy.premierleague.com/api/bootstrap-static/"
with urlopen(Request(url, headers={"User-Agent": "Mozilla/5.0"})) as response:
    fpl = json.load(response)

mapping = read("player_map")
data_id = dict(zip(mapping["fpl_id"], mapping["player_id"]))
teams = {t["id"]: t["name"] for t in fpl["teams"]}
positions = {1: "Goalkeeper", 2: "Defender", 3: "Midfield", 4: "Attack"}

players = [
    (data_id.get(p["id"]), p["id"], f"{p['first_name']} {p['second_name']}",
     p.get("birth_date"), positions.get(p["element_type"]), teams[p["team"]])
    for p in fpl["elements"]
]
wanted = set(mapping["player_id"])

with psycopg.connect(os.environ["DATABASE_URL"]) as conn, conn.cursor() as cur:
    cur.execute('TRUNCATE "Club", "Player", "Appearance", "Valuation", '
                '"Transfer" RESTART IDENTITY CASCADE')

    clubs = read("clubs")
    copy(cur, "Club", ["id", "name"],
         clubs[["club_id", "name"]].itertuples(index=False))

    copy(cur, "Player",
         ["datasetId", "fplId", "name", "birthDate", "position", "currentTeam"],
         players)
    cur.execute('SELECT "datasetId", id FROM "Player" WHERE "datasetId" IS NOT NULL')
    db_id = dict(cur.fetchall())

    a = read("appearances")
    a = a[a["player_id"].isin(wanted)]
    copy(cur, "Appearance",
         ["id", "playerId", "date", "competition", "clubId", "goals",
          "assists", "minutes", "yellowCards", "redCards"],
         ((r.appearance_id, db_id[r.player_id], r.date, r.competition_id,
           r.player_club_id, r.goals, r.assists, r.minutes_played,
           r.yellow_cards, r.red_cards) for r in a.itertuples()))

    v = read("player_valuations")
    v = v[v["player_id"].isin(wanted)].dropna(subset=["market_value_in_eur"])
    v = v.drop_duplicates(["player_id", "date"])
    copy(cur, "Valuation", ["playerId", "date", "valueEur"],
         ((db_id[r.player_id], r.date, whole(r.market_value_in_eur))
          for r in v.itertuples()))

    t = read("transfers")
    t = t[t["player_id"].isin(wanted)]
    copy(cur, "Transfer",
         ["playerId", "date", "fromClub", "toClub", "feeEur"],
         ((db_id[r.player_id], r.transfer_date, r.from_club_name,
           r.to_club_name, whole(r.transfer_fee)) for r in t.itertuples()))

print(f"Done: {len(players)} players, {len(a):,} appearances")