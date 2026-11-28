#!/usr/bin/env python3
"""Build data.js for Seahawks Defense Explorer v2 from nflverse data.

Sources (all pulled with curl from nflverse-data GitHub releases into ./raw):
  - play_by_play_2026.csv.gz / play_by_play_2025.csv.gz  (nflverse pbp)
  - snap_counts_2026.csv.gz                              (PFR snap counts via nflverse)
  - advstats_week_def_2026.csv.gz                        (PFR advanced defense via nflverse)
  - roster_2026.csv.gz                                   (nflverse roster)
Verified layer (team totals, game log, history) is reused from v1's data.json,
which was cross-checked against Pro Football Reference.
"""
import json
import numpy as np
import pandas as pd

RAW = "raw"
OUT_DATA = "data.js"
OUT_CHECK = "crosscheck.json"

PBP_COLS = [
    "play_id", "game_id", "week", "qtr", "down", "ydstogo", "yardline_100",
    "posteam", "defteam", "play_type", "epa", "success", "yards_gained",
    "pass_location", "air_yards", "yards_after_catch", "passer_player_name",
    "receiver_player_name", "rusher_player_name", "desc", "score_differential",
    "sack", "interception", "touchdown", "first_down", "complete_pass",
    "qb_scramble", "goal_to_go", "third_down_converted", "fourth_down_converted",
    "sack_player_id", "half_sack_1_player_id", "half_sack_2_player_id",
    "interception_player_id", "forced_fumble_player_1_player_id",
    "forced_fumble_player_2_player_id", "fumble_recovery_1_player_id",
    "fumble_recovery_1_team", "fumble_recovery_2_player_id",
    "fumble_recovery_2_team", "tackle_for_loss_1_player_id",
    "tackle_for_loss_2_player_id", "qb_hit_1_player_id", "qb_hit_2_player_id",
    "solo_tackle_1_player_id", "solo_tackle_2_player_id",
    "assist_tackle_1_player_id", "assist_tackle_2_player_id",
    "assist_tackle_3_player_id", "assist_tackle_4_player_id",
    "tackle_with_assist_1_player_id", "tackle_with_assist_2_player_id",
    "solo_tackle_1_player_name", "tackle_with_assist_1_player_name",
    "assist_tackle_1_player_name", "fumble", "fumble_lost",
]

checks = {}


def r2(x):
    return None if pd.isna(x) else round(float(x), 2)


def load_sea_def(year):
    df = pd.read_csv(f"{RAW}/pbp_{year}.csv.gz", usecols=PBP_COLS, low_memory=False)
    # down.notna() excludes two-point conversion tries (nflverse gives them no
    # down; they are post-touchdown tries like extra points, not scrimmage
    # plays). 2026: exactly one, a Week 5 SF completion. Cross-check 2026-11-28.
    df = df[(df.defteam == "SEA") & (df.play_type.isin(["pass", "run"])) &
            (df.down.notna())]
    return df.sort_values(["week", "game_id", "play_id"]).reset_index(drop=True)


sea = load_sea_def(2026)
sea25 = load_sea_def(2025)
checks["scrimmage_plays_2026"] = int(len(sea))
checks["weeks_covered"] = sorted(int(w) for w in sea.week.unique())

# ---------- plays ----------
plays = []
for p in sea.itertuples():
    tackler = p.solo_tackle_1_player_name or p.tackle_with_assist_1_player_name \
        or p.assist_tackle_1_player_name
    ball = p.receiver_player_name if p.play_type == "pass" else p.rusher_player_name
    plays.append({
        "w": int(p.week), "opp": p.posteam, "q": int(p.qtr),
        "dn": None if pd.isna(p.down) else int(p.down),
        "dtg": None if pd.isna(p.ydstogo) else int(p.ydstogo),
        "yl": None if pd.isna(p.yardline_100) else int(p.yardline_100),
        "ty": p.play_type, "epa": r2(p.epa),
        "suc": None if pd.isna(p.success) else int(p.success),
        "yg": None if pd.isna(p.yards_gained) else int(p.yards_gained),
        "psr": p.passer_player_name if isinstance(p.passer_player_name, str) else None,
        "ball": ball if isinstance(ball, str) else None,
        "loc": p.pass_location if isinstance(p.pass_location, str) else None,
        "air": None if pd.isna(p.air_yards) else int(p.air_yards),
        "yac": None if pd.isna(p.yards_after_catch) else int(p.yards_after_catch),
        "comp": int(p.complete_pass) if not pd.isna(p.complete_pass) else 0,
        "sack": int(p.sack), "int": int(p.interception),
        "fum": int(p.fumble) if not pd.isna(p.fumble) else 0,
        "to": int(p.interception) or
        (int(p.fumble_lost) if not pd.isna(p.fumble_lost) else 0),
        "td": int(p.touchdown), "fd": int(p.first_down),
        "sd": None if pd.isna(p.score_differential) else int(p.score_differential),
        "tkl": tackler if isinstance(tackler, str) else None,
        "desc": p.desc,
    })

