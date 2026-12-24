/* Round robin of complete two-leg duels, with traceable per-seed records. */
const LeagueWorkbench = (() => {
  let mode='single', selection=0, baseSeed=null, records=[];
  function calculate(seed) {
    const seeds=mode==='series'?[seed,seed+'-2',seed+'-3']:[seed];
    const table=BotArena.names.map(name=>({name,w:0,d:0,l:0,points:0,score:0,played:0}));
    const games=[];
    seeds.forEach(s=>BotArena.names.forEach((a,i)=>BotArena.names.slice(i+1).forEach((b,offset)=>{
      const j=i+offset+1, duel=BotArena.duel(a,b,s), x=table[i],y=table[j];
      x.score+=duel.totals[0];y.score+=duel.totals[1];x.played++;y.played++;
      if(duel.totals[0]===duel.totals[1]) {x.d++;y.d++;x.points++;y.points++;}
      else {const win=duel.totals[0]>duel.totals[1]?x:y, lose=win===x?y:x;win.w++;win.points+=3;lose.l++;}
      games.push(duel);
    })));
    table.sort((a,b)=>b.points-a.points || b.score/b.played-a.score/a.played || a.name.localeCompare(b.name));
    return {seeds,table,games};
  }
  function render(seed) {
    if(baseSeed!==seed){baseSeed=seed;selection=0;}
    const d=calculate(seed);records=d.games;selection=Math.min(selection,records.length-1);const match=records[selection];
    return `<div class="league-heading"><div><div class="eyebrow">LEAGUE / ${d.games.length} COMPLETE DUELS</div><h1>Standings &amp; match desk</h1><p>Each pairing plays 30 orders twice with seats swapped.</p></div><div class="league-modes"><button id="leagueSingle" aria-pressed="${mode==='single'}">ONE SEED</button><button id="leagueSeries" aria-pressed="${mode==='series'}">THREE SEEDS</button><span>${d.seeds.map(esc).join(' · ')}</span></div></div><div class="league-layout"><section class="panel league-table"><div class="paneltop"><span>SIX COURIERS · 3 POINTS WIN / 1 DRAW</span><span>${d.seeds.length} SEED${d.seeds.length>1?'S':''}</span></div><table><thead><tr><th>BOT</th><th>W</th><th>D</th><th>L</th><th>AVG</th><th>PTS</th></tr></thead><tbody>${d.table.map((r,i)=>`<tr><td><div class="league-identity"><span class="league-rank">${i+1}</span>${courierPortrait(r.name)}<b>${esc(r.name)}</b></div></td><td>${r.w}</td><td>${r.d}</td><td>${r.l}</td><td>${(r.score/r.played).toFixed(1)}</td><td class="league-pts"><div class="league-points"><b>${r.points}</b><span><i style="width:${r.points/(r.played*3)*100}%"></i></span></div></td></tr>`).join('')}</tbody></table><div class="league-foot">Average points per two-leg duel · sorted by league points then average</div></section><section class="panel match-desk"><div class="paneltop"><span>INVESTIGATE A MATCH</span><span>${selection+1} / ${d.games.length}</span></div><label for="leagueMatch">PAIRING AND SEED</label><select id="leagueMatch">${d.games.map((g,i)=>`<option value="${i}" ${i===selection?'selected':''}>${esc(g.bots[0])} vs ${esc(g.bots[1])} · ${esc(g.seed)}</option>`).join('')}</select><div class="match-result"><span>FINAL · BOTH LEGS</span><strong>${match.totals[0]} <i>:</i> ${match.totals[1]}</strong><b>${esc(match.bots[0])} <i>vs</i> ${esc(match.bots[1])}</b></div><div class="match-meta"><span>SEED <b>${esc(match.seed)}</b></span><span>LOG HASH <b>${BotArena.logHash(match).toUpperCase()}</b></span></div><button id="leagueReplay" class="primary">OPEN EXACT REPLAY ↗</button><p>Replay uses this match’s exact bots and seed. Return to the league to investigate another pairing.</p></section></div>`;
  }
  function bind(seed,renderPage,openReplay) {
    document.querySelector('#leagueSingle').onclick=()=>{mode='single';selection=0;renderPage();};
    document.querySelector('#leagueSeries').onclick=()=>{mode='series';selection=0;renderPage();};
    document.querySelector('#leagueMatch').onchange=e=>{selection=Number(e.target.value);renderPage();};
    document.querySelector('#leagueReplay').onclick=()=>openReplay(records[selection]);
  }
  return {calculate,render,bind};
})();
