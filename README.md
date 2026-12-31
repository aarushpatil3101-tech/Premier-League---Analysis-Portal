# PL Analysis Portal

![CI](https://github.com/aarushpatil3101-tech/Premier-League---Analysis-Portal/actions/workflows/ci.yml/badge.svg)

A full stack app for Premier League player and squad analysis, with machine learning value estimates and live form-based values.

**Live site:** https://premier-league-analysis-portal.vercel.app

The free backend sleeps when idle, so the first load can take about a minute.

![Home page](docs/home.png)
![Player page](docs/player.png)

## Features

- Player search with career stats, transfers and this season’s figures
- Estimated market value for 523 players, compared with the listed value
- Players the model rates well above or below their listing
- Squad value, average age and most valuable players for all 20 clubs
- Live form values for the biggest risers and fallers, on a 3D pitch
- Accounts with a personal watchlist

## Architecture

```mermaid
flowchart LR
  B[React app on Vercel] -->|/api| A[Express API on Render]
  A --> D[(PostgreSQL on Neon)]
  A -->|cached 60 s| F[Fantasy Premier League API]
  K[Historical dataset] --> P[Python scripts, run locally]
  P --> D
```

**Stack:** React, TypeScript, Vite, three.js, GSAP, Node.js, Express, Prisma, PostgreSQL, Python, pandas, scikit-learn, Vitest, GitHub Actions.

## The valuation model

A gradient boosting model predicts listed market value from age, position, height, league, recent and career performance, and team results.

It was trained on 137,500 valuations from 2015 to June 2024 and tested on 32,082 valuations from July 2024 onwards.

| Model | Average error | Median error |
|---|---|---|
| Linear benchmark (earlier, smaller feature set) | €5.56m | 68% |
| Gradient boosting (current) | €2.43m | 34% |

## Live form value

The listed value moves by 3% for each point of difference between a player’s form and his position’s average, limited to 15% either way. Gameweek points are blended in once he has played. It is an indicator, not a market price.

## Security

Passwords are hashed with bcrypt. Logins use a signed token in an HTTP-only cookie, and repeated attempts on one email are rate limited.

## Known limits

- The model often undervalues young players.
- The later test period also guided feature changes, so the reported error may be slightly optimistic.
- The live formula’s settings have not been validated against real price changes.
- Historical data stops in mid-2026, and some players are unmatched.

## Run it locally

You need Node.js, Python, a PostgreSQL database and the [player-scores dataset](https://www.kaggle.com/datasets/davidcariboo/player-scores), unzipped into `model/data/`.

Create `backend/.env`:

```
DATABASE_URL="your-postgresql-connection-string"
JWT_SECRET="a-long-random-string"
```

Set up the backend:

```bash
cd backend
npm install
npx prisma migrate deploy
npx prisma generate
```

Load the data and train the model (Windows commands):

```bash
cd ../model
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
python match.py
python load.py
python train.py
```

`load.py` rebuilds the player tables and clears watchlists.

Start the app in two terminals:

```bash
cd backend && npm run dev
cd frontend && npm install && npm run dev
```

Run the tests with `npm test` inside `backend`.

## Credits

Historical data: [transfermarkt-datasets](https://github.com/dcaribou/transfermarkt-datasets), sourced from Transfermarkt. Current season data: the unofficial Fantasy Premier League API.

This is a non-commercial portfolio project, not affiliated with the Premier League, Transfermarkt or any club.