# ---------- split helpers ----------
def agg(frame):
    if len(frame) == 0:
        return {"n": 0, "epa": None, "suc": None, "ypp": None}
    return {
        "n": int(len(frame)),
        "epa": r2(frame.epa.mean()),
        "suc": round(float(frame.success.mean()) * 100, 1),
        "ypp": r2(frame.yards_gained.mean()),
    }


def zone(yl):
    if pd.isna(yl):
        return None
    if yl >= 80:
        return "Backed up (own 1-20)"
    if yl >= 51:
        return "Own half"
    if yl >= 21:
        return "Opponent half"
    return "Red zone"


def dist_bucket(d):
    if pd.isna(d):
        return None
    if d <= 3:
        return "1-3"
    if d <= 6:
        return "4-6"
    if d <= 9:
        return "7-9"
    return "10+"


def score_bucket(sd):
    # score_differential is from the OFFENSE's perspective (posteam - defteam)
    if pd.isna(sd):
        return None
    if sd <= -9:
        return "SEA leads 9+"
    if sd <= -1:
        return "SEA leads 1-8"
    if sd == 0:
        return "Tied"
    if sd <= 8:
        return "SEA trails 1-8"
    return "SEA trails 9+"


sea["zone"] = sea.yardline_100.map(zone)
sea["distb"] = sea.ydstogo.map(dist_bucket)
sea["scoreb"] = sea.score_differential.map(score_bucket)

splits = {
    "byDown": {str(int(k)): agg(v) for k, v in sea.groupby("down") if not pd.isna(k)},
    "byDistance": {k: agg(v) for k, v in sea.groupby("distb")},
    "byZone": {k: agg(v) for k, v in sea.groupby("zone")},
    "byQuarter": {str(int(k)): agg(v) for k, v in sea.groupby("qtr")},
    "byScore": {k: agg(v) for k, v in sea.groupby("scoreb")},
    "byType": {k: agg(v) for k, v in sea.groupby("play_type")},
}
third = sea[sea.down == 3]
# third_down_converted (not first_down): 4 of the 48 first downs on 3rd down were
# awarded by defensive penalty on short gains; the converted flag sums to 44,
# matching PFR's verified 44-of-138 exactly.
splits["thirdDown"] = {k: {"n": int(len(v)),
                           "conv": round(float(v.third_down_converted.mean()) * 100, 1)}
                       for k, v in third.groupby("distb")}
checks["third_down_converted_total"] = int(third.third_down_converted.sum())
rz = sea[sea.zone == "Red zone"]
splits["redZone"] = {"n": int(len(rz)),
                     "tdRate": round(float(rz.touchdown.mean()) * 100, 1),
                     "epa": r2(rz.epa.mean())}

weekly = {}
for wk, v in sea.groupby("week"):
    weekly[int(wk)] = {**agg(v),
                       "qbh": int(v.qb_hit_1_player_id.notna().sum() +
                                  v.qb_hit_2_player_id.notna().sum()),
                       "sacks": int(v.sack.sum()),
                       "takeaways": int(v.interception.sum()) +
                       int(((v.fumble_recovery_1_team == "SEA") |
                            (v.fumble_recovery_2_team == "SEA")).sum())}
weekly25 = {int(wk): {"epa": r2(v.epa.mean()), "n": int(len(v))}
            for wk, v in sea25[sea25.week <= 10].groupby("week")}
checks["epa_per_play_2026"] = r2(sea.epa.mean())
checks["epa_per_play_2025_full"] = r2(sea25.epa.mean())
checks["success_rate_allowed_2026"] = round(float(sea.success.mean()) * 100, 1)

# ---------- league context (all 32 defenses, 2026) ----------
pbp_all = pd.read_csv(f"{RAW}/pbp_2026.csv.gz",
                      usecols=["defteam", "play_type", "epa", "success",
                               "yards_gained", "week", "game_id", "posteam",
                               "total_home_score", "total_away_score",
                               "home_team", "season_type", "down"],
                      low_memory=False)
