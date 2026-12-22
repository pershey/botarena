/* Broadcast, analytical replay, league and portable deterministic duel logs. */
const E = BotArena, app = document.querySelector('#app');
let page = 'arena', seed = '4821', botA = 'Margin', botB = 'Tactic';
let log = E.duel(botA, botB, seed), cursor = 13, timer = null, history = [];
let comparisonFilter = 'all';
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const option = (name, chosen) => `<option ${name === chosen ? 'selected' : ''}>${esc(name)}</option>`;
const signed = n => (n > 0 ? '+' : '') + n;
const teamColor = name => name === 'Margin' || name === 'Fixed Random' ? 'apricot' : 'lime';
function stop() { if (timer) clearInterval(timer); timer = null; }
function remember() {
  const key = E.logHash(log);
  history = [log, ...history.filter(d => E.logHash(d) !== key)].slice(0, 12);
  try { localStorage.setItem('botarena-history', JSON.stringify(history)); } catch (_) { /* file storage can be unavailable */ }
}
try {
  const saved = JSON.parse(localStorage.getItem('botarena-history') || '[]');
  if (Array.isArray(saved)) history = saved.filter(d => d && Array.isArray(d.bots) && d.bots.every(n => E.names.includes(n)) && typeof d.seed === 'string').map(d => E.duel(d.bots[0], d.bots[1], d.seed)).slice(0, 12);
} catch (_) { history = []; }
function reset() { stop(); log = E.duel(botA, botB, seed); cursor = 0; render(); }
function rowReason(r) {
  if (r.winner === null) return 'No valid bids: the order is unassigned.';
  const other = 1 - r.winner, winner = log.bots[r.seats[r.winner]];
  if (!r.valid[other]) return `${winner} wins; the other bot passed or could not make a valid bid.`;
  if (r.bids[0] === r.bids[1]) return `${winner} wins the tie: seat 1 has fixed priority.`;
  return `${winner} wins with the lower valid bid.`;
}
function outcomeCell(r, index, currentLeg) {
  const seen = index < cursor, winnerId = r.winner === null ? -1 : r.seats[r.winner];
  const type = !seen ? 'future' : winnerId < 0 ? 'none' : teamColor(log.bots[winnerId]);
  const reason = !seen ? 'Not yet revealed' : r.winner === null ? 'No award' : r.bids[0] === r.bids[1] ? 'Tie, seat 1 priority' : r.bids.includes(null) ? 'Other bot passed' : 'Lower bid wins';
  return `<button class="outcome ${type} ${index + 1 === cursor ? 'selected' : ''}" data-position="${index + 1}" aria-label="Leg ${currentLeg}, order ${r.order.number}: ${reason}" title="${esc(reason)}">${r.order.number}</button>`;
}
function teamCard(r, seat, atStart, scores, caps, seats) {
  const id = seats[seat], name = log.bots[id], bid = atStart ? '—' : r.bids[seat] ?? 'PASS';
  return `<div class="team ${teamColor(name)}"><div class="team-label">SEAT ${seat + 1}${seat === 0 ? ' · TIE PRIORITY' : ''}</div><div class="team-main"><div class="portrait-wrap">${courierPortrait(name)}</div><div class="team-data"><h2>${esc(name)}</h2><div class="stat-pair"><div><span>BID</span><strong class="${bid === 'PASS' ? 'pass' : ''}">${bid}</strong></div><div><span>LEG SCORE</span><strong>${scores[seat]}</strong></div></div><div class="capacity-label"><span>CAPACITY</span><b>${caps[seat]} / 24</b></div><div class="capacity-bar"><i style="width:${caps[seat] / 24 * 100}%"></i></div></div></div></div>`;
}
function duelView(replay) {
  const r = log.rows[Math.max(0, cursor - 1)], atStart = cursor === 0;
  const leg = atStart ? 1 : r.leg, seq = atStart ? 0 : r.order.number;
  const seats = leg === 1 ? [0,1] : [1,0], scores = atStart ? [0,0] : r.scores, caps = atStart ? [24,24] : r.capacity;
  const totals = [0,0];
  if (leg === 2) log.rows[29].seats.forEach((id, seat) => totals[id] = log.rows[29].scores[seat]);
  seats.forEach((id, seat) => totals[id] += scores[seat]);
  let ribbon = atStart ? 'Ready for the first sealed bids' : rowReason(r);
  if (!atStart && r.winner !== null) ribbon += `  ${r.bids[r.winner]} − ${r.order.size * 3} = +${r.bids[r.winner] - r.order.size * 3} pts`;
  const final = cursor === 60 ? (totals[0] === totals[1] ? 'DUEL DRAW' : `DUEL WINNER: ${log.bots[totals[0] > totals[1] ? 0 : 1]}`) : 'RUNNING TOTAL';
  const legRows = log.rows.slice((leg - 1) * 30, leg * 30);
  return `<div class="broadcast-head"><div><div class="eyebrow">${replay ? 'REPLAY / DECISION ANALYSIS' : 'LIVE / SEALED BID AUCTION'}</div><h1>${replay ? 'Match replay' : 'The delivery duel'}</h1><p>30 orders played twice · 24 capacity reset each leg</p></div><div class="identity"><span>SEED <b>${esc(log.seed)}</b></span><span>LOG HASH <b>${E.logHash(log).toUpperCase()}</b></span></div></div>
  <div class="duel-layout"><aside class="setup panel"><div class="paneltop"><span>DUEL SETUP</span><span>01 / 02</span></div><label>BOT A<select id="botA">${E.names.map(n=>option(n,botA)).join('')}</select></label><label>BOT B<select id="botB">${E.names.map(n=>option(n,botB)).join('')}</select></label><label>SEED<input id="seed" value="${esc(seed)}" maxlength="40"></label><button class="primary full" id="newDuel">OPEN DUEL ↗</button><div class="setup-note">Same sequence, swapped seats. Each leg starts with 24 capacity.</div><div class="quick-actions"><button id="export">EXPORT JSON ↓</button><label class="file-button">IMPORT JSON ↑<input id="import" type="file" accept="application/json,.json"></label><button id="botInterface">BOT INTERFACE ↗</button></div><div id="message" role="status"></div>${replay ? `<label>FINISHED DUELS<select id="history"><option value="">Choose saved duel</option>${history.map((d,i)=>`<option value="${i}">${esc(d.bots.join(' / '))} · ${esc(d.seed)} · ${E.logHash(d).toUpperCase()}</option>`).join('')}</select></label>` : ''}</aside>
  <section class="stage"><div class="stage-top"><div><span class="eyebrow">${replay ? 'ANALYSING' : 'NOW DELIVERING'}</span><h2>${atStart ? 'READY' : `ORDER ${String(seq).padStart(2,'0')}`} <em>/ 30</em></h2></div><div class="leg">LEG ${leg} / 2 ${leg === 2 ? '· SEATS SWAPPED' : ''}</div></div><div class="match">${teamCard(r,0,atStart,scores,caps,seats)}<div class="order">${parcelArt()}<div class="order-details"><span>ORDER SIZE <strong>${atStart ? '—' : r.order.size} <small>UNITS</small></strong></span><span>CEILING <strong>${atStart ? '—' : r.order.ceiling} <small>PTS</small></strong></span><span>UNIT COST <strong>3 <small>PTS</small></strong></span></div></div>${teamCard(r,1,atStart,scores,caps,seats)}</div>
  <div class="result"><span>${esc(ribbon)}</span><b>${esc(final)} · ${esc(log.bots[0])} ${totals[0]} : ${totals[1]} ${esc(log.bots[1])}</b></div><div class="timeline"><div class="timeline-title"><span>LEG ${leg} / OUTCOME BY ORDER</span><span><i class="key ${teamColor(log.bots[0])}"></i>${esc(log.bots[0])} <i class="key ${teamColor(log.bots[1])}"></i>${esc(log.bots[1])} <i class="key none"></i>NO AWARD</span></div><div class="outcomes">${legRows.map((row,i)=>outcomeCell(row,(leg-1)*30+i,leg)).join('')}</div></div>
  <div class="controls"><button id="back" aria-label="Step back">←</button><button id="play">${timer ? 'Ⅱ PAUSE' : '▶ PLAY'}</button><button id="next" aria-label="Step forward">→</button><input id="scrub" aria-label="Duel position" type="range" min="0" max="60" value="${cursor}"><span>${String(cursor).padStart(2,'0')} / 60</span><button id="finish">END »</button></div></section></div>`;
}
function leagueView() {
  const rows = E.league(seed);
  return `<div class="section-heading"><div><div class="eyebrow">LEAGUE / ROUND ROBIN</div><h1>Leaderboard</h1><p>Each pair plays both seats · 3 points for a win, 1 for a draw</p></div><div class="identity"><span>SHARED SEED <b>${esc(seed)}</b></span></div></div><section class="panel league-panel"><div class="paneltop"><span>REFERENCE BOT STANDINGS</span><span>3 DUELS EACH · AVERAGE SCORE PER DUEL</span></div><table><thead><tr><th>RANK / COURIER</th><th>W</th><th>D</th><th>L</th><th>AVG SCORE</th><th>LEAGUE POINTS</th></tr></thead><tbody>${rows.map((r,i)=>`<tr><td><div class="league-bot"><span class="rank">0${i+1}</span>${courierPortrait(r.name)}<strong>${r.name}</strong></div></td><td>${r.wins}</td><td>${r.draws}</td><td>${r.losses}</td><td>${(r.score/r.played).toFixed(1)}</td><td><div class="league-points"><b>${r.points}</b><span><i style="width:${r.points / 9 * 100}%"></i></span></div></td></tr>`).join('')}</tbody></table></section><div class="rules-note">Each duel uses 30 orders twice with seats swapped. Every leg begins at 24 capacity. Ties on bids go to seat 1.</div>`;
}
function comparisonData() {
  const opponents = ['Sprint','Margin','Fixed Random'];
  const seeds = [seed, seed + '-2', seed + '-3'];
  const summary = opponents.map(opponent => ({opponent, x:0, y:0})), changes = [];
  for (const currentSeed of seeds) opponents.forEach((opponent,p) => {
    const x = E.duel('Tactic',opponent,currentSeed), y = E.duel('Tactic v2',opponent,currentSeed);
    summary[p].x += x.totals[0]; summary[p].y += y.totals[0];
    x.rows.forEach((a,i) => {
      const b = y.rows[i];
      const owner = r => r.winner === null ? 'No award' : r.seats[r.winner] === 0 ? 'Candidate' : opponent;
      const profit = r => r.winner !== null ? r.bids[r.winner] - r.order.size * 3 : 0;
      const winnerChanged = owner(a) !== owner(b), marginChanged = profit(a) !== profit(b);
      if (winnerChanged || marginChanged) changes.push({seed:currentSeed, opponent, leg:a.leg, order:a.order.number, before:owner(a), after:owner(b), x:profit(a), y:profit(b), winnerChanged});
    });
  });
  return {seeds, summary, changes};
}
function compareView() {
  const data = comparisonData(), totalX = data.summary.reduce((s,r)=>s+r.x,0), totalY = data.summary.reduce((s,r)=>s+r.y,0);
  const shown = data.changes.filter(c => comparisonFilter === 'all' || (comparisonFilter === 'winner' ? c.winnerChanged : !c.winnerChanged));
  return `<div class="section-heading"><div><div class="eyebrow">EXPERIMENT / PAIRED MATCHES</div><h1>Compare versions</h1><p>Tactic X vs Tactic v2 Y · same opponents and order sequences</p></div><div class="delta-hero"><span>TOTAL SCORE CHANGE</span><b>${signed(totalY-totalX)}</b><small>${totalX} X → ${totalY} Y</small></div></div><div class="seed-strip"><b>3 SHARED SEEDS</b> ${data.seeds.map(s=>`<span>${esc(s)}</span>`).join('')} <small>9 duels per version · 18 legs</small></div><div class="compare-grid"><section class="panel wide"><div class="paneltop"><span>PAIRED RESULTS / ALL SEEDS</span><span>SCORE SUM</span></div><table><thead><tr><th>OPPONENT</th><th>X</th><th>Y</th><th>Δ Y − X</th></tr></thead><tbody>${data.summary.map(r=>`<tr><td><div class="league-bot">${courierPortrait(r.opponent)}<strong>${r.opponent}</strong></div></td><td>${r.x}</td><td>${r.y}</td><td class="points">${signed(r.y-r.x)}</td></tr>`).join('')}</tbody></table><div class="compare-note">A positive delta means version Y earned more points across identical tasks.</div></section><section class="panel changes"><div class="paneltop"><span>ORDER CHANGES · ${data.changes.length}</span><label>FILTER <select id="changeFilter"><option value="all" ${comparisonFilter==='all'?'selected':''}>All changes</option><option value="winner" ${comparisonFilter==='winner'?'selected':''}>Winner changed</option><option value="margin" ${comparisonFilter==='margin'?'selected':''}>Margin only</option></select></label></div><div class="change-list">${shown.length ? shown.map(c=>`<div><b>${esc(c.seed)} · ${esc(c.opponent)} · L${c.leg} #${c.order}</b><span>${esc(c.before)} → ${esc(c.after)} &nbsp; | &nbsp; winner profit: X ${c.x} → Y ${c.y} pts</span></div>`).join('') : '<div>No changes in this filter.</div>'}</div></section></div>`;
}
function developerView() {
  return `<div class="section-heading"><div><div class="eyebrow">DEVELOPER / WORKBENCH</div><h1>Bot interface &amp; logs</h1><p>Deterministic inputs, inspectable results, portable JSON.</p></div><div class="identity"><span>LOG HASH <b>${E.logHash(log).toUpperCase()}</b></span></div></div><div class="dev-grid"><section class="panel dev"><div class="paneltop"><span>BOT INTERFACE</span><span>engine.js</span></div><pre>bid(name, state) → integer | null

state = { size, ceiling, capacity,
          remaining, number, seed, leg }

cost = size × 3
valid: cost &lt; bid ≤ ceiling
       capacity ≥ size</pre><p>Add a deterministic branch in <b>bid()</b> and its name in <b>names</b>. The opponent's bid and capacity are never exposed.</p></section><section class="panel dev"><div class="paneltop"><span>DUEL LOG / JSON</span><span>FULL 60 ORDERS</span></div><p>Export the current duel or import a previously exported log. The importer regenerates and verifies every decision before opening replay.</p><div class="dev-actions"><button class="primary" id="export">EXPORT JSON ↓</button><label class="file-button">IMPORT JSON ↑<input id="import" type="file" accept="application/json,.json"></label></div><div id="message" role="status">Seed, bids, decisions, capacity and scores travel together.</div></section></div>`;
}
function exportDuelLog() {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(log,null,2)],{type:'application/json'}));
  a.download = 'botarena-duel.json'; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
