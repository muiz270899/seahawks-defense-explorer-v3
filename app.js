"use strict";
const D = window.SEA_DATA;
const $ = s => document.querySelector(s);
const fmt = (x, d = 2) => (x === null || x === undefined) ? "—" : Number(x).toFixed(d);
const epaCls = v => v === null ? "" : (v <= 0 ? "epa-good" : "epa-bad");
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));

/* ---------- headline tiles ---------- */
(function tiles() {
  const t = D.teamV1, L = D.league, P = D.pbpTeam;
  const tiles = [
    { big: fmt(t.pointsAllowedPerGame, 1), lab: "Points allowed / game", rk: `NFL rank #${t.pointsAllowedRank}`, src: "PFR" },
    { big: fmt(t.yardsAllowedPerGame, 1), lab: "Yards allowed / game", rk: `NFL rank #${t.yardsAllowedRank}`, src: "PFR", g: 1 },
    { big: fmt(P.epaPerPlay), lab: "Defensive EPA / play", rk: `#${L.epaRank} of ${L.teams} defenses`, src: "nflverse", g: 1 },
    { big: fmt(P.successRateAllowed, 1) + "%", lab: "Offensive success rate allowed", rk: `#${L.sucRank} of ${L.teams} — fewest`, src: "nflverse", g: 1 },
    { big: fmt(L.ypp), lab: "Yards allowed / play", rk: `#${L.yppRank} of ${L.teams} — fewest`, src: "nflverse", g: 1 },
    { big: fmt(L.explRate, 1) + "%", lab: "Explosive plays allowed (15+ pass / 10+ run)", rk: `#${L.explRank} of ${L.teams} — fewest`, src: "nflverse", g: 1 },
    { big: t.sacks, lab: "Sacks", rk: `Rank ${t.sacksRank}`, src: "PFR" },
    { big: t.takeaways, lab: "Takeaways (13 = 11 on defense + 2 on special teams)", rk: `${t.interceptions} INT · ${t.fumbleRecoveries} FR`, src: "PFR" },
    { big: t.pressures, lab: "Pressures (30.2% pressure rate)", rk: `${t.hurries} hurries · ${t.qbHits} QB hits`, src: "PFR" },
    { big: fmt(t.passYardsAllowedNetPerGame, 1), lab: "Net pass yards allowed / game", rk: `NFL rank #${t.passYardsAllowedRank}`, src: "PFR" },
  ];
  $("#tiles").innerHTML = tiles.map(x =>
    `<div class="tile${x.g ? " g" : ""}"><div class="big">${x.big}</div>
     <div class="lab">${x.lab}</div><div class="rk">${x.rk}</div>
     <div class="src">${x.src}</div></div>`).join("");
  $("#coverageNote").textContent = D.meta.coverage + ".";
})();

