import json
import unicodedata
from difflib import SequenceMatcher
from urllib.request import Request, urlopen
import pandas as pd

def words(text):
    text = unicodedata.normalize("NFKD", str(text))
    text = text.encode("ascii", "ignore").decode()
    return set(text.lower().replace("-", " ").replace("'", "").split())

def similarity(a, b):
    return SequenceMatcher(None, " ".join(sorted(a)), " ".join(sorted(b))).ratio()

url = "https://fantasy.premierleague.com/api/bootstrap-static/"
request = Request(url, headers={"User-Agent": "Mozilla/5.0"})
with urlopen(request) as response:
    fpl = json.load(response)

players = pd.read_csv("data/players.csv", low_memory=False)
players["dob"] = players["date_of_birth"].astype(str).str[:10]
players["words"] = players["name"].apply(words)

matched, unmatched = [], []
for p in fpl["elements"]:
    name = f"{p['first_name']} {p['second_name']}"
    target = words(name)
    player_id, method = None, None

    # 1. Same birth date, closest name
    group = players[players["dob"] == p.get("birth_date")]
    scores = sorted(
        ((len(target & r.words), similarity(target, r.words), r.player_id)
         for r in group.itertuples()),
        reverse=True,
    )
    if scores:
        shared, ratio, pid = scores[0]
        tie = len(scores) > 1 and scores[1][:2] == scores[0][:2]
        if not tie and (shared or ratio >= 0.75):
            player_id, method = pid, "birth date"

    # 2. No match yet: a single recent player with this name
    if player_id is None:
        recent = players[players["last_season"] >= 2024]
        same = recent[recent["words"].apply(
            lambda w: w == target or (len(w) >= 2 and w <= target))]
        if len(same) == 1:
            player_id, method = same.iloc[0]["player_id"], "name only"

    if player_id is None:
        unmatched.append(f"{name} ({p.get('birth_date')})")
    else:
        found = players.loc[players["player_id"] == player_id, "name"].iloc[0]
        matched.append({"fpl_id": p["id"], "player_id": player_id,
                        "name": name, "dataset_name": found, "method": method})
dobs = {p["id"]: p.get("birth_date") for p in fpl["elements"]}
data_dobs = dict(zip(players["player_id"], players["dob"]))
matched = [m for m in matched
           if m["method"] != "name only" or dobs[m["fpl_id"]] is None
           or abs((pd.Timestamp(dobs[m["fpl_id"]])
                   - pd.Timestamp(data_dobs[m["player_id"]])).days) <= 31]
result = pd.DataFrame(matched)
result.to_csv("data/player_map.csv", index=False)
print(f"Matched: {len(matched)}  Unmatched: {len(unmatched)}")
print("Duplicate matches:", result["player_id"].duplicated().sum())
print("\nCheck these name-only matches:")
print(result[result["method"] == "name only"][["name", "dataset_name"]].to_string(index=False))
print("\nStill unmatched:")
print("\n".join(unmatched))


print("\nBirth date check:")
fpl_dob = {p["id"]: p.get("birth_date") for p in fpl["elements"]}
for r in result[result["method"] == "name only"].itertuples():
    data_dob = players.loc[players["player_id"] == r.player_id, "dob"].iloc[0]
    print(f"{r.name} | FPL {fpl_dob[r.fpl_id]} | dataset {data_dob}")