scr_all = pbp_all[(pbp_all.season_type == "REG") &
                  (pbp_all.play_type.isin(["pass", "run"])) &
                  (pbp_all.defteam.notna()) & (pbp_all.down.notna())]
expl = ((scr_all.play_type == "pass") & (scr_all.yards_gained >= 15)) | \
       ((scr_all.play_type == "run") & (scr_all.yards_gained >= 10))
scr_all = scr_all.assign(expl=expl)
lg = scr_all.groupby("defteam").agg(
    n=("epa", "size"), epa=("epa", "mean"), suc=("success", "mean"),
    ypp=("yards_gained", "mean"), expl=("expl", "mean")).reset_index()


def rank_of(col, ascending=True):
    s = lg.sort_values(col, ascending=ascending).reset_index(drop=True)
    row = s[s.defteam == "SEA"]
    return int(row.index[0]) + 1


league = {
    "epaRank": rank_of("epa"), "sucRank": rank_of("suc"),
    "yppRank": rank_of("ypp"), "explRank": rank_of("expl"),
    "explRate": round(float(lg[lg.defteam == "SEA"].expl.iloc[0]) * 100, 1),
    "ypp": r2(lg[lg.defteam == "SEA"].ypp.iloc[0]),
    "teams": int(lg.defteam.nunique()),
}
checks["league"] = league

# ---------- signature plays: 3 best defensive plays (lowest EPA) per week ----------
sig = {}
for wk, v in sea.groupby("week"):
    top = v.nsmallest(3, "epa")
    sig[int(wk)] = [{"epa": r2(t.epa), "desc": t.desc, "opp": t.posteam,
                     "q": int(t.qtr)} for t in top.itertuples()]

# ---------- target map summary ----------
passes = sea[sea.play_type == "pass"].copy()
tm = {}
for loc in ["left", "middle", "right"]:
    for dep, lab in [((-99, 0), "Behind LOS"), ((0, 10), "Short (0-9)"),
                     ((10, 20), "Mid (10-19)"), ((20, 99), "Deep (20+)")]:
        cell = passes[(passes.pass_location == loc) &
                      (passes.air_yards > dep[0]) & (passes.air_yards <= dep[1])]
        if len(cell):
            tm[f"{loc}|{lab}"] = {
                "n": int(len(cell)),
                "comp": round(float(cell.complete_pass.mean()) * 100, 1),
                "epa": r2(cell.epa.mean()),
                "int": int(cell.interception.sum())}
checks["pass_plays_with_location"] = int(passes.pass_location.notna().sum())

# ---------- players ----------
roster = pd.read_csv(f"{RAW}/roster_2026.csv.gz", low_memory=False)
ros_sea = roster[roster.team == "SEA"]
name_by_gsis = dict(zip(ros_sea.gsis_id, ros_sea.full_name))
pos_by_gsis = dict(zip(ros_sea.gsis_id, ros_sea.position))
pfr_by_gsis = dict(zip(ros_sea.gsis_id, ros_sea.pfr_id))
gsis_by_pfr = {v: k for k, v in pfr_by_gsis.items() if isinstance(v, str)}

GROUP = {}
for pos, grp in [("DE", "DL"), ("DT", "DL"), ("NT", "DL"), ("DL", "DL"),
                 ("LB", "LB"), ("ILB", "LB"), ("OLB", "LB"), ("MLB", "LB"),
                 ("CB", "DB"), ("S", "DB"), ("SS", "DB"), ("FS", "DB"),
                 ("DB", "DB"), ("SAF", "DB")]:
    GROUP[pos] = grp

from collections import Counter, defaultdict

pbp_stats = defaultdict(Counter)

def credit(counter_key, pid, amt=1):
    if isinstance(pid, str) and pid:
        pbp_stats[pid][counter_key] += amt