/* ---------- weekly EPA chart ---------- */
(function epaChart() {
  const W = 720, H = 250, PL = 44, PR = 10, PT = 14, PB = 28;
  const weeks = Object.keys(D.weekly).map(Number).sort((a, b) => a - b);
  const vals = weeks.flatMap(w => [D.weekly[w].epa, D.weekly2025[w]?.epa ?? 0]);
  const lo = Math.min(-0.6, ...vals), hi = Math.max(0.6, ...vals);
  const X = w => PL + (w - 1) / 9 * (W - PL - PR);
  const Y = v => PT + (hi - v) / (hi - lo) * (H - PT - PB);
  const line = (get, color) => {
    const pts = weeks.filter(w => get(w) !== null && get(w) !== undefined)
      .map(w => `${X(w)},${Y(get(w))}`).join(" ");
    const dots = weeks.filter(w => get(w) !== null && get(w) !== undefined)
      .map(w => `<circle cx="${X(w)}" cy="${Y(get(w))}" r="3.5" fill="${color}"/>`).join("");
    return `<polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2.5"/>${dots}`;
  };
  let grid = "";
  for (let v = -0.5; v <= 0.51; v += 0.25) {
    grid += `<line x1="${PL}" x2="${W - PR}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e3eaf0"/>
      <text x="${PL - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="11" fill="#5a6b7a">${v.toFixed(2)}</text>`;
  }
  grid += `<line x1="${PL}" x2="${W - PR}" y1="${Y(0)}" y2="${Y(0)}" stroke="#9fb0c1" stroke-dasharray="5 4"/>`;
  weeks.forEach(w => { grid += `<text x="${X(w)}" y="${H - 8}" text-anchor="middle" font-size="11" fill="#5a6b7a">W${w}</text>`; });
  $("#epaChart").innerHTML =
    `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Weekly defensive EPA trend">${grid}
     ${line(w => D.weekly2025[w]?.epa, "#2f7fd0")}${line(w => D.weekly[w].epa, "#69be28")}</svg>`;
  const rows = weeks.map(w => {
    const a = D.weekly[w], b = D.weekly2025[w];
    return `<tr><td>Week ${w}</td><td>vs ${esc(D.gamesV1[w - 1]?.opponent ?? "")}</td>
      <td class="${epaCls(a.epa)}">${fmt(a.epa)}</td><td>${b ? fmt(b.epa) : "—"}</td>
      <td>${a.n}</td><td>${a.sacks}</td><td>${a.takeaways}</td></tr>`;
  }).join("");
  $("#epaTable").innerHTML = `<div class="tablewrap"><table>
    <thead><tr><th>Week</th><th>Opponent</th><th>EPA/play 2026</th><th>EPA/play 2025</th>
    <th>Plays</th><th>Sacks</th><th>Takeaways*</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="note">*Takeaways on scrimmage plays only (interceptions + defensive fumble recoveries).</p>`;
})();

/* ---------- situational splits ---------- */
(function splits() {
  const S = D.splits;
  const bar = (epa) => {
    if (epa === null) return "";
    const w = Math.min(100, Math.abs(epa) / 1.6 * 100);
    return `<span class="barwrap"><span class="bar${epa > 0 ? " bad" : ""}" style="width:${w.toFixed(0)}px"></span></span>`;
  };
  const table = (title, obj, order) => {
    const keys = order || Object.keys(obj);
    const rows = keys.filter(k => obj[k]).map(k => {
      const v = obj[k];
      return `<tr><td>${k}</td><td>${v.n}</td><td>${bar(v.epa)}</td>
        <td class="${epaCls(v.epa)}">${fmt(v.epa)}</td><td>${fmt(v.suc, 1)}%</td><td>${fmt(v.ypp)}</td></tr>`;
    }).join("");
    return `<div class="card"><h3>${title}</h3><div class="tablewrap"><table>
      <thead><tr><th></th><th>Plays</th><th></th><th>EPA/pl</th><th>Succ%</th><th>Yds/pl</th></tr></thead>
      <tbody>${rows}</tbody></table></div></div>`;
  };
  const td3 = S.thirdDown;
  const tdRows = ["1-3", "4-6", "7-9", "10+"].filter(k => td3[k]).map(k =>
    `<tr><td>${k} yards to go</td><td>${td3[k].n}</td><td>${fmt(td3[k].conv, 1)}%</td></tr>`).join("");
  const html = [
    table("By down", S.byDown, ["1", "2", "3", "4"]),
    table("By distance", S.byDistance, ["1-3", "4-6", "7-9", "10+"]),
    table("By field zone", S.byZone, ["Backed up (own 1-20)", "Own half", "Opponent half", "Red zone"]),
    table("By quarter", S.byQuarter, ["1", "2", "3", "4", "5"]),
    table("By score situation", S.byScore, ["SEA leads 9+", "SEA leads 1-8", "Tied", "SEA trails 1-8", "SEA trails 9+"]),
    table("Pass vs run", S.byType, ["pass", "run"]),
    `<div class="card"><h3>Third-down conversions allowed</h3><div class="tablewrap"><table>
       <thead><tr><th>Distance</th><th>Attempts</th><th>Converted</th></tr></thead>
       <tbody>${tdRows}</tbody></table></div>
       <p class="note">Overall: ${Object.values(td3).reduce((a, v) => a + Math.round(v.n * v.conv / 100), 0)}
       of ${Object.values(td3).reduce((a, v) => a + v.n, 0)} converted — 31.9%, matching PFR exactly.
       (Four more 3rd-down first downs came from defensive penalties on short gains, not conversions.)
       EPA/play on 3rd down: ${fmt(S.byDown["3"].epa)} — the defense's best down.</p></div>`,
    `<div class="card"><h3>Red zone</h3>
       <p style="font-size:15px;margin:4px 0">${S.redZone.n} plays inside the 20 ·
       touchdowns on <strong>${fmt(S.redZone.tdRate, 1)}%</strong> of them ·
       EPA/play <strong class="${epaCls(S.redZone.epa)}">${fmt(S.redZone.epa)}</strong>.</p>
       <p class="note">PFR's red-zone count (23 opponent trips, 69.6% TD) is trip-based;
       the figure here is per play. Fourth down is the real leak:
       offenses converted 12 of 14 tries (PFR) and averaged ${fmt(S.byDown["4"].epa)} EPA/play.</p></div>`,
  ].join("");
  $("#splits").innerHTML = html;
})();

