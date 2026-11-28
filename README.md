# Seahawks Defense Explorer v3 — Every Snap, Charted, Game by Game

An interactive, open-source web app for exploring the **2026 Seattle Seahawks defense** —
built for the poidh bounty [base/1569](https://poidh.xyz/base/bounty/1569), "Build a 2026
Seahawks defense data explorer." Version 3 keeps everything v2 had — the full
play-by-play layer on top of v1's Pro Football Reference–verified team totals — and adds
the **Game Tape**: a per-game, snap-by-snap film view of all 10 games.

**Live app:** https://muiz270899.github.io/seahawks-defense-explorer-v3/

## What it does

- **Game Tape (new in v3)** — pick any of the 10 games and see Seattle's defensive snaps
  in game order as a per-snap defensive-EPA chart (positive = good for the defense).
  Click any snap to inspect it: quarter, clock, down & distance, field position, the
  official play description and its EPA. Each game header shows the final score, snap
  count, total defensive EPA, and one-click jumps to the game's biggest stop and
  biggest loss.
- **Headline tiles** — points allowed per game (17.5, NFL #4), yards allowed per game
  (236.1, NFL #1), sacks (27) and takeaways (13) from Pro Football Reference, next to
  play-by-play metrics computed across all 32 defenses: defensive EPA/play (−0.08, #4),
  offensive success rate allowed (38.2%, **#1**), yards allowed per play (4.05, **#1**),
  explosive-play rate allowed (8.0%, **#1**).
- **Play explorer** — all **584 defensive scrimmage plays** (Weeks 1–10), searchable by
  the official play description and filterable by game, down, quarter, field zone, score
  situation, play type and event (sacks, interceptions, takeaways, goal-line stands),
  each with its EPA.
- **Drive outcomes** — all **112 opponent drives**: 70.5% ended scoreless, 34
  three-and-outs forced, 1.56 points allowed per drive, −0.42 defensive EPA per
  drive; the drive points reconcile exactly with the 175 points allowed.
- **Target map** — all 306 pass attempts with a recorded target location, plotted by
  direction (left / middle / right) and air yards, color-coded by result, plus a
  location × depth grid with completion % and EPA.
- **Situational splits** — EPA/play and success rate allowed by down, distance, field
  zone, quarter, score situation and play type; third-down conversions by distance;
  red-zone summary. Fourth down (12 of 14 converted against Seattle) is shown as-is.
- **Pressure & pass rush** — sacks and QB hits by game, and PFR charting for pressures
  (108), hurries, knockdowns and blitzes, with a pressure-leaders table.
- **Player cards** — 25 defenders with tackles, solo/assists, TFL, sacks, QB hits,
  pressures, hurries, knockdowns, blitzes, interceptions, forced fumbles, fumble
  recoveries, coverage targets/completions allowed, missed tackles and snap share.
  Sortable, filterable by position group.
- **Signature plays** — the three most valuable defensive plays (by EPA) of every game.
- **Game log & Then & Now** — the verified game-by-game record, and the 2026 defense
  compared with 2025 and the 2013 "Legion of Boom" on per-game rates.

## Data

Coverage: **2026 regular season, Weeks 1–10** (10 games, record 6–4; Week 11 was
Seattle's bye, and Seattle's Week 12 game had not been played when nflverse published
the data on Nov 26, 2026). Everything regenerates from `process_data.py`.

Primary sources:

- [nflverse play-by-play 2026 & 2025](https://github.com/nflverse/nflverse-data/releases/tag/pbp) — every play, EPA, target location, air yards, sacks, hits, tackles
- [PFR advanced defensive stats (weekly) via nflverse](https://github.com/nflverse/nflverse-data/releases/tag/pfr_advstats) — pressures, hurries, knockdowns, blitzes, coverage
- [PFR snap counts via nflverse](https://github.com/nflverse/nflverse-data/releases/tag/snap_counts) — defensive snaps and snap share
- [nflverse rosters 2026](https://github.com/nflverse/nflverse-data/releases/tag/rosters) — player names and positions
- [Pro Football Reference — 2026 Seattle Seahawks](https://www.pro-football-reference.com/teams/sea/2026.htm) and the [2026 NFL Opposition & Defensive Statistics](https://www.pro-football-reference.com/years/2026/opp.htm) — the verified team totals, game log and historical comparison carried over from v1

### Definitions and cross-checks (the short version)

A "defensive snap" here is a scrimmage play (pass or run) with Seattle as the defensive
team in nflverse play-by-play: **584 plays**. PFR counts 590 plays faced because it also
charges the defense for penalty-nullified plays, two-point conversion tries and a few
other snaps; both numbers are shown rather than blended.

Cross-checked against the PFR-verified v1 totals: points allowed **175 — exact**;
sacks **27 — exact** (team and every cross-checkable player); interceptions **8 — exact**;
third-down conversions **44 of 138 — exact**. Known, documented differences: play-by-play
yardage sums to 2,367 vs PFR's 2,361 (6 yards, 0.3%, on a few fumble/lateral plays);
2 of PFR's 13 takeaways were special-teams muffed-punt recoveries (Weeks 4–5), not
defensive snaps; the weekly PFR pressure file sums to 109 vs 108 on PFR's team page;
tackles for Julian Love (42 vs 43) and Nehemiah Pritchett (14 vs 17) differ slightly
between charting sources. Tackles are taken from play-by-play because PFR's weekly
advanced file undercounts some interior linemen badly (Jarran Reed: 1 there vs 20 on
PFR's own team page); it is used only for pressures and coverage. FTN-only charting
(e.g. men-in-the-box) is not shown — no open source contains it, and nothing on the
page is estimated or invented. Full detail is in the app's Sources & Method section
and in `crosscheck.json`.

## Run it

No build step and no dependencies — vanilla HTML/CSS/JS with hand-drawn SVG charts.
The data ships as `data.js`, so the page works from `file://` as well as any static host.

- **Simplest:** open `index.html` in a browser.
- **Or serve it:** `python3 -m http.server` in this folder, then visit
  `http://localhost:8000`.
- **Rebuild the data:** download the five nflverse files listed in `process_data.py`
  into `raw/` with curl, then run `python3 process_data.py` (needs pandas).

## License

MIT — see below. Not affiliated with the Seattle Seahawks or the NFL. Statistics are
factual data compiled from the sources above.

```
MIT License

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
