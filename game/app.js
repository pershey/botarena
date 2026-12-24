/* Broadcast, analytical replay, league and portable deterministic duel logs. */
const E = BotArena, app = document.querySelector('#app');
let page = 'arena', seed = '4821', botA = 'Margin', botB = 'Tactic';
let log = E.duel(botA, botB, seed), cursor = 8, timer = null, history = [];
let labIndex = -1, labSeat = 0, labBid = null, labOpen = false, labFull = false, labInspect = null;
let labLog = null;
let turningCases = null;
let ledgerOpen = false;
let leagueAnchor = null, fromLeague = false;
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const option = (name, chosen) => `<option ${name === chosen ? 'selected' : ''}>${esc(name)}</option>`;
const signed = n => (n > 0 ? '+' : '') + n;
const teamColor = id => id === 0 ? 'apricot' : 'lime';
function stop() { if (timer) clearInterval(timer); timer = null; const button=document.querySelector('#play'); if (button) button.textContent='▶ PLAY'; }
function clearLab() { labLog=null; labIndex=-1; labSeat=0; labBid=null; labOpen=false; labFull=false; labInspect=null; turningCases=null; ledgerOpen=false; }
function refreshLab() { labInspect=null; ledgerOpen=false; render(); window.scrollTo(0,0); }
function remember() {
  const key = E.logHash(log);
  history = [log, ...history.filter(d => E.logHash(d) !== key)].slice(0, 12);
  try { localStorage.setItem('botarena-history', JSON.stringify(history)); } catch (_) { /* file storage can be unavailable */ }
}
try {
  const saved = JSON.parse(localStorage.getItem('botarena-history') || '[]');
  if (Array.isArray(saved)) history = saved.filter(d => d && Array.isArray(d.bots) && d.bots.every(n => E.names.includes(n)) && typeof d.seed === 'string').map(d => E.duel(d.bots[0], d.bots[1], d.seed)).slice(0, 12);
} catch (_) { history = []; }
function resetLeagueContext() { leagueAnchor = null; fromLeague = false; }
function reset() { stop(); resetLeagueContext(); log = E.duel(botA, botB, seed); cursor = 0; clearLab(); render(); }
function rowReason(r) {
  if (r.winner === null) return 'No valid bids: the order is unassigned.';
  const other = 1 - r.winner, winner = log.bots[r.seats[r.winner]];
  if (!r.valid[other]) return `${winner} wins; the other bot passed or could not make a valid bid.`;
  if (r.bids[0] === r.bids[1]) return `${winner} wins the tie: seat 1 has fixed priority.`;
  return `${winner} wins with the lower valid bid.`;
}
function outcomeCell(r, index, currentLeg, reveal) {
  const seen = index < cursor || reveal, winnerId = r.winner === null ? -1 : r.seats[r.winner];
  const type = !seen ? 'future' : winnerId < 0 ? 'none' : teamColor(winnerId);
  const reason = !seen ? 'Not yet revealed' : r.winner === null ? 'No award' : r.bids[0] === r.bids[1] ? 'Tie, seat 1 priority' : r.bids.includes(null) ? 'Other bot passed' : 'Lower bid wins';
  return `<button class="outcome ${type} ${index >= cursor ? 'later' : ''} ${index + 1 === cursor ? 'selected' : ''}" data-position="${index + 1}" aria-label="Leg ${currentLeg}, order ${r.order.number}: ${reason}" title="${esc(reason)}">${r.order.number}</button>`;
}
function teamCard(r, seat, atStart, scores, caps, seats) {
  const id = seats[seat], name = log.bots[id], bid = atStart ? '—' : r.bids[seat] ?? 'PASS';
  return `<div class="team ${teamColor(id)}"><div class="team-label">BOT ${id === 0 ? 'A' : 'B'} · SEAT ${seat + 1}${seat === 0 ? ' · TIE PRIORITY' : ''}${!atStart && r.winner === seat ? ' · WINNER' : ''}</div><div class="team-main"><div class="portrait-wrap">${courierPortrait(name, atStart || r.winner === null ? 'neutral' : r.winner === seat ? 'win' : 'lose')}</div><div class="team-data"><h2>${esc(name)}</h2><div class="stat-pair"><div><span>BID</span><strong class="${bid === 'PASS' ? 'pass' : ''}">${bid}</strong></div><div><span>LEG SCORE</span><strong>${scores[seat]}</strong></div></div><div class="capacity-label"><span>CAPACITY</span><b>${caps[seat]} / 24</b></div><div class="capacity-bar"><i style="width:${caps[seat] / 24 * 100}%"></i></div></div></div></div>`;
}
function unit(n) { return n === 1 ? 'unit' : 'units'; }
function bidSuggestion(index) {
  const row=log.rows[index], choice=Counterfactual.winningBid(log,index);
  if (!choice) return `<div class="what-if-copy"><small>POST-REVEAL ANALYSIS</small><strong>Explore another bid</strong><span>${esc(Counterfactual.needed(log,index))}</span></div><button id="openLab">${labOpen ? 'CLOSE LAB' : 'EXPLORE BIDS ↗'}</button>`;
  const name=log.bots[row.seats[choice.seat]], prior=row.bids[choice.seat] ?? 'PASS';
  const reason=choice.seat===0 ? 'seat 1 wins ties' : 'seat 2 must bid lower', rival=row.bids[row.winner];
  const lost=prior === 'PASS' ? `${name} passed` : prior === rival ? `${name} tied at ${prior} from seat 2` : `${name} bid ${prior} against ${rival}`;
  return `<div class="what-if-copy"><small>POST-REVEAL WHAT-IF</small><strong>What if ${esc(name)} bid ${choice.bid}?</strong><span>${esc(lost)} · wins with ${choice.min}–${choice.max} · ${reason}</span></div><button id="openLab">${labOpen ? 'CLOSE LAB' : `TRY ${prior} → ${choice.bid} ↗`}</button>`;
}
function originalOrder(row) {
  const cost=row.order.size*3;
  const players=row.seats.map((id,seat) => {
    const points=row.winner===seat ? row.bids[seat]-cost : 0;
    return `<div class="record-seat ${teamColor(id)}"><b>${esc(log.bots[id])} · ${id===0?'A':'B'} / SEAT ${seat+1}</b><span>Bid <strong>${row.bids[seat] ?? 'PASS'}</strong> · cap ${row.before[seat]} → ${row.capacity[seat]} · +${points} pts</span></div>`;
  }).join('');
  return `<div class="original-order"><div><b>ORIGINAL ORDER ${row.order.number}</b><span>${row.order.size} ${unit(row.order.size)} · cost ${cost} · ceiling ${row.order.ceiling}</span></div>${players}</div>`;
}
function decisionProof(row) {
  const cost=row.order.size*3;
  const choices=row.seats.map((id,seat)=>{
    const name=log.bots[id], cap=row.before[seat];
    const legal=cap<row.order.size?'No bid: capacity too low':row.order.ceiling<=cost?'No bid: ceiling ≤ cost':`Legal ${cost+1}–${row.order.ceiling}`;
    return `<div><b>${id===0?'A':'B'} ${esc(name)} · seat ${seat+1}</b><span>${legal} · bid <strong>${row.bids[seat]??'PASS'}</strong></span></div>`;
  }).join('');
  const award=row.winner===null?'NO AWARD · no valid bids':`${row.seats[row.winner]===0?'A':'B'} ${esc(log.bots[row.seats[row.winner]])} · ${row.bids[row.winner]} − ${cost} = +${row.bids[row.winner]-cost} pts · capacity ${row.before[row.winner]} → ${row.capacity[row.winner]}`;
  return `<div class="decision-proof"><div class="decision-cost"><small>ORDER COST</small><b>${row.order.size} × 3 = ${cost}</b></div>${choices}<div class="decision-award"><small>AWARD · SEAT 1 WINS TIES</small><b>${award}</b></div></div>`;
}
function pairedTrail() {
  return `<div class="paired-trail"><div class="paired-title"><b>TWO-LEG TRAIL</b><span><i class="key apricot"></i> A <i class="key lime"></i> B <i class="key none"></i> NO AWARD · seats swap · select to reveal</span></div>${[0,1].map(leg=>`<div class="paired-row"><b>LEG ${leg+1}</b><div class="outcomes">${log.rows.slice(leg*30,leg*30+30).map((r,i)=>outcomeCell(r,leg*30+i,leg+1,false)).join('')}</div></div>`).join('')}</div>`;
}
function liveResult(row) {
  if (row.winner === null) return 'No award · no valid bids';
  const winner=row.winner, other=1-winner, name=log.bots[row.seats[winner]];
  const comparison=!row.valid[other] ? `${row.bids[winner]} wins · rival passed` :
    row.bids[winner]===row.bids[other] ? `${row.bids[winner]} ties · seat 1 priority` : `${row.bids[winner]} beats ${row.bids[other]}`;
  return `${name} wins · ${comparison} · +${row.bids[winner]-row.order.size*3} pts`;
}
function capacityPath(index, alternative) {
  const items=[];
  for (let i=index+1;i<log.rows[index].leg*30;i++) {
    const a=log.rows[i], b=alternative.rows[i], size=a.order.size;
    for (let seat=0;seat<2;seat++) {
      const oldFit=a.before[seat]>=size, newFit=b.before[seat]>=size;
      if (oldFit===newFit) continue;
      const id=a.seats[seat], points=r => r.winner===seat ? r.bids[seat]-size*3 : 0;
      const delta=points(b)-points(a);
      items.push({order:a.order.number,name:log.bots[id],id,oldFit,newFit,oldCap:a.before[seat],newCap:b.before[seat],size,delta});
    }
  }
  if (!items.length) return '<div class="capacity-path">No later order changed whether either bot had enough capacity.</div>';
  const earned=[0,1].map(id=>items.filter(x=>x.id===id && !x.oldFit && x.newFit && x.delta>0).reduce((n,x)=>n+x.delta,0));
  const describe=x=>`<span><strong>#${x.order} ${esc(x.name)} ${x.id===0?'A':'B'}</strong> ${x.oldFit?'fit':'could not fit'} → ${x.newFit?'fits':'cannot fit'} (${x.oldCap} → ${x.newCap}; needs ${x.size}) · ${signed(x.delta)} pts</span>`;
  const missed=items.filter(x=>x.oldFit && !x.newFit && x.delta<0);
  const stories=missed.slice(0,2).map(x=>{
    const r=alternative.rows[(log.rows[index].leg-1)*30+x.order-1];
    const other=r.winner===null ? '' : ` ${log.bots[r.seats[r.winner]]} wins +${r.bids[r.winner]-r.order.size*3} there.`;
    const wins=items.filter(y=>y.id===x.id && y.order>x.order && !y.oldFit && y.newFit && y.delta>0);
    const later=wins.length ? ` Those ${x.newCap} units later earn ${wins.reduce((n,y)=>n+y.delta,0)} pts on ${wins.map(y=>'#'+y.order).join(', ')}.` : '';
    return `${x.name} has ${x.newCap} left and needs ${x.size} at #${x.order}.${other}${later}`;
  });
  const fallback=`Newly affordable orders earned ${log.bots[0]} A +${earned[0]} and ${log.bots[1]} B +${earned[1]} pts.`;
  return `<div class="capacity-path"><b>CAPACITY TRADEOFF</b><span class="path-total">${esc(stories.length?stories.join(' '):fallback)}</span><details><summary>Inspect ${items.length} affordability changes</summary>${items.map(describe).join('<br>')}</details></div>`;
}
function findTurningCases() {
  const result=[];
  log.rows.forEach((row,index)=> {
    const choice=Counterfactual.winningBid(log,index); if (!choice) return;
    const rip=Counterfactual.ripple(log,index,choice.seat,choice.bid);
    const swing=rip.lead-rip.base;
    if (swing) result.push({index,seat:choice.seat,bid:choice.bid,swing,base:rip.base,lead:rip.lead,reversal:rip.base*rip.lead<0});
  });
  return result.sort((a,b)=>Number(b.reversal)-Number(a.reversal)||Math.abs(b.swing)-Math.abs(a.swing)||a.index-b.index);
}
function turningPanel() {
  if (!turningCases) return '<button id="turningFind" class="turning-find">FIND TURNING POINTS ↗</button>';
  return `<div class="turning-overlay"><div class="turning-panel" role="dialog" aria-modal="true" aria-labelledby="turningTitle"><div class="turning-head"><b id="turningTitle">BEST LEGAL COUNTERBIDS · ${turningCases.length} CASES</b><button id="turningClose">CLOSE</button></div><p>One best price to win each order, ranked by winner reversal then absolute lead change. This is not a list of all bids.</p><div class="turning-list">${turningCases.length ? turningCases.map(c=>{const r=log.rows[c.index], name=log.bots[r.seats[c.seat]], old=r.bids[c.seat]??'PASS';return `<button data-turn-index="${c.index}" data-turn-seat="${c.seat}" data-turn-bid="${c.bid}">L${r.leg} #${r.order.number} · ${esc(name)} ${old} → ${c.bid}<b>Lead change ${signed(c.swing)} · final lead ${signed(c.lead)}${c.reversal?' · REVERSAL':''}</b></button>`;}).join('') : '<span>No winning counterbid changes the final lead in this duel.</span>'}</div></div></div>`;
}
function labView(full) {
  if (!cursor) return '<div class="lab-empty">Reveal an order to experiment with a bid.</div>';
  const index=cursor-1, row=log.rows[index];
  if (labLog !== log || labIndex !== index) { labLog=log; labIndex=index; labSeat=0; labBid=row.bids[0]; labInspect=null; }
  const bounds=Counterfactual.bounds(row,labSeat), preview=Counterfactual.preview(log,index,labSeat,labBid);
  if (full) return rippleLab(index,row,bounds);
  return `<section class="bid-lab"><div class="lab-heading"><div><span class="eyebrow">POST-REVEAL ONLY · ORIGINAL LOG UNCHANGED</span><h2>Counterfactual bid lab</h2></div><span class="lab-order">LEG ${row.leg} · ORDER ${row.order.number}</span></div><div class="lab-grid"><div class="lab-controls"><label>CHANGE ONE SEAT <select id="labSeat"><option value="0" ${labSeat===0?'selected':''}>Seat 1 · ${esc(log.bots[row.seats[0]])} (${row.seats[0]===0?'A':'B'})</option><option value="1" ${labSeat===1?'selected':''}>Seat 2 · ${esc(log.bots[row.seats[1]])} (${row.seats[1]===0?'A':'B'})</option></select></label><div class="bid-adjust"><button id="labMinus" ${!bounds.canBid?'disabled':''} aria-label="Decrease bid">−</button><strong>${labBid === null ? 'PASS' : labBid}</strong><button id="labPlus" ${!bounds.canBid?'disabled':''} aria-label="Increase bid">+</button><button id="labPass">PASS</button><button id="labReset">RESET</button></div><div class="original-bid">${esc(log.bots[row.seats[labSeat]])} · ${row.bids[labSeat] ?? 'PASS'} → ${labBid ?? 'PASS'}</div><p>${bounds.canBid ? `Legal bid ${bounds.min}–${bounds.max} or pass.` : `Only pass is legal: ${row.before[labSeat] < row.order.size ? 'insufficient capacity' : 'ceiling does not exceed cost'}.`}</p></div><div class="lab-outcomes"><div><small>ORIGINAL</small><b>${esc(Counterfactual.explain(row,log.bots))}</b></div><div><small>WITH CHANGED BID</small><b>${esc(Counterfactual.explain(preview,log.bots))}</b></div></div></div><button id="labFull">SEE FULL DUEL EFFECT ↗</button></section>`;
}
/* Replay only: one changed bid, traced order by order to the final lead. */
function rippleLab(index, row, bounds) {
  const me=row.seats[labSeat], meName=log.bots[me], say=v => v ?? 'PASS', letter=id => id === 0 ? 'A' : 'B';
  const rip=Counterfactual.ripple(log,index,labSeat,labBid), changed=labBid !== row.bids[labSeat];
  const victor = t => t[0] === t[1] ? 'Draw' : `${log.bots[t[0] > t[1] ? 0 : 1]} (${t[0] > t[1] ? 'A' : 'B'}) wins`;
  const award = o => o.bot === null ? '<span class="nobody">No award</span>' : `<span class="${teamColor(o.bot)}">${esc(log.bots[o.bot])} ${o.bid} → +${o.points}</span>`;
  const delta = (n,id) => `<span class="${n ? teamColor(id) : 'zero'}">${n ? signed(n) : '·'}</span>`;
  const chips=Counterfactual.sweep(log,index,labSeat).map(c => `<button class="chip ${c.lead > 0 ? 'up' : c.lead < 0 ? 'down' : 'even'} ${c.bid === labBid ? 'on' : ''} ${c.original ? 'was' : ''}" data-bid="${c.bid ?? 'pass'}" aria-label="${c.bid === null ? 'Pass' : 'Bid ' + c.bid}: final lead ${signed(c.lead)}${c.winsOrder ? ', wins this order' : ''}${c.original ? ', original bid' : ''}"><b>${say(c.bid)}</b><span>${signed(c.lead)}</span>${c.winsOrder ? '<i></i>' : ''}</button>`).join('');
  const controls=`<div class="ripple-controls"><select id="labSeat" aria-label="Seat to change">${[0,1].map(s => `<option value="${s}" ${labSeat === s ? 'selected' : ''}>Seat ${s+1} · ${esc(log.bots[row.seats[s]])} (${letter(row.seats[s])})</option>`).join('')}</select><div class="bid-adjust"><button id="labMinus" ${!bounds.canBid ? 'disabled' : ''} aria-label="Decrease bid">−</button><strong>${say(labBid)}</strong><button id="labPlus" ${!bounds.canBid ? 'disabled' : ''} aria-label="Increase bid">+</button><button id="labPass">PASS</button><button id="labReset">RESET</button></div><p>${bounds.canBid ? `Legal ${bounds.min}–${bounds.max} or pass` : `Only pass is legal: ${row.before[labSeat] < row.order.size ? 'insufficient capacity' : 'ceiling does not exceed cost'}`}</p></div>`;
  const sweep=`<div class="sweep"><small>${esc(meName.toUpperCase())}'S FINAL LEAD FOR EVERY LEGAL BID ON ORDER ${row.order.number}<br><i></i> WINS THIS ORDER · DASHED = ORIGINAL</small><div class="chips">${chips}</div></div>`;
  let body;
  if (!changed) body=`<div class="ripple-idle"><b>Original bid ${say(labBid)} · final ${log.totals[0]} : ${log.totals[1]} · ${esc(victor(log.totals))}.</b> Pick another bid above to trace how it changes capacity, later orders and the final lead.</div>`;
  else {
    const swing=rip.lead-rip.base, took=rip.row.winner === labSeat, had=row.winner === labSeat;
    const headline=took && !had ? `${meName} takes the order` : had && !took ? `${meName} gives up the order` : 'Order winner unchanged';
    const own=rip.totals[me]-log.totals[me], other=rip.totals[1-me]-log.totals[1-me];
    const verdict=`<div class="verdict ${swing > 0 ? 'good' : swing < 0 ? 'bad' : 'flat'}"><div><small>1 · ORDER ${row.order.number} · ${esc(meName.toUpperCase())} ${say(row.bids[labSeat])} → ${say(labBid)}</small><strong>${esc(headline)}</strong><span>${esc(Counterfactual.explain(rip.row,log.bots))}</span></div><div><small>2 · FINAL DUEL · A : B</small><strong>${log.totals[0]} : ${log.totals[1]} <em>→</em> ${rip.totals[0]} : ${rip.totals[1]}</strong><span>${esc(victor(log.totals))} → ${esc(victor(rip.totals))}</span></div><div class="lead"><small>3 · ${esc(meName.toUpperCase())}'S FINAL LEAD</small><strong>${signed(rip.base)} <em>→</em> ${signed(rip.lead)}</strong><span><b>${swing > 0 ? 'PAYS OFF' : swing < 0 ? 'BACKFIRES' : 'NO NET EFFECT'} ${signed(swing)}</b> · ${esc(meName)} ${signed(own)} pts, ${esc(log.bots[1-me])} ${signed(other)} pts</span></div></div>`;
    const rows=rip.steps.map(s => `<button class="ripple-row ${labInspect === s.index ? 'on' : ''}" data-ledger-inspect="${s.index}" aria-label="Leg ${s.leg}, order ${s.order}: ${esc(s.causes.join('; '))}"><span><b>#${s.order}</b> ${s.size} ${unit(s.size)}</span><span class="why">${esc(s.causes.join(' · '))}</span>${award(s.original)}${award(s.alternative)}${delta(s.delta[0],0)}${delta(s.delta[1],1)}<span class="lead ${s.lead > 0 ? 'up' : s.lead < 0 ? 'down' : 'zero'}">${signed(s.lead)}</span></button>`).join('');
    const detail = r => `seat 1 cap ${r.before[0]} → ${r.capacity[0]}, seat 2 cap ${r.before[1]} → ${r.capacity[1]}`;
    const step=rip.steps.find(s=>s.index===labInspect);
    const inspect=step ? `<div class="inspection">ORDER ${step.order} · ${esc(step.causes.join(' · '))}<br>ORIGINAL: ${esc(Counterfactual.explain(log.rows[labInspect],log.bots))} · ${esc(detail(log.rows[labInspect]))}<br>WHAT-IF: ${esc(Counterfactual.explain(rip.rows[labInspect],log.bots))} · ${esc(detail(rip.rows[labInspect]))}</div>` : '';
    const strip=rip.steps.map(s=>{const change=s.delta[me]-s.delta[1-me];return `<button class="step-chip ${change>0?'up':change<0?'down':'even'} ${labInspect===s.index?'on':''}" data-inspect="${s.index}" aria-label="Inspect leg ${s.leg}, order ${s.order}, ${esc(meName)} lead change ${signed(change)}"><b>#${s.order}</b><span>${signed(change)}</span></button>`;}).join('');
    const ledger=ledgerOpen ? `<div class="ledger-overlay"><section class="ledger-dialog" role="dialog" aria-modal="true" aria-labelledby="ledgerTitle"><div class="ledger-top"><div><h2 id="ledgerTitle">Full ripple ledger</h2><p>Point changes by order · projected final lead after each step</p></div><button id="ledgerClose">CLOSE</button></div><div class="ledger-scroll"><div class="ripple"><div class="ripple-row head"><span>ORDER</span><span>WHY IT CHANGED</span><span>ORIGINAL · BID → PTS</span><span>WHAT-IF · BID → PTS</span><span>Δ A</span><span>Δ B</span><span>FINAL LEAD</span></div><div class="ripple-row start"><span></span><span class="why">Original duel · A ${esc(log.bots[0])} ${log.totals[0]} : ${log.totals[1]} ${esc(log.bots[1])} B · other leg unchanged</span><span></span><span></span><span></span><span></span><span class="lead">${signed(rip.base)}</span></div>${rows}</div></div>${inspect || '<p class="ledger-prompt">Select a row to inspect its original and what-if outcomes and capacities.</p>'}</section></div>` : '';
    body=verdict + capacityPath(index,rip) + (rip.steps.length ? `<div class="step-strip"><div class="step-label">${esc(meName.toUpperCase())} · LEAD CHANGE PER ORDER</div><div class="step-list">${strip}</div><button id="ledgerOpen">ALL CHANGES (${rip.steps.length}) ↗</button></div>${ledgerOpen?'':inspect}${ledger}` : `<div class="ripple-idle">This bid changes no points: the same seat still wins order ${row.order.number} at the same price, so capacity and every later order stay as they were.</div>`);
  }
  return `<section class="bid-lab ripple-lab"><div class="lab-heading"><div><span class="eyebrow">POST-REVEAL ONLY · ORIGINAL LOG UNCHANGED</span><h2>What if one bid changed? <em>Leg ${row.leg} · order ${row.order.number}</em></h2>${turningPanel()}</div>${controls}</div>${sweep}${body}</section>`;
}
function whatIfStrip(alt, legRows, leg) {
  const cells=legRows.map((row,i) => {
    const index=(leg-1)*30+i, b=alt.rows[index], who=r => r.winner === null ? -1 : r.seats[r.winner];
    if (index < cursor-1) return '<i class="same"></i>';
    return `<i class="${who(b) < 0 ? 'none' : teamColor(who(b))} ${who(b) !== who(row) ? 'flip' : ''}">${row.order.number}</i>`;
  }).join('');
  return `<div class="outcomes whatif">${cells}</div>`;
}