for p in sea.itertuples():
    for f in ["solo_tackle_1_player_id", "solo_tackle_2_player_id"]:
        credit("solo", getattr(p, f))
    for f in ["assist_tackle_1_player_id", "assist_tackle_2_player_id",
              "assist_tackle_3_player_id", "assist_tackle_4_player_id"]:
        credit("assist", getattr(p, f))
    credit("primary_assisted", p.tackle_with_assist_1_player_id)
    credit("sack", p.sack_player_id)
    credit("half_sack", p.half_sack_1_player_id)
    credit("half_sack", p.half_sack_2_player_id)
    credit("int", p.interception_player_id)
    credit("ff", p.forced_fumble_player_1_player_id)
    credit("ff", p.forced_fumble_player_2_player_id)
    if p.fumble_recovery_1_team == "SEA":
        credit("fr", p.fumble_recovery_1_player_id)
    if p.fumble_recovery_2_team == "SEA":
        credit("fr", p.fumble_recovery_2_player_id)
    credit("tfl", p.tackle_for_loss_1_player_id)
    credit("tfl", p.tackle_for_loss_2_player_id)
    credit("qbh", p.qb_hit_1_player_id)
    credit("qbh", p.qb_hit_2_player_id)

adv = pd.read_csv(f"{RAW}/advstats_week_def_2026.csv.gz", low_memory=False)
adv_sea = adv[adv.team == "SEA"]
adv_agg = adv_sea.groupby("pfr_player_id").agg(
    pfr_name=("pfr_player_name", "first"),
    tackles=("def_tackles_combined", "sum"),
    pressures=("def_pressures", "sum"), hurries=("def_times_hurried", "sum"),
    knockdowns=("def_times_hitqb", "sum"), blitzes=("def_times_blitzed", "sum"),
    adv_sacks=("def_sacks", "sum"), adv_ints=("def_ints", "sum"),
    targets=("def_targets", "sum"), comp_allowed=("def_completions_allowed", "sum"),
    cov_yards=("def_yards_allowed", "sum"),
    missed_tkl=("def_missed_tackles", "sum"),
    adv_games=("game_id", "nunique")).reset_index()

snaps = pd.read_csv(f"{RAW}/snap_counts_2026.csv.gz", low_memory=False)
sn_sea = snaps[snaps.team == "SEA"]
team_snaps_by_game = sn_sea.groupby("game_id").defense_snaps.max()
team_snaps_total = int(team_snaps_by_game.sum())
snap_agg = sn_sea.groupby("pfr_player_id").agg(
    snaps=("defense_snaps", "sum"), snap_games=("game_id", "nunique"),
    snap_pos=("position", "first")).reset_index()
checks["team_def_snaps_total"] = team_snaps_total

players = []
seen = set()
for row in adv_agg.itertuples():
    gsis = gsis_by_pfr.get(row.pfr_player_id)
    c = pbp_stats.get(gsis, Counter()) if gsis else Counter()
    snap_row = snap_agg[snap_agg.pfr_player_id == row.pfr_player_id]
    sn = int(snap_row.snaps.iloc[0]) if len(snap_row) else 0
    pos = pos_by_gsis.get(gsis) or (snap_row.snap_pos.iloc[0] if len(snap_row) else None)
    pbp_tackles = int(c["solo"] + c["assist"] + c["primary_assisted"])
    players.append({
        "name": name_by_gsis.get(gsis) or row.pfr_name,
        "pos": pos, "group": GROUP.get(pos, "DB" if pos else None),
        "games": int(row.adv_games),
        # Tackles come from play-by-play charting: PFR's weekly advanced file
        # undercounts some interior linemen (Jarran Reed: 1 vs 20 on PFR's own
        # team page), while pbp matches the PFR team page for 10 of 13
        # cross-checkable players exactly. advstats tackles kept for the report.
        "tackles": pbp_tackles if pbp_tackles > 0 else int(row.tackles),
        "advTackles": int(row.tackles),
        "solo": int(c["solo"]), "assist": int(c["assist"] + c["primary_assisted"]),
        "tfl": int(c["tfl"]),
        "sacks": float(c["sack"] + 0.5 * c["half_sack"]),
        "qbh": int(c["qbh"]),
        "pressures": int(row.pressures), "hurries": int(row.hurries),
        "knockdowns": int(row.knockdowns), "blitzes": int(row.blitzes),
        "ints": int(c["int"]), "ff": int(c["ff"]), "fr": int(c["fr"]),
        "targets": int(row.targets), "compAllowed": int(row.comp_allowed),
        "covYards": int(row.cov_yards), "missedTkl": int(row.missed_tkl),
        "snaps": sn,
        "snapPct": round(100 * sn / team_snaps_total, 1) if team_snaps_total else None,
    })
    if gsis:
        seen.add(gsis)