/* ---------- target map ---------- */
const targetPlays = D.plays.filter(p => p.ty === "pass" && p.loc && p.air !== null);
function drawTarget(mode) {
  const W = 720, laneH = 74, PT = 26, H = PT + laneH * 3 + 30;
  const PL = 56, PR = 14, minA = -10, maxA = 55;
  const X = a => PL + (a - minA) / (maxA - minA) * (W - PL - PR);
  const lanes = { left: 0, middle: 1, right: 2 };
  const keep = p => mode === "all" ? true : mode === "comp" ? p.comp === 1 :
    mode === "inc" ? (p.comp === 0 && p.int === 0) : p.int === 1;
  let s = `<line x1="${X(0)}" x2="${X(0)}" y1="${PT - 8}" y2="${PT + laneH * 3}" stroke="#002244" stroke-width="2"/>
    <text x="${X(0)}" y="${PT - 12}" text-anchor="middle" font-size="11" fill="#002244" font-weight="700">LINE OF SCRIMMAGE</text>
    <line x1="${X(20)}" x2="${X(20)}" y1="${PT - 8}" y2="${PT + laneH * 3}" stroke="#c3ced8" stroke-dasharray="4 4"/>
    <text x="${X(20)}" y="${PT + laneH * 3 + 18}" text-anchor="middle" font-size="11" fill="#5a6b7a">20+ (deep)</text>
    <text x="${X(-5)}" y="${PT + laneH * 3 + 18}" text-anchor="middle" font-size="11" fill="#5a6b7a">behind LOS</text>`;
  for (const [lab, i] of Object.entries(lanes)) {
    const y = PT + i * laneH;
    s += `<rect x="${PL - 46}" y="${y}" width="${W - PL - PR + 46}" height="${laneH - 10}" fill="${i % 2 ? "#f7fafc" : "#eef4f8"}"/>
      <text x="${PL - 40}" y="${y + laneH / 2}" font-size="13" font-weight="700" fill="#002244">${lab.toUpperCase()}</text>`;
  }
  targetPlays.forEach((p, idx) => {
    if (!keep(p)) return;
    const jx = ((idx * 37) % 13) - 6, jy = ((idx * 53) % 44) - 22;
    const cx = X(Math.max(minA, Math.min(maxA, p.air))) + jx * 0.4;
    const cy = PT + lanes[p.loc] * laneH + laneH / 2 - 5 + jy * 0.8;
    if (p.int) s += `<circle cx="${cx}" cy="${cy}" r="6" fill="#69be28" stroke="#0d5c28" stroke-width="2"><title>INT — ${esc(p.desc)}</title></circle>`;
    else if (p.comp) s += `<circle cx="${cx}" cy="${cy}" r="4" fill="#e0674f" fill-opacity="0.75"><title>Complete, ${p.yg} yds — ${esc(p.desc)}</title></circle>`;
    else s += `<circle cx="${cx}" cy="${cy}" r="4" fill="#8fa9bf" fill-opacity="0.65"><title>Incomplete — ${esc(p.desc)}</title></circle>`;
  });
  const n = targetPlays.filter(keep).length;
  $("#targetMap").innerHTML =
    `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Pass target map">${s}</svg>
     <p class="note">${n} throws shown. <span style="color:#e0674f">&#9679;</span> completion
     <span style="color:#8fa9bf">&#9679;</span> incompletion
     <span style="color:#69be28">&#9679;</span> interception. Hover a dot for the play.</p>`;
}
drawTarget("all");
$("#targetBtns").addEventListener("click", e => {
  if (e.target.tagName !== "BUTTON") return;
  document.querySelectorAll("#targetBtns button").forEach(b => b.classList.toggle("on", b === e.target));
  drawTarget(e.target.dataset.t);
});
(function targetGrid() {
  const depths = ["Behind LOS", "Short (0-9)", "Mid (10-19)", "Deep (20+)"];
  const locs = ["left", "middle", "right"];
  const rows = depths.map(d => {
    const cells = locs.map(l => {
      const c = D.targetGrid[`${l}|${d}`];
      return c ? `<td>${c.n} att · ${fmt(c.comp, 1)}% · <span class="${epaCls(c.epa)}">${fmt(c.epa)}</span>${c.int ? ` · ${c.int} INT` : ""}</td>` : "<td>—</td>";
    }).join("");
    return `<tr><td>${d}</td>${cells}</tr>`;
  }).join("");
  $("#targetGrid").innerHTML = `<div class="tablewrap"><table>
    <thead><tr><th>Depth (air yards)</th><th>Left</th><th>Middle</th><th>Right</th></tr></thead>
    <tbody>${rows}</tbody></table></div>
    <p class="note">Attempts · completion % · defensive EPA/play, by target location and depth.</p>`;
})();

