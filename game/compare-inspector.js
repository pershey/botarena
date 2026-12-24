/* Paired, read-only comparison. All details come from the two actual duel logs. */
const CompareInspector = (() => {
  let xBot='Tactic', yBot='Tactic v2';
  const versions = ['Sprint','Margin','Tactic','Tactic v2','Fixed Random','Reserve','Dispatch'];
  function opponentsForSelection() { return BotArena.names.filter(n=>n!==xBot && n!==yBot).slice(0,3); }
  let filters = {opponent:'all', seed:'', type:'all'}, selected = null, experimentSeed = null;
  function gain(row, id) {
    return row.winner !== null && row.seats[row.winner] === id ? row.bids[row.winner] - row.order.size * 3 : 0;
  }
  function winner(row) { return row.winner === null ? null : row.seats[row.winner]; }
  function data(seed) {
    const opponents=opponentsForSelection();
    const seeds = [seed, seed+'-2', seed+'-3'], summary = opponents.map(name => ({name,x:0,y:0})), changes=[];
    seeds.forEach(s => opponents.forEach((opponent,p) => {
      const x=BotArena.duel(xBot,opponent,s), y=BotArena.duel(yBot,opponent,s);
      summary[p].x+=x.totals[0]; summary[p].y+=y.totals[0];
      x.rows.forEach((a,i) => {
        const b=y.rows[i], diff=gain(b,0)-gain(a,0), flip=winner(a)!==winner(b);
        const pointsChanged=gain(a,0)!==gain(b,0) || gain(a,1)!==gain(b,1);
        if (!flip && !pointsChanged) return;
        changes.push({key:`${p}|${seeds.indexOf(s)}|${i}`,seed:s,opponent,index:i,x:a,y:b,dx:diff,flip, xLog:x,yLog:y});
      });
    }));
    return {seeds,summary,changes,opponents};
  }
  function visible(d) { return d.changes.filter(c => (filters.opponent==='all'||filters.opponent===c.opponent) && (filters.seed===''||filters.seed===c.seed) && (filters.type==='all'||(filters.type==='winner'?c.flip:!c.flip))); }
  function choose(d) {
    const list=visible(d);
    if (!list.some(c=>c.key===selected)) selected=list.slice().sort((a,b)=>Math.abs(b.dx)-Math.abs(a.dx))[0]?.key ?? null;
    return {list, current:list.find(c=>c.key===selected)};
  }
  function select(value) { selected=value; }
  function setFilter(key,value) { filters[key]=value; selected=null; }
  function clear() { filters={opponent:'all',seed:'',type:'all'}; selected=null; }
  function move(d,delta) { const {list}=choose(d); if (!list.length) return; const i=list.findIndex(c=>c.key===selected); selected=list[(i+delta+list.length)%list.length].key; }
  function option(value,label,current) { return `<option value="${esc(value)}" ${value===current?'selected':''}>${esc(label)}</option>`; }
  function card(c,row,version) {
    const candidate=row.seats.indexOf(0), rival=1-candidate;
    const reason=Counterfactual.explain(row,[version==='X'?xBot:yBot,c.opponent]);
    const line=(seat,label) => `<div class="inspect-bot"><b>${label} · seat ${seat+1}</b><span>bid <strong>${row.bids[seat] ?? 'PASS'}</strong></span><span>capacity ${row.before[seat]} → ${row.capacity[seat]}</span><span>profit <b>+${gain(row,row.seats[seat])}</b></span></div>`;
    return `<div class="version-card"><div class="version-head"><b>VERSION ${version}</b><span>${esc(reason)}</span></div>${line(candidate,'CANDIDATE')}${line(rival,'OPPONENT')}</div>`;
  }
  function render(seed) {
    if (experimentSeed !== seed) { clear(); experimentSeed=seed; }
    const d=data(seed), {list,current}=choose(d), x=d.summary.reduce((n,r)=>n+r.x,0), y=d.summary.reduce((n,r)=>n+r.y,0);
    const rows=list.map(c=>`<button class="compare-row ${c.key===selected?'selected':''}" data-compare-key="${c.key}" aria-pressed="${c.key===selected}"><span>${esc(c.opponent)} · ${esc(c.seed)} · L${c.x.leg} #${c.x.order.number}</span><b>${signed(c.dx)} pts</b></button>`).join('');
    let detail='<div class="compare-empty">No changed orders match these filters. Clear filters to see the full experiment.</div>';
    if (current) {
      const r=current.x, start=(r.leg-1)*30;
      const split=current.xLog.rows.slice(start,current.index).findIndex((a,i)=>a.capacity.some((n,s)=>n!==current.yLog.rows[start+i].capacity[s]));
      const nowDifferent=r.before.some((n,s)=>n!==current.y.before[s]);
      const differences=r.before.map((n,s)=>{
        const m=current.y.before[s]; if(n===m)return null;
        const fit=n<r.order.size && m>=r.order.size ? `X lacks ${r.order.size-n}; Y can fit` : m<r.order.size && n>=r.order.size ? `Y lacks ${r.order.size-m}; X can fit` : 'both have the same fit status';
        return `Seat ${s+1}: X ${n}, Y ${m}; needs ${r.order.size} (${fit})`;
      }).filter(Boolean);
      let history='No earlier after-order capacity split in this leg.';
      if (split>=0) {
        const a=current.xLog.rows[start+split], b=current.yLog.rows[start+split];
        history=`<details><summary>First capacity split: leg ${r.leg}, order ${a.order.number}${nowDifferent?'':' · capacities have since reconverged'}</summary><p>X: ${esc(Counterfactual.explain(a,[xBot,current.opponent]))} · capacity ${a.capacity.join(' / ')}<br>Y: ${esc(Counterfactual.explain(b,[yBot,current.opponent]))} · capacity ${b.capacity.join(' / ')}</p></details>`;
      }
      const explanation=differences.length ? differences.join(' · ') : 'Both versions have the same capacities before this order.';
      detail=`<div class="inspector-top"><div><small>${esc(current.opponent)} · SEED ${esc(current.seed)}</small><h2>Leg ${r.leg} / order ${r.order.number}</h2><span>${r.order.size} ${unit(r.order.size)} · cost ${r.order.size*3} · ceiling ${r.order.ceiling}</span></div><div class="order-delta"><small>CANDIDATE PROFIT Δ</small><strong>${signed(current.dx)}</strong><span>Y minus X</span></div></div><div class="version-grid">${card(current,current.x,'X')}${card(current,current.y,'Y')}</div><div class="inspector-note"><b>${esc(explanation)}</b> ${current.flip?'The winner changed.':'The same winner earned a different margin.'}${history}</div>`;
    }
    return `<div class="compare-title"><div><div class="eyebrow">PAIRED EXPERIMENT · 3 OPPONENTS × 3 SEEDS</div><h1>Compare versions</h1><div class="version-picker"><label>X <select id="compareX">${versions.map(v=>option(v,v,xBot)).join('')}</select></label><label>Y <select id="compareY">${versions.map(v=>option(v,v,yBot)).join('')}</select></label><span>Identical orders · independent capacity</span></div></div><div class="delta-hero"><span>TOTAL CANDIDATE SCORE Δ</span><b>${signed(y-x)}</b><small>${x} X → ${y} Y</small></div></div><div class="compare-breakdown">${d.summary.map(r=>`<div><span>${esc(r.name)}</span><b>${signed(r.y-r.x)}</b><small>${r.x} → ${r.y}</small></div>`).join('')}<div><span>SHARED SEEDS</span><small>${d.seeds.map(esc).join(' · ')}</small></div></div><div class="compare-workspace"><section class="panel compare-browser"><div class="filter-row"><label>OPPONENT<select id="compareOpponent">${option('all','All',filters.opponent)}${d.opponents.map(v=>option(v,v,filters.opponent)).join('')}</select></label><label>SEED<select id="compareSeed">${option('','All',filters.seed)}${d.seeds.map(v=>option(v,v,filters.seed)).join('')}</select></label><label>CHANGE<select id="changeFilter">${option('all','All',filters.type)}${option('winner','Winner',filters.type)}${option('margin','Margin only',filters.type)}</select></label><button id="compareClear">CLEAR</button></div><div class="browser-header"><b>${list.length} CHANGED ORDERS</b><div><button id="comparePrev" aria-label="Previous change">←</button><button id="compareNext" aria-label="Next change">→</button></div></div><div class="compare-list">${rows || '<p>No matching changes.</p>'}</div></section><section class="panel compare-inspector">${detail}</section></div>`;
  }
  function bind(seed, rerender) {
    const d=data(seed);
    document.querySelector('#compareX').onchange=e=>{xBot=e.target.value;clear();rerender();};
    document.querySelector('#compareY').onchange=e=>{yBot=e.target.value;clear();rerender();};
    for (const [id,key] of [['compareOpponent','opponent'],['compareSeed','seed'],['changeFilter','type']]) document.querySelector('#'+id).onchange=e=>{setFilter(key,e.target.value);rerender();};
    document.querySelector('#compareClear').onclick=()=>{clear();rerender();};
    document.querySelector('#comparePrev').onclick=()=>{move(d,-1);rerender();};
    document.querySelector('#compareNext').onclick=()=>{move(d,1);rerender();};
    document.querySelectorAll('[data-compare-key]').forEach(b=>b.onclick=()=>{select(b.dataset.compareKey);rerender();});
    const active=document.querySelector('.compare-row.selected'), list=document.querySelector('.compare-list');
    if (active && list) list.scrollTop=Math.max(0,active.offsetTop-list.offsetTop-list.clientHeight/2+active.clientHeight/2);
  }
  return {data,render,bind};
})();