async function importDuelLog(event) {
  try {
    const data = JSON.parse(await event.target.files[0].text());
    if (!data || !Array.isArray(data.bots) || data.bots.length !== 2 || !data.bots.every(n => E.names.includes(n)) || typeof data.seed !== 'string') throw Error('Invalid bot or seed');
    const rebuilt = E.duel(data.bots[0],data.bots[1],data.seed);
    if (JSON.stringify(rebuilt) !== JSON.stringify(data)) throw Error('Log does not match its seed and bots');
    stop(); log = rebuilt; [botA,botB] = data.bots; seed = data.seed; cursor = 60; remember(); page = 'replay'; render();
  } catch(err) { document.querySelector('#message').textContent = 'Import rejected: ' + err.message; }
}
function render() {
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('active', b.dataset.page === page));
  app.innerHTML = page === 'arena' || page === 'replay' ? duelView(page === 'replay') : page === 'league' ? leagueView() : page === 'compare' ? compareView() : developerView();
  const exportButton = document.querySelector('#export'), importInput = document.querySelector('#import');
  if (exportButton) exportButton.onclick = exportDuelLog;
  if (importInput) importInput.onchange = importDuelLog;
  if (page === 'arena' || page === 'replay') {
    document.querySelector('#botA').onchange = e => { botA = e.target.value; };
    document.querySelector('#botB').onchange = e => { botB = e.target.value; };
    document.querySelectorAll('.setup input, .setup select').forEach(control => control.onfocus = stop);
    document.querySelector('#seed').oninput = e => { seed = e.target.value; };
    document.querySelector('#newDuel').onclick = () => { seed = seed.trim() || '0'; reset(); };
    document.querySelector('#botInterface').onclick = () => { stop(); page = 'developer'; render(); };
    document.querySelector('#back').onclick = () => { stop(); cursor = Math.max(0,cursor-1); render(); };
    document.querySelector('#next').onclick = () => { stop(); cursor = Math.min(60,cursor+1); if (cursor === 60) remember(); render(); };
    document.querySelector('#finish').onclick = () => { stop(); cursor = 60; remember(); render(); };
    const slider = document.querySelector('#scrub');
    slider.oninput = e => { stop(); cursor = Number(e.target.value); document.querySelector('.controls span').textContent = `${String(cursor).padStart(2,'0')} / 60`; };
    slider.onchange = () => { if (cursor === 60) remember(); render(); };
    document.querySelectorAll('[data-position]').forEach(b => b.onclick = () => { stop(); cursor = Number(b.dataset.position); if (cursor === 60) remember(); render(); });
    document.querySelector('#play').onclick = () => { if (timer) stop(); else { if (cursor === 60) cursor = 0; timer = setInterval(() => { cursor++; if (cursor >= 60) { cursor = 60; stop(); remember(); } render(); }, 450); } render(); };
    const historySelect = document.querySelector('#history');
    if (historySelect) historySelect.onchange = e => { if (e.target.value === '') return; stop(); log = history[Number(e.target.value)]; [botA,botB] = log.bots; seed = log.seed; cursor = 60; render(); };
  }
  const filter = document.querySelector('#changeFilter');
  if (filter) filter.onchange = e => { comparisonFilter = e.target.value; render(); };
}
document.querySelectorAll('nav button').forEach(b => b.onclick = () => { stop(); page = b.dataset.page; render(); });
render();
