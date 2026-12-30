import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor

STATS = ["games", "goals", "assists", "minutes_played", "yellow_cards", "red_cards"]
TEAM = ["team_games", "wins", "own_goals_for", "goals_against"]
CATEGORIES = ["position", "sub_position", "league"]
YEAR = pd.Timedelta(days=365)

def read(name, **options):
    return pd.read_csv(f"data/{name}.csv", low_memory=False, **options)

def running(table, key, cols):
    daily = table.groupby([key, "date"])[cols].sum()
    return daily.groupby(level=0).cumsum().reset_index().sort_values("date")

# The latest row in `table` strictly before each date
def before(frame, table, key, when):
    left = frame[[key]].assign(date=when.astype(table["date"].dtype))
    left = left.reset_index().sort_values("date")
    merged = pd.merge_asof(left, table, on="date", by=key,
                           allow_exact_matches=False)
    return merged.set_index("index").sort_index().drop(columns=[key, "date"])

apps = read("appearances", parse_dates=["date"])
apps["games"] = 1
totals = running(apps, "player_id", STATS)

vals = read("player_valuations", parse_dates=["date"])
vals = vals[vals["market_value_in_eur"] > 0].reset_index(drop=True)

now = before(vals, totals, "player_id", vals["date"]).fillna(0)
year1 = before(vals, totals, "player_id", vals["date"] - YEAR).fillna(0)
year2 = before(vals, totals, "player_id", vals["date"] - 2 * YEAR).fillna(0)

# Club and league from the player's last league match before the date
comps = read("competitions")
leagues = comps.loc[comps["type"] == "domestic_league", "competition_id"]
last = apps[apps["competition_id"].isin(leagues)]
last = last[["player_id", "date", "player_club_id", "competition_id"]]
last = last.sort_values("date").rename(
    columns={"player_club_id": "club", "competition_id": "league"})
where = before(vals, last, "player_id", vals["date"])
vals["club"] = where["club"].fillna(-1).astype("int64")
vals["league"] = where["league"]

# That club's results over the previous year
results = read("club_games").merge(
    read("games", parse_dates=["date"])[["game_id", "date"]], on="game_id")
results = results.rename(columns={"club_id": "club", "is_win": "wins",
    "own_goals": "own_goals_for", "opponent_goals": "goals_against"})
results["club"] = results["club"].astype("int64")
results["team_games"] = 1
club_totals = running(results, "club", TEAM)
team = (before(vals, club_totals, "club", vals["date"]).fillna(0)
        - before(vals, club_totals, "club", vals["date"] - YEAR).fillna(0))
team = team[TEAM].div(team["team_games"].where(team["team_games"] > 0), axis=0)
team = team.drop(columns="team_games")

last_year = now - year1
data = pd.concat([vals, last_year, (year1 - year2).add_prefix("previous_"),
                  now.add_prefix("career_"), team], axis=1)
players = read("players")[["player_id", "date_of_birth", "position",
                           "sub_position", "height_in_cm"]]
data = data.merge(players, on="player_id", how="left")
data["age"] = (data["date"] - pd.to_datetime(data["date_of_birth"])).dt.days / 365.25
data["year"] = data["date"].dt.year
data["goals_per_90"] = data["goals"] * 90 / data["minutes_played"].clip(lower=90)
data["assists_per_90"] = data["assists"] * 90 / data["minutes_played"].clip(lower=90)
data = data[(data["games"] >= 5) & data["age"].notna() & (data["year"] >= 2015)]

features = (["age", "year", "height_in_cm", "goals_per_90", "assists_per_90"]
            + STATS + ["previous_" + s for s in STATS]
            + ["career_" + s for s in STATS] + list(team.columns) + CATEGORIES)
X = data[features].copy()
X[CATEGORIES] = X[CATEGORIES].fillna("unknown").astype("category")
y = np.log(data["market_value_in_eur"])

train = data["date"] < "2024-07-01"
test = ~train
print(f"Train: {train.sum():,}  Test: {test.sum():,}")

model = HistGradientBoostingRegressor(
    categorical_features="from_dtype", max_iter=800,
    learning_rate=0.03, random_state=1)
model.fit(X[train], y[train])
predicted = np.exp(model.predict(X[test]))
actual = np.exp(y[test])
error = np.abs(predicted - actual)
print(f"Improved model: average error €{error.mean() / 1e6:.2f}m, "
      f"median error {np.median(error / actual) * 100:.0f}%")
joblib.dump({"model": model, "features": features}, "data/value_model.joblib")

import os
import psycopg
from dotenv import load_dotenv

# Each player's most recent estimate from the 2025/26 season onwards
latest = data[data["date"] >= "2025-07-01"].sort_values("date")
latest = latest.groupby("player_id").tail(1)
estimates = np.exp(model.predict(X.loc[latest.index]))

load_dotenv("../backend/.env")
with psycopg.connect(os.environ["DATABASE_URL"]) as conn, conn.cursor() as cur:
    cur.execute('SELECT "datasetId", id FROM "Player" WHERE "datasetId" IS NOT NULL')
    ids = dict(cur.fetchall())
    rows = [(ids[p], d, int(e), int(v)) for p, d, e, v in zip(
        latest["player_id"].tolist(), latest["date"].dt.date,
        estimates.tolist(), latest["market_value_in_eur"].tolist()) if p in ids]
    cur.execute('DELETE FROM "Prediction"')
    cur.executemany('INSERT INTO "Prediction" ("playerId", date, "estimateEur", '
                    '"listedEur") VALUES (%s, %s, %s, %s)', rows)
print(f"Saved {len(rows)} estimates")