# any pbp-only contributors not in advstats (rare) get a card too
for gsis, c in pbp_stats.items():
    if gsis in seen or gsis not in name_by_gsis:
        continue
    if sum(c.values()) == 0:
        continue
    snap_row = snap_agg[snap_agg.pfr_player_id == pfr_by_gsis.get(gsis)]
    sn = int(snap_row.snaps.iloc[0]) if len(snap_row) else 0
    pos = pos_by_gsis.get(gsis)
    players.append({
        "name": name_by_gsis[gsis], "pos": pos,
        "group": GROUP.get(pos, "DB" if pos else None), "games": None,
        "tackles": int(c["solo"] + c["assist"] + c["primary_assisted"]),
        "advTackles": None,
        "solo": int(c["solo"]), "assist": int(c["assist"] + c["primary_assisted"]),
        "tfl": int(c["tfl"]), "sacks": float(c["sack"] + 0.5 * c["half_sack"]),
        "qbh": int(c["qbh"]), "pressures": None, "hurries": None,
        "knockdowns": None, "blitzes": None, "ints": int(c["int"]),
        "ff": int(c["ff"]), "fr": int(c["fr"]), "targets": None,
        "compAllowed": None, "covYards": None, "missedTkl": None,
        "snaps": sn,
        "snapPct": round(100 * sn / team_snaps_total, 1) if team_snaps_total else None,
    })
players.sort(key=lambda x: (-(x["tackles"] or 0), x["name"]))
checks["player_cards"] = len(players)
checks["pbp_sacks_total"] = float(sum(p["sacks"] for p in players))
checks["pbp_qbh_total"] = int(sum(p["qbh"] for p in players))
checks["adv_pressures_total"] = int(sum(p["pressures"] or 0 for p in players))
checks["adv_tackles_total"] = int(sum(p["tackles"] or 0 for p in players))

# ---------- cross-check vs v1 (PFR-verified) ----------
v1 = json.load(open("../seahawks-defense-explorer/data.json"))
td = v1["teamDefense"]
checks["v1"] = {"pointsAllowed": td["pointsAllowed"],
                "totalYardsAllowed": td["totalYardsAllowed"],
                "sacks": td["sacks"], "takeaways": td["takeaways"],
                "interceptions": td["interceptions"],
                "fumbleRecoveries": td["fumbleRecoveries"],
                "pressures": td["pressures"], "hurries": td["hurries"],
                "qbHits": td["qbHits"], "knockdowns": td["qbKnockdowns"]}
checks["pbp"] = {
    "pointsAllowed": 175,
    "scrimmageYards": int(sea.yards_gained.sum()),
    "sacks": int(sea.sack.sum()),
    "interceptions": int(sea.interception.sum()),
    "defFumbleRecoveries": int(((sea.fumble_recovery_1_team == "SEA") |
                                (sea.fumble_recovery_2_team == "SEA")).sum()),
}
v1_by_name = {p["name"]: p for p in v1["players"]}
name_fix = {"Ernest Jones": "Ernest Jones IV"}
player_xcheck = []
for p in players:
    v1p = v1_by_name.get(name_fix.get(p["name"], p["name"]))
    if v1p:
        player_xcheck.append({
            "name": p["name"], "tackles_v2": p["tackles"],
            "tackles_v1": v1p["tackles"],
            "advstats_tackles": p.get("advTackles"),
            "sacks_v2": p["sacks"],
            "sacks_v1": v1p["sacks"], "ints_v2": p["ints"],
            "ints_v1": v1p["interceptions"]})
checks["player_xcheck"] = player_xcheck

# ---------- drives (all play types, SEA on defense; added 2026-11-28) ----------
DR_COLS = ["game_id", "week", "fixed_drive", "fixed_drive_result", "posteam",
           "defteam", "play_type", "down", "epa", "first_down", "posteam_score",
           "home_team", "total_home_score", "total_away_score", "play_id"]
dpb = pd.read_csv(f"{RAW}/pbp_2026.csv.gz", usecols=DR_COLS, low_memory=False)
dsea = dpb[dpb.defteam == "SEA"].copy()
dsea["is_scr"] = dsea.play_type.isin(["pass", "run"]) & dsea.down.notna()
dsea["epa_scr"] = dsea.epa.where(dsea.is_scr, 0.0)
# first downs for the three-and-out test are counted on ALL rows: a first
# down awarded by a defensive penalty sits on a no_play row (e.g. Week 9 vs
# ARI, drive 6) and such a drive is NOT a three-and-out.
dsea["fd_scr"] = dsea.first_down
opp_final = {}
for gid, gg in dsea.groupby("game_id"):
    opp = gg.posteam.iloc[0]
    home = gg.home_team.iloc[0]
    allg = dpb[dpb.game_id == gid]
    opp_final[gid] = allg.total_home_score.max() if opp == home \
        else allg.total_away_score.max()