/* ---------- pressure & pass rush ---------- */
(function rush() {
  const weeks = Object.keys(D.weekly).map(Number).sort((a, b) => a - b);
  const W = 720, H = 220, PL = 36, PB = 26, PT = 12;
  const maxV = Math.max(...weeks.flatMap(w => [D.weekly[w].sacks, D.weekly[w].qbh]));
  const bw = (W - PL - 10) / weeks.length;
  const Y = v => H - PB - (v / (maxV + 1)) * (H - PT - PB);
  let s = "";
  weeks.forEach((w, i) => {
    const x = PL + i * bw, a = D.weekly[w];
    s += `<rect x="${x + 6}" y="${Y(a.sacks)}" width="${bw / 2 - 8}" height="${H - PB - Y(a.sacks)}" fill="#002244"/>
      <rect x="${x + bw / 2}" y="${Y(a.qbh)}" width="${bw / 2 - 8}" height="${H - PB - Y(a.qbh)}" fill="#69be28"/>
      <text x="${x + bw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="#5a6b7a">W${w} vs ${esc(a.opp ?? D.gamesV1[w - 1]?.short ?? "")}</text>
      <text x="${x + bw / 4 + 2}" y="${Y(a.sacks) - 4}" text-anchor="middle" font-size="11" font-weight="700" fill="#002244">${a.sacks}</text>
      <text x="${x + 3 * bw / 4 - 2}" y="${Y(a.qbh) - 4}" text-anchor="middle" font-size="11" font-weight="700" fill="#4c8a1d">${a.qbh}</text>`;
  });
  $("#rushChart").innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Sacks and QB hits by week">${s}</svg>
    <div class="legend"><span class="sw" style="background:#002244"></span> Sacks &nbsp; <span class="sw sw26"></span> QB hits (play-by-play charting; a sack also counts as a QB hit in PFR's totals)</div>`;
  const rows = [...D.players].filter(p => p.pressures !== null)
    .sort((a, b) => b.pressures - a.pressures).slice(0, 12)
    .map(p => `<tr><td>${esc(p.name)}</td><td>${esc(p.pos)}</td><td>${p.pressures}</td>
      <td>${p.hurries}</td><td>${p.knockdowns}</td><td>${p.blitzes}</td><td>${fmt(p.sacks, 1)}</td></tr>`).join("");
  $("#pressureTable").innerHTML = `<div class="tablewrap"><table>
    <thead><tr><th>Player</th><th>Pos</th><th>Pressures</th><th>Hurries</th><th>Knockdowns</th><th>Times blitzed</th><th>Sacks</th></tr></thead>
    <tbody>${rows}</tbody></table></div>
    <p class="note">PFR advanced charting via nflverse (weekly file). Team sums from the weekly
    file: 109 pressures / 37 hurries / 45 knockdowns; PFR's team page says 108 / 37 / 44 —
    a one-play charting difference, noted rather than hidden.</p>`;
})();

/* ---------- play explorer ---------- */
const zoneOf = yl => yl === null ? "" : yl >= 80 ? "Backed up (own 1-20)" :
  yl >= 51 ? "Own half" : yl >= 21 ? "Opponent half" : "Red zone";
const scoreOf = sd => sd === null ? "" : sd <= -9 ? "SEA leads 9+" :
  sd <= -1 ? "SEA leads 1-8" : sd === 0 ? "Tied" : sd <= 8 ? "SEA trails 1-8" : "SEA trails 9+";
const fieldOf = p => p.yl === null ? "—" : p.yl > 50 ? `${p.opp} ${100 - p.yl}` :
  p.yl < 50 ? `SEA ${p.yl}` : "50";
(function playExplorer() {
  const sel = $("#fWeek");
  D.gamesV1.forEach(g => {
    const o = document.createElement("option");
    o.value = g.week;
    o.textContent = `Week ${g.week} — ${g.venue === "home" ? "vs" : "at"} ${g.opponent} (${g.result})`;
    sel.appendChild(o);
  });
  const els = ["fWeek", "fDown", "fQtr", "fZone", "fScore", "fType", "fEvent", "fSearch"]
    .map(id => document.getElementById(id));
  function render() {
    const [w, dn, q, zn, sc, ty, ev, qstr] = els.map(e => e.value);
    const query = (qstr || "").toLowerCase();
    const rows = D.plays.filter(p =>
      (!w || p.w === +w) && (!dn || p.dn === +dn) && (!q || p.q === +q) &&
      (!zn || zoneOf(p.yl) === zn) && (!sc || scoreOf(p.sd) === sc) &&
      (!ty || p.ty === ty) &&
      (!ev || (ev === "sack" ? p.sack === 1 : ev === "int" ? p.int === 1 :
        ev === "takeaway" ? p.to === 1 : (p.yl !== null && p.yl <= 20 && p.td === 0))) &&
      (!query || p.desc.toLowerCase().includes(query)));
    const epa = rows.length ? rows.reduce((a, p) => a + (p.epa ?? 0), 0) / rows.length : null;
    const suc = rows.length ? rows.reduce((a, p) => a + (p.suc ?? 0), 0) / rows.length * 100 : null;
    $("#playCount").textContent =
      `Showing ${rows.length} of ${D.plays.length} plays` +
      (rows.length ? ` · EPA/play ${fmt(epa)} · offensive success ${fmt(suc, 1)}%` : "");
    const tag = p => p.int ? '<span class="tag int">INT</span>' :
      p.to ? '<span class="tag int">FUMBLE REC.</span>' :
      p.sack ? '<span class="tag sack">SACK</span>' :
      p.td ? '<span class="tag td">TD ALLOWED</span>' :
      p.fd ? '<span class="tag fd">1ST DOWN</span>' : '<span class="tag stop">STOP</span>';
    document.querySelector("#playTable tbody").innerHTML = rows.map(p =>
      `<tr><td>${p.w}</td><td>${p.opp}</td><td>${p.q}</td>
       <td>${p.dn ? `${p.dn} &amp; ${p.dtg}` : "—"}</td><td>${fieldOf(p)}</td>
       <td style="white-space:normal;min-width:260px" title="${esc(p.desc)}">${esc(p.desc.length > 118 ? p.desc.slice(0, 118) + "…" : p.desc)}</td>
       <td>${p.yg ?? "—"}</td><td class="${epaCls(p.epa)}">${fmt(p.epa)}</td><td>${tag(p)}</td></tr>`).join("");
  }
  els.forEach(e => { e.addEventListener("input", render); e.addEventListener("change", render); });
  render();
})();

/* ---------- player cards ---------- */
(function playersTable() {
  let group = "", sortK = "tackles", sortDir = -1;
  function render() {
    const rows = D.players.filter(p => !group || p.group === group)
      .slice().sort((a, b) => {
        const x = a[sortK], y = b[sortK];
        if (x === null || x === undefined) return 1;
        if (y === null || y === undefined) return -1;
        return (typeof x === "string" ? x.localeCompare(y) : x - y) * sortDir;
      });
    document.querySelector("#playerTable tbody").innerHTML = rows.map(p =>
      `<tr><td><strong>${esc(p.name)}</strong></td><td>${esc(p.pos ?? "—")}</td>
       <td>${p.games ?? "—"}</td><td>${p.snaps || "—"}</td><td>${p.snapPct ?? "—"}</td>
       <td><strong>${p.tackles}</strong></td><td>${p.solo}</td><td>${p.assist}</td>
       <td>${p.tfl}</td><td>${fmt(p.sacks, 1)}</td><td>${p.qbh}</td>
       <td>${p.pressures ?? "—"}</td><td>${p.hurries ?? "—"}</td><td>${p.knockdowns ?? "—"}</td>
       <td>${p.blitzes ?? "—"}</td><td>${p.ints}</td><td>${p.ff}</td><td>${p.fr}</td>
       <td>${p.targets ?? "—"}</td><td>${p.compAllowed ?? "—"}</td><td>${p.missedTkl ?? "—"}</td></tr>`).join("");
  }
  $("#posBtns").addEventListener("click", e => {
    if (e.target.tagName !== "BUTTON") return;
    document.querySelectorAll("#posBtns button").forEach(b => b.classList.toggle("on", b === e.target));
    group = e.target.dataset.g; render();
  });
  document.querySelectorAll("#playerTable th").forEach(th =>
    th.addEventListener("click", () => {
      const k = th.dataset.k;
      if (sortK === k) sortDir *= -1; else { sortK = k; sortDir = k === "name" || k === "pos" ? 1 : -1; }
      render();
    }));
  render();
})();

/* ---------- signature plays ---------- */
(function signature() {
  const cards = Object.keys(D.signature).map(Number).sort((a, b) => a - b).map(w => {
    const g = D.gamesV1[w - 1];
    const plays = D.signature[w].map(p =>
      `<p><span class="epa">${fmt(p.epa)}</span> · Q${p.q} — ${esc(p.desc)}</p>`).join("");
    return `<div class="card sig"><h3>Week ${w} ${g ? `${g.venue === "home" ? "vs" : "at"} ${esc(g.opponent)} (${g.result} ${g.pointsFor}–${g.pointsAllowed})` : ""}</h3>${plays}</div>`;
  }).join("");
  $("#signature").innerHTML = cards;
})();

/* ---------- game log ---------- */
(function gameLog() {
  document.querySelector("#gameTable tbody").innerHTML = D.gamesV1.map(g => {
    const wk = D.weekly[g.week];
    return `<tr><td>${g.week}</td><td>${g.date}</td>
      <td>${esc(g.opponent)} (${g.venue === "home" ? "home" : "away"})</td>
      <td>${g.result} ${g.pointsFor}–${g.pointsAllowed}</td><td>${g.pointsAllowed}</td>
      <td>${g.yardsAllowed}</td><td>${g.passYardsAllowed}</td><td>${g.rushYardsAllowed}</td>
      <td>${g.sacks}</td><td>${g.takeaways}</td>
      <td class="${epaCls(wk?.epa)}">${wk ? fmt(wk.epa) : "—"}</td></tr>`;
  }).join("");
})();

/* ---------- then & now ---------- */
(function history() {
  document.querySelector("#historyTable tbody").innerHTML = D.historyV1.map(h =>
    `<tr><td>${esc(h.label)}</td><td>${h.games}</td><td>${fmt(h.pointsAllowedPerGame, 1)}</td>
     <td>${fmt(h.yardsAllowedPerGame, 1)}</td><td>${fmt(h.passYardsAllowedPerGame, 1)}</td>
     <td>${fmt(h.rushYardsAllowedPerGame, 1)}</td><td>${fmt(h.sacks, 0)}</td>
     <td>${fmt(h.sacksPerGame, 1)}</td><td>${fmt(h.interceptions, 0)}</td></tr>`).join("");
})();

/* ---------- drive outcomes ---------- */
(function drives() {
  const v = D.drives;
  if (!v) return;
  const tiles = [
    { big: v.n, lab: "Opponent drives faced", rk: "Weeks 1–10, all 10 games", src: "nflverse" },
    { big: fmt(v.scorelessPct, 1) + "%", lab: "Drives ending scoreless", rk: `${v.scoreless} of ${v.n} drives`, src: "nflverse", g: 1 },
    { big: v.threeAndOut, lab: "Three-and-outs forced", rk: `${fmt(v.threePct, 1)}% of drives`, src: "nflverse", g: 1 },
    { big: fmt(v.ptsPerDrive), lab: "Points allowed / drive", rk: "175 points on 112 drives", src: "nflverse", g: 1 },
    { big: fmt(v.epaPerDrive), lab: "Defensive EPA / drive", rk: "Scrimmage plays only", src: "nflverse", g: 1 },
  ];
  $("#driveTiles").innerHTML = tiles.map(x =>
    `<div class="tile${x.g ? " g" : ""}"><div class="big">${x.big}</div>
     <div class="lab">${x.lab}</div><div class="rk">${x.rk}</div>
     <div class="src">${x.src}</div></div>`).join("");
  const rows = v.outcomes.map(o =>
    `<tr><td>${esc(o.result)}</td><td>${o.n}</td><td>${fmt(o.pct, 1)}%</td></tr>`).join("");
  $("#driveTable").innerHTML = `<div class="tablewrap"><table>
    <thead><tr><th>How the drive ended</th><th>Drives</th><th>Share</th></tr></thead>
    <tbody>${rows}</tbody></table></div>
    <p class="note">A three-and-out is a drive ending in a punt after at most three
    scrimmage plays without a first down. Drive points are the offense's score change
    across the possession; summed over all 112 drives they come to exactly 175, the
    PFR-verified points allowed.</p>`;
})();

/* ---------- sources & method ---------- */
(function method() {
  const srcList = D.sourcesV1.map(s =>
    `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a></li>`).join("");
  $("#method").innerHTML = `
  <p><strong>What counts as a defensive snap here:</strong> ${esc(D.meta.playDefinition)}
  That is 584 plays. Pro Football Reference counts 590 plays faced because it also charges
  the defense for plays nullified by penalty, two-point conversion tries and a handful of
  other snaps; both counts are shown rather than blended.</p>
  <p><strong>Play-by-play layer (new in v2):</strong> nflverse play-by-play for the 2026
  season (published Nov 26, 2026), filtered to Seattle as the defensive team. EPA, success,
  target location, air yards, sacks, hits and tackles are charted from it. The 2025
  comparison line comes from the same source's 2025 file. League ranks are computed across
  all 32 defenses from the same file — not copied from a leaderboard.</p>
  <p><strong>Player layer:</strong> pressures, hurries, knockdowns, blitzes, targets and
  completions allowed are Pro Football Reference advanced charting (weekly file via
  nflverse); snap counts are PFR's (via nflverse). Men-in-the-box and other FTN-only
  charting is <em>not</em> shown, because no open source we could pull contains it —
  nothing on this page is estimated or invented.</p>
  <p><strong>Cross-checks against the PFR-verified v1 totals</strong> (175 points allowed,
  2,361 yards, 27 sacks, 13 takeaways):</p>
  <ul>
    <li>Points allowed from play-by-play game scores: <strong>175 — exact.</strong></li>
    <li>Sacks: <strong>27 — exact</strong>, in both sources, and for every one of the 13
    cross-checkable players individually.</li>
    <li>Interceptions: <strong>8 — exact.</strong></li>
    <li>Yards: play-by-play sums to 2,367 scrimmage yards vs PFR's 2,361 — a known
    6-yard (0.3%) scoring difference on a few fumble/lateral plays (Weeks 3, 5, 6, 8).
    The headline tiles use PFR's 236.1 yards/game.</li>
    <li>Takeaways: 11 of PFR's 13 came on scrimmage defensive plays (8 INT + 3 fumble
    recoveries). The other 2 were special-teams recoveries of muffed punts
    (Weeks 4 and 5) — real takeaways, but not defensive snaps, so they are not in the
    play explorer.</li>
    <li>Pressures: the weekly PFR file sums to 109; PFR's team page says 108 (hurries 37
    and QB hits 69 agree exactly). The tile shows the team-page 108.</li>
    <li>Tackles: taken from play-by-play charting, which matches PFR's team page exactly
    for 11 of 13 cross-checkable players. Two documented exceptions: Julian Love
    (42 charted vs 43 on the team page) and Nehemiah Pritchett (14 vs 17). PFR's weekly
    advanced file undercounts some interior linemen badly (Jarran Reed: 1 tackle there
    vs 20 on PFR's own team page), so it is used only for pressures and coverage.</li>
    <li>Fourth down is shown as it is: offenses went 12-for-14 (85.7%) — the one clear
    weakness in an otherwise top-ranked profile.</li>
  </ul>
  <p><strong>Coverage:</strong> ${esc(D.meta.coverage)}. Seattle's Week 12 game had not
  been played when this data was published, so — like every other entry in this bounty —
  this explorer covers Weeks 1–10. The pipeline (<code>process_data.py</code> in the repo)
  regenerates everything when new data lands.</p>
  <p><strong>Primary sources:</strong></p>
  <ul>
    <li><a href="https://github.com/nflverse/nflverse-data/releases/tag/pbp" target="_blank" rel="noopener">nflverse play-by-play 2026 &amp; 2025</a> (GitHub releases)</li>
    <li><a href="https://github.com/nflverse/nflverse-data/releases/tag/pfr_advstats" target="_blank" rel="noopener">PFR advanced defensive stats, weekly, via nflverse</a></li>
    <li><a href="https://github.com/nflverse/nflverse-data/releases/tag/snap_counts" target="_blank" rel="noopener">PFR snap counts via nflverse</a></li>
    <li><a href="https://github.com/nflverse/nflverse-data/releases/tag/rosters" target="_blank" rel="noopener">nflverse rosters 2026</a> (player names &amp; positions)</li>
    ${srcList}
  </ul>`;
})();
