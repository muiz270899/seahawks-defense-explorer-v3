"use strict";
/* ---------- game tape (new in v3) ----------
   Per-game film strip: every defensive snap of one game, in order, charted by
   defensive EPA. Defensive EPA here = -(offensive EPA stored in the data), so
   POSITIVE is good for Seattle — the opposite sign of the tables elsewhere on
   this page, and labeled as such. Same underlying plays as the play explorer;
   nothing recomputed from anything but data.js. */
(function gameTape() {
  const root = document.getElementById("gtBtns");
  if (!root) return;
  const games = D.gamesV1.slice().sort((a, b) => a.week - b.week);
  const byWeek = {};
  D.plays.forEach(p => { (byWeek[p.w] = byWeek[p.w] || []).push(p); });
  const defEpa = p => (p.epa === null || p.epa === undefined) ? null : -p.epa;
  const clockOf = desc => {
    const m = String(desc || "").match(/^\((\d{0,2}:\d{2})\)/);
    return m ? m[1] : null;
  };
  const tagOf = p => p.int ? '<span class="tag int">INT</span>' :
    p.to ? '<span class="tag int">FUMBLE REC.</span>' :
    p.sack ? '<span class="tag sack">SACK</span>' :
    p.td ? '<span class="tag td">TD ALLOWED</span>' :
    p.fd ? '<span class="tag fd">1ST DOWN</span>' : '<span class="tag stop">STOP</span>';

  const params = new URLSearchParams(location.search);
  let curWeek = games.some(g => g.week === +params.get("game")) ? +params.get("game") : games[0].week;
  let curSnap = -1; // index into byWeek[curWeek]

  const bestIdx = (plays, wantMax) => {
    let bi = -1, bv = wantMax ? -Infinity : Infinity;
    plays.forEach((p, i) => {
      const v = defEpa(p);
      if (v === null) return;
      if (wantMax ? v > bv : v < bv) { bv = v; bi = i; }
    });
    return bi;
  };

  function renderBtns() {
    root.innerHTML = games.map(g =>
      `<button data-w="${g.week}" class="${g.week === curWeek ? "on" : ""}">W${g.week} ${g.venue === "home" ? "vs" : "@"} ${esc(g.short)} (${g.result})</button>`).join("");
  }

  function render() {
    const g = games.find(x => x.week === curWeek);
    const plays = byWeek[curWeek] || [];
    const wk = D.weekly[curWeek];
    const totDef = plays.reduce((a, p) => a + (defEpa(p) ?? 0), 0);
    const sacks = plays.filter(p => p.sack === 1).length;
    const tos = plays.filter(p => p.to === 1).length;
    const iStop = bestIdx(plays, true), iLoss = bestIdx(plays, false);
    if (curSnap < 0 || curSnap >= plays.length) curSnap = iStop;
    const stop = plays[iStop], loss = plays[iLoss];

    /* header */
    document.getElementById("gtHead").innerHTML = `
      <div class="gt-title">Week ${g.week} — ${g.venue === "home"
        ? `${esc(g.opponent)} at Seattle` : `Seattle at ${esc(g.opponent)}`}
        <span class="gt-date">${esc(g.date)}</span></div>
      <div class="gt-stats">
        <span class="gt-chip">Final: <strong>SEA ${g.pointsFor} – ${g.pointsAllowed} ${esc(g.short)}</strong> (${g.result})</span>
        <span class="gt-chip">Defensive snaps: <strong>${plays.length}</strong></span>
        <span class="gt-chip">Total defensive EPA: <strong class="${totDef >= 0 ? "gt-good" : "gt-bad"}">${totDef >= 0 ? "+" : ""}${fmt(totDef)}</strong></span>
        <span class="gt-chip">EPA / snap: <strong>${fmt(plays.length ? totDef / plays.length : null)}</strong></span>
        <span class="gt-chip">Sacks: <strong>${sacks}</strong></span>
        <span class="gt-chip">Takeaways: <strong>${tos}</strong></span>
        ${wk ? `<span class="gt-chip">Yds allowed: <strong>${g.yardsAllowed}</strong></span>` : ""}
      </div>
      <div class="gt-jumps">
        <button class="gt-jump" data-jump="${iStop}">Biggest stop: <strong>+${fmt(defEpa(stop))}</strong> — snap ${iStop + 1}, Q${stop.q}</button>
        <button class="gt-jump" data-jump="${iLoss}">Biggest loss: <strong>${fmt(defEpa(loss))}</strong> — snap ${iLoss + 1}, Q${loss.q}</button>
      </div>`;

    /* chart */
    const W = 1040, H = 300, PT = 26, PB = 30, PL = 8, PR = 8;
    const maxAbs = Math.max(3, ...plays.map(p => Math.abs(defEpa(p) ?? 0)));
    const midY = PT + (H - PT - PB) / 2;
    const Y = v => midY - (v / maxAbs) * ((H - PT - PB) / 2);
    const bw = (W - PL - PR) / Math.max(1, plays.length);
    let s = `<line x1="${PL}" x2="${W - PR}" y1="${midY}" y2="${midY}" stroke="#9fb0c1" stroke-width="1.5"/>
      <text x="${PL + 2}" y="${PT - 8}" font-size="11" fill="#1d8a4e" font-weight="700">▲ good for Seattle</text>
      <text x="${W - PR - 2}" y="${H - 6}" text-anchor="end" font-size="11" fill="#c0392b" font-weight="700">▼ good for the offense</text>
      <text x="${W - PR - 2}" y="${PT - 8}" text-anchor="end" font-size="11" fill="#5a6b7a">defensive EPA per snap</text>`;
    let lastQ = null;
    plays.forEach((p, i) => {
      if (p.q !== lastQ) {
        const x = PL + i * bw;
        if (lastQ !== null) s += `<line x1="${x}" x2="${x}" y1="${PT}" y2="${H - PB}" stroke="#d9e1e8" stroke-dasharray="4 4"/>`;
        s += `<text x="${x + 4}" y="${H - 16}" font-size="11" font-weight="700" fill="#5a6b7a">Q${p.q}</text>`;
        lastQ = p.q;
      }
    });
    plays.forEach((p, i) => {
      const v = defEpa(p) ?? 0;
      const x = PL + i * bw, y = Y(Math.max(0, v)), h = Math.abs(Y(v) - midY);
      const sel = i === curSnap;
      s += `<rect class="gt-bar" data-i="${i}" x="${(x + 0.75).toFixed(1)}" y="${y.toFixed(1)}"
        width="${Math.max(2, bw - 1.5).toFixed(1)}" height="${Math.max(1.5, h).toFixed(1)}"
        fill="${v >= 0 ? "#69be28" : "#e0674f"}" ${sel ? 'stroke="#002244" stroke-width="2.5"' : ""}
        ><title>Snap ${i + 1} · Q${p.q} · defensive EPA ${v >= 0 ? "+" : ""}${fmt(v)} — ${esc(p.desc)}</title></rect>`;
    });
    document.getElementById("gtChart").innerHTML =
      `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Per-snap defensive EPA chart for week ${curWeek}">${s}</svg>`;

    /* detail */
    const p = plays[curSnap];
    if (p) {
      const v = defEpa(p);
      const clock = clockOf(p.desc);
      document.getElementById("gtDetail").innerHTML = `
        <div class="gt-detail-head">
          <strong>Snap ${curSnap + 1} of ${plays.length}</strong>
          <span>Q${p.q}${clock ? ` · ${esc(clock)}` : ""}</span>
          <span>${p.dn ? `${p.dn}${["st", "nd", "rd", "th"][Math.min(3, p.dn - 1)]} &amp; ${p.dtg}` : "—"}</span>
          <span>at ${fieldOf(p)}</span>
          <span>${p.ty === "pass" ? "Pass" : "Run"}${p.ball ? ` · ${esc(p.ball)}` : ""}</span>
          <span class="gt-epa ${v >= 0 ? "gt-good" : "gt-bad"}">Defensive EPA ${v >= 0 ? "+" : ""}${fmt(v)}</span>
          ${tagOf(p)}
        </div>
        <p class="gt-desc">${esc(p.desc)}</p>
        <p class="note">Yards gained by the offense: ${p.yg ?? "—"}${p.tkl ? ` · Tackle: ${esc(p.tkl)}` : ""}
        · Success for the offense: ${p.suc ? "yes" : "no"} · Defensive EPA = −(offensive EPA), so positive is good for Seattle.</p>`;
    }
    document.querySelectorAll("#gtHead .gt-jump").forEach(b =>
      b.addEventListener("click", () => { curSnap = +b.dataset.jump; render(); }));
  }

  root.addEventListener("click", e => {
    if (e.target.tagName !== "BUTTON") return;
    curWeek = +e.target.dataset.w;
    curSnap = -1;
    renderBtns(); render();
  });
  document.getElementById("gtChart").addEventListener("click", e => {
    const i = e.target.dataset && e.target.dataset.i;
    if (i === undefined) return;
    curSnap = +i; render();
  });

  renderBtns();
  render();
})();