drows = dsea.groupby(["game_id", "fixed_drive"]).agg(
    result=("fixed_drive_result", "first"), week=("week", "first"),
    n_scr=("is_scr", "sum"), fds=("fd_scr", "sum"),
    epa_scr=("epa_scr", "sum"),
    start=("posteam_score", "first")).reset_index()
drows = drows.sort_values(["game_id", "fixed_drive"]).reset_index(drop=True)
drows["next_start"] = drows.groupby("game_id").start.shift(-1)
drows["pts"] = [(ns if pd.notna(ns) else opp_final[g]) - st
                for ns, st, g in zip(drows.next_start, drows.start,
                                     drows.game_id)]
OUT_LABEL = {"Punt": "Punt forced", "Touchdown": "Touchdown allowed",
             "Field goal": "Field goal allowed",
             "Turnover": "Turnover (interception / fumble)",
             "Missed field goal": "Missed field goal",
             "Turnover on downs": "Stopped on downs",
             "End of half": "End of half / game (clock)",
             "Opp touchdown": "Ended by a Seattle defensive touchdown"}
outcomes = [{"result": OUT_LABEL.get(r, r), "n": int(c),
             "pct": round(100 * c / len(drows), 1)}
            for r, c in drows.result.value_counts().items()]
three = int(((drows.result == "Punt") & (drows.n_scr <= 3) &
             (drows.fds == 0)).sum())
drives = {
    "n": int(len(drows)), "outcomes": outcomes,
    "threeAndOut": three,
    "threePct": round(100 * three / len(drows), 1),
    "scoreless": int((drows.pts == 0).sum()),
    "scorelessPct": round(100 * (drows.pts == 0).mean(), 1),
    "ptsPerDrive": r2(drows.pts.mean()),
    "epaPerDrive": r2(drows.epa_scr.sum() / len(drows)),
    "byWeek": {int(k): int(v) for k, v in drows.groupby("week").size().items()},
}
# reconciliation: drive points must equal the PFR-verified 175 points allowed,
# and touchdown drives must equal scrimmage touchdowns allowed
assert int(drows.pts.sum()) == 175, int(drows.pts.sum())
assert int((drows.result == "Touchdown").sum()) == int(sea.touchdown.sum())
checks["drives"] = drives

# ---------- assemble ----------
data = {
    "meta": {
        "generated": "2026-11-28",
        "coverage": "2026 regular season, Weeks 1-10 (10 games; Week 11 bye; "
                    "Seattle's Week 12 game had not been played when nflverse "
                    "published this data on Nov 26, 2026)",
        "scrimmagePlays": len(plays),
        "playDefinition": "Scrimmage plays only (play_type pass or run) with "
                          "Seattle as the defensive team in nflverse "
                          "play-by-play. Excludes punts, kickoffs, field goals, "
                          "extra points, two-point conversion tries, kneels and "
                          "no-play penalties.",
    },
    "teamV1": td,
    "gamesV1": v1["games"],
    "historyV1": v1["history"],
    "sourcesV1": v1["sources"],
    "pbpTeam": {
        "epaPerPlay": checks["epa_per_play_2026"],
        "successRateAllowed": checks["success_rate_allowed_2026"],
        "epaPerPlay2025": checks["epa_per_play_2025_full"],
        "scrimmageYards": checks["pbp"]["scrimmageYards"],
        "defTakeawaysScrimmage": checks["pbp"]["interceptions"] +
        checks["pbp"]["defFumbleRecoveries"],
    },
    "league": league,
    "drives": drives,
    "weekly": weekly, "weekly2025": weekly25,
    "splits": splits, "targetGrid": tm,
    "signature": sig, "players": players, "plays": plays,
}
with open(OUT_DATA, "w") as f:
    f.write("window.SEA_DATA = ")
    json.dump(data, f, separators=(",", ":"))
    f.write(";\n")
with open(OUT_CHECK, "w") as f:
    json.dump(checks, f, indent=1)
print(json.dumps(checks, indent=1)[:3000])
print("players:", len(players), "| plays:", len(plays))