function duelView(replay) {
  const r = log.rows[Math.max(0, cursor - 1)], atStart = cursor === 0;
  const leg = atStart ? 1 : r.leg, seq = atStart ? 0 : r.order.number;
  const seats = leg === 1 ? [0,1] : [1,0], scores = atStart ? [0,0] : r.scores, caps = atStart ? [24,24] : r.capacity;
  const totals = [0,0];
  if (leg === 2) log.rows[29].seats.forEach((id, seat) => totals[id] = log.rows[29].scores[seat]);
  seats.forEach((id, seat) => totals[id] += scores[seat]);
  let ribbon = atStart ? 'Ready for the first sealed bids' : replay ? Counterfactual.explain(r,log.bots) : liveResult(r);
  const final = cursor === 60 ? (totals[0] === totals[1] ? 'DUEL DRAW' : `DUEL WINNER: ${log.bots[totals[0] > totals[1] ? 0 : 1]}`) : 'RUNNING TOTAL';
  const legRows = log.rows.slice((leg - 1) * 30, leg * 30);
  const lab = replay || labOpen ? labView(replay) : '';
  const alt = replay && !atStart && labBid !== r.bids[labSeat] ? Counterfactual.run(log,cursor-1,labSeat,labBid) : null;
  return `<div class="broadcast-head"><div><div class="eyebrow">${replay ? 'REPLAY / DECISION ANALYSIS' : 'LIVE / SEALED BID AUCTION'}</div><h1>${replay ? 'Match replay' : 'One bid can change the duel'}</h1><p>30 orders played twice · 24 capacity reset each leg</p></div><div class="identity"><span>ACTIVE SEED <b>${esc(log.seed)}</b></span><span>LOG HASH <b>${E.logHash(log).toUpperCase()}</b></span></div></div>
  <div class="duel-layout"><aside class="setup panel"><div class="paneltop"><span>NEW DUEL DRAFT</span><span>01 / 02</span></div><label>BOT A<select id="botA">${E.names.map(n=>option(n,botA)).join('')}</select></label><label>BOT B<select id="botB">${E.names.map(n=>option(n,botB)).join('')}</select></label><label>DRAFT SEED<input id="seed" value="${esc(seed)}" maxlength="40"></label><button class="primary full" id="newDuel">OPEN DUEL ↗</button><div class="setup-note">Same sequence, swapped seats. Each leg starts with 24 capacity.</div><div class="quick-actions"><button id="export">EXPORT JSON ↓</button><label class="file-button">IMPORT JSON ↑<input id="import" type="file" accept="application/json,.json"></label><button id="botInterface">BOT INTERFACE ↗</button></div><div id="message" role="status"></div>${replay ? `<label>FINISHED DUELS<select id="history"><option value="">Choose saved duel</option>${history.map((d,i)=>`<option value="${i}">${esc(d.bots.join(' / '))} · ${esc(d.seed)} · ${E.logHash(d).toUpperCase()}</option>`).join('')}</select></label>` : ''}</aside>
  <section class="stage"><div class="stage-top"><div><span class="eyebrow">${replay ? 'ANALYSING' : 'NOW DELIVERING'}</span><h2>${atStart ? 'READY' : `ORDER ${String(seq).padStart(2,'0')}`} <em>/ 30</em></h2></div><div class="leg">LEG ${leg} / 2 ${leg === 2 ? '· SEATS SWAPPED' : ''}</div></div>${replay ? '' : `<div class="match">${teamCard(r,0,atStart,scores,caps,seats)}<div class="order">${parcelArt()}<div class="order-details"><span>ORDER SIZE <strong>${atStart ? '—' : r.order.size} <small>${atStart ? 'UNITS' : unit(r.order.size).toUpperCase()}</small></strong></span><span>CEILING <strong>${atStart ? '—' : r.order.ceiling} <small>PTS</small></strong></span><span>UNIT COST <strong>3 <small>PTS</small></strong></span></div></div>${teamCard(r,1,atStart,scores,caps,seats)}</div>`}
  <div class="result"><span>${replay && !atStart ? 'ORIGINAL · ' : ''}${esc(ribbon)}</span><b>${replay ? 'ORIGINAL ' : ''}${esc(final)} · A ${esc(log.bots[0])} ${totals[0]} : ${totals[1]} ${esc(log.bots[1])} B</b></div>${replay && !atStart ? originalOrder(r) : ''}${!atStart && !replay ? `<div class="bid-hint">${bidSuggestion(cursor-1)}</div>` : ''}${lab}<div class="timeline"><div class="timeline-title"><span>LEG ${leg} / OUTCOME BY ORDER${alt ? ` · TOP ORIGINAL · BOTTOM WHAT-IF FROM ORDER ${r.order.number} · WHITE OUTLINE = WINNER CHANGED` : ''}</span><span><i class="key ${teamColor(0)}"></i>A ${esc(log.bots[0])} <i class="key ${teamColor(1)}"></i>B ${esc(log.bots[1])} <i class="key none"></i>NO AWARD</span></div><div class="outcomes">${legRows.map((row,i)=>outcomeCell(row,(leg-1)*30+i,leg,!!alt)).join('')}</div>${alt ? whatIfStrip(alt,legRows,leg) : ''}</div>
  <div class="controls"><button id="back" aria-label="Step back">←</button><button id="play">${timer ? 'Ⅱ PAUSE' : '▶ PLAY'}</button><button id="next" aria-label="Step forward">→</button><input id="scrub" aria-label="Duel position" type="range" min="0" max="60" value="${cursor}"><span>${String(cursor).padStart(2,'0')} / 60</span><button id="finish">END »</button></div></section></div>`;
}
function developerView() {
  return `<div class="section-heading"><div><div class="eyebrow">DEVELOPER / WORKBENCH</div><h1>Bot interface &amp; logs</h1><p>Deterministic inputs, inspectable results, portable JSON.</p></div><div class="identity"><span>LOG HASH <b>${E.logHash(log).toUpperCase()}</b></span></div></div><div class="dev-grid"><section class="panel dev"><div class="paneltop"><span>BOT INTERFACE</span><span>engine.js</span></div><pre>bid(name, state) → integer | null

state = { size, ceiling, capacity,
          remaining, number, seed, leg }

cost = size × 3
valid: cost &lt; bid ≤ ceiling
       capacity ≥ size</pre><p>Built-ins: Sprint, Margin, Tactic, Fixed Random, Reserve and Dispatch. Add a deterministic branch in <b>bid()</b> and its name in <b>names</b>. The opponent's bid and capacity are never exposed.</p></section><section class="panel dev"><div class="paneltop"><span>DUEL LOG / JSON</span><span>FULL 60 ORDERS</span></div><p>Export the current duel or import a previously exported log. The importer regenerates and verifies every decision before opening replay.</p><div class="dev-actions"><button class="primary" id="export">EXPORT JSON ↓</button><label class="file-button">IMPORT JSON ↑<input id="import" type="file" accept="application/json,.json"></label></div><div id="message" role="status">Seed, bids, decisions, capacity and scores travel together.</div></section></div>`;
}
function exportDuelLog() {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([DuelLogIO.exportText(log)],{type:'application/json'}));
  a.download = 'botarena-duel.json'; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
