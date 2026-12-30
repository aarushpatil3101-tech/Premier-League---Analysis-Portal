import { Tile } from "./ui";

export default function Method() {
  return (
    <div className="grid">
      <Tile className="w12">
        <h2>How it works</h2>
        <p>Where the numbers come from, and how far to trust them.</p>
      </Tile>
      <Tile className="w6">
        <h3>Model estimate</h3>
        <p>A gradient boosting model estimates a player’s listed market value from age, position, height, league, recent and career performance, and his team’s results.</p>
        <p>It learned from 137,500 valuations between 2015 and mid-2024, and was tested on 32,082 later ones. The average error was €2.43m and the median error 34%.</p>
      </Tile>
      <Tile className="w6">
        <h3>Live form value</h3>
        <p>This starts from the listed value. A player’s recent Fantasy Premier League form is compared with others in his position, with current gameweek points added once he has played.</p>
        <p>Each point of difference moves the value by 3%, up to 15% either way. It is a form indicator, not a market price.</p>
      </Tile>
      <Tile className="w6">
        <h3>Known limits</h3>
        <p>The model often undervalues young players, whose prices reflect potential. It cannot see injuries, contracts, reputation or commercial appeal.</p>
        <p>The 3% and 15% figures are chosen settings that have not been tested against real price changes. Some players could not be matched to historical data.</p>
      </Tile>
      <Tile className="w6">
        <h3>Data sources</h3>
        <p>Historical data comes from Transfermarkt through the open transfermarkt-datasets project, with valuations up to June 2026. Current squads and live points come from the unofficial Fantasy Premier League API.</p>
        <p>This is a non-commercial student portfolio project, not affiliated with the Premier League, Transfermarkt or any club.</p>
      </Tile>
    </div>
  );
}