async function importDuelLog(event) {
  try {
    const rebuilt = DuelLogIO.importText(await event.target.files[0].text());
    stop(); resetLeagueContext(); log = rebuilt; [botA,botB] = rebuilt.bots; seed = rebuilt.seed; cursor = 60; clearLab(); remember(); page = 'replay'; render();
  } catch(err) { document.querySelector('#message').textContent = 'Import rejected: ' + err.message; }
}
function render() {
  document.body.dataset.page = page;
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('active', b.dataset.page === page));
  app.innerHTML = page === 'arena' || page === 'replay' ? duelView(page === 'replay') : page === 'league' ? LeagueWorkbench.render(leagueAnchor ?? log.seed) : page === 'compare' ? CompareInspector.render(log.seed) : developerView();
  if (page === 'league') LeagueWorkbench.bind(leagueAnchor ?? log.seed,render,match=>{stop();log=match;[botA,botB]=match.bots;seed=match.seed;cursor=60;clearLab();fromLeague=true;page='replay';render();window.scrollTo(0,0);});
  if (page === 'arena' && cursor>0) document.querySelector('.result').insertAdjacentHTML('beforebegin',decisionProof(log.rows[cursor-1]));
  if (page === 'arena') document.querySelector('.timeline').outerHTML=pairedTrail();
  if ((page === 'arena' || page === 'replay') && cursor>0) document.querySelector('.stage-top').insertAdjacentHTML('beforeend',`<button id="otherLeg">SAME ORDER · LEG ${cursor<=30?2:1} ↔</button>`);
  if (page === 'replay' && fromLeague) document.querySelector('.stage-top').insertAdjacentHTML('beforeend','<button id="backLeague">← MATCH DESK</button>');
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
    const otherLeg=document.querySelector('#otherLeg');
    if(otherLeg) otherLeg.onclick=()=>{stop();cursor=cursor<=30?cursor+30:cursor-30;refreshLab();};
    const backLeague=document.querySelector('#backLeague');
    if(backLeague) backLeague.onclick=()=>{stop();page='league';fromLeague=false;render();window.scrollTo(0,0);};
    const openLab = document.querySelector('#openLab');
    if (openLab) openLab.onclick = () => { stop(); labOpen = !labOpen; labFull = false; if (labOpen) { const choice=Counterfactual.winningBid(log,cursor-1); labLog=log; labIndex=cursor-1; labSeat=choice ? choice.seat : 0; labBid=choice ? choice.bid : log.rows[cursor-1].bids[0]; labInspect=null; } render(); };
    const fullButton = document.querySelector('#labFull');
    if (fullButton) fullButton.onclick = () => { stop(); page = 'replay'; labFull = true; render(); window.scrollTo(0,0); };
    const seatChoice = document.querySelector('#labSeat');
    const turningFind=document.querySelector('#turningFind');
    if (turningFind) { turningFind.onfocus=stop; turningFind.onclick=()=>{stop();turningCases=findTurningCases();render();document.querySelector('#turningClose').focus();}; }
    const turningClose=document.querySelector('#turningClose');
    if (turningClose) { turningClose.onclick=()=>{turningCases=null;render();document.querySelector('#turningFind')?.focus();}; document.querySelector('.turning-panel').onkeydown=e=>{if(e.key==='Escape')turningClose.click();}; }
    document.querySelectorAll('[data-turn-index]').forEach(button=>button.onclick=()=>{
      stop(); cursor=Number(button.dataset.turnIndex)+1; labIndex=cursor-1; labLog=log;
      labSeat=Number(button.dataset.turnSeat); labBid=Number(button.dataset.turnBid); labInspect=null; turningCases=null; render(); window.scrollTo(0,0);
    });
    if (seatChoice) {
      seatChoice.onchange = e => { labSeat=Number(e.target.value); labBid=log.rows[cursor-1].bids[labSeat]; refreshLab(); };
      document.querySelector('#labMinus').onclick = () => { const b=Counterfactual.bounds(log.rows[cursor-1],labSeat); labBid = labBid === null ? b.max : Math.max(b.min,labBid-1); refreshLab(); };
      document.querySelector('#labPlus').onclick = () => { const b=Counterfactual.bounds(log.rows[cursor-1],labSeat); labBid = labBid === null ? b.min : Math.min(b.max,labBid+1); refreshLab(); };
      document.querySelector('#labPass').onclick = () => { labBid=null; refreshLab(); };
      document.querySelector('#labReset').onclick = () => { labBid=log.rows[cursor-1].bids[labSeat]; refreshLab(); };
      document.querySelectorAll('[data-inspect]').forEach(button => button.onclick = () => { const i=Number(button.dataset.inspect); labInspect = labInspect === i ? null : i; render(); });
      document.querySelectorAll('[data-ledger-inspect]').forEach(button => button.onclick = () => { labInspect=Number(button.dataset.ledgerInspect); render(); document.querySelector('#ledgerClose')?.focus(); });
      document.querySelectorAll('[data-bid]').forEach(button => button.onclick = () => { labBid = button.dataset.bid === 'pass' ? null : Number(button.dataset.bid); refreshLab(); });
    }
    const ledgerButton=document.querySelector('#ledgerOpen');
    if (ledgerButton) ledgerButton.onclick=()=>{stop();ledgerOpen=true;render();document.querySelector('#ledgerClose').focus();};
    const ledgerClose=document.querySelector('#ledgerClose');
    if (ledgerClose) { ledgerClose.onclick=()=>{ledgerOpen=false;labInspect=null;render();document.querySelector('#ledgerOpen')?.focus();}; document.querySelector('.ledger-dialog').onkeydown=e=>{if(e.key==='Escape')ledgerClose.click();}; }
    document.querySelector('#back').onclick = () => { stop(); cursor = Math.max(0,cursor-1); refreshLab(); };
    document.querySelector('#next').onclick = () => { stop(); cursor = Math.min(60,cursor+1); if (cursor === 60) remember(); refreshLab(); };
    document.querySelector('#finish').onclick = () => { stop(); cursor = 60; remember(); refreshLab(); };
    const slider = document.querySelector('#scrub');
    slider.oninput = e => { stop(); cursor = Number(e.target.value); document.querySelector('.controls span').textContent = `${String(cursor).padStart(2,'0')} / 60`; };
    slider.onchange = () => { if (cursor === 60) remember(); refreshLab(); };
    document.querySelectorAll('[data-position]').forEach(b => b.onclick = () => { stop(); cursor = Number(b.dataset.position); if (cursor === 60) remember(); refreshLab(); });
    document.querySelector('#play').onclick = () => { if (timer) stop(); else { labOpen=false; if (cursor === 60) cursor = 0; timer = setInterval(() => { cursor++; if (cursor >= 60) { cursor = 60; stop(); remember(); } render(); }, 450); } render(); };
    const historySelect = document.querySelector('#history');
    if (historySelect) historySelect.onchange = e => { if (e.target.value === '') return; stop(); resetLeagueContext(); log = history[Number(e.target.value)]; [botA,botB] = log.bots; seed = log.seed; cursor = 60; clearLab(); render(); };
  }
  if (page === 'compare') CompareInspector.bind(log.seed, render);
}
document.querySelectorAll('nav button').forEach(b => b.onclick = () => { stop(); const next=b.dataset.page; if(next==='league' && !(page==='replay' && fromLeague)) leagueAnchor=log.seed; page=next; if (page === 'arena') {clearLab();fromLeague=false;} render(); window.scrollTo(0,0); });
render();
