/* Post-reveal analysis. This module never changes the source duel. */
const Counterfactual = (() => {
  function bounds(row, seat) {
    return {min: row.order.size * 3 + 1, max: row.order.ceiling,
      canBid: row.before[seat] >= row.order.size && row.order.ceiling > row.order.size * 3};
  }
  function explain(row, bots) {
    const reasons = row.bids.map((bid, seat) => {
      if (bid !== null) return `bid ${bid}`;
      if (row.before[seat] < row.order.size) return 'pass: insufficient capacity';
      if (row.order.ceiling <= row.order.size * 3) return 'pass: ceiling does not exceed cost';
      return 'pass';
    });
    if (row.winner === null) return `No award · ${reasons.join(' / ')}`;
    const name = `${bots[row.seats[row.winner]]} (seat ${row.winner + 1})`;
    const profit = row.bids[row.winner] - row.order.size * 3;
    const why = row.valid[0] && row.valid[1] && row.bids[0] === row.bids[1]
      ? 'tie · seat 1 priority' : row.valid[1 - row.winner] ? 'lowest valid bid' : reasons[1 - row.winner];
    return `${name} wins · ${why} · ${row.bids[row.winner]} − ${row.order.size * 3} = +${profit} pts`;
  }
  function preview(log, index, seat, bid) {
    if (!Number.isInteger(index) || index < 0 || index >= 60 || ![0,1].includes(seat)) throw Error('Invalid order or seat');
    const original = log.rows[index], limit = bounds(original, seat);
    if (bid !== null && (!limit.canBid || !Number.isInteger(bid) || bid < limit.min || bid > limit.max)) throw Error('Bid must be valid or pass');
    const bids = original.bids.slice(); bids[seat] = bid;
    const previous = original.order.number === 1 ? [0,0] : log.rows[index - 1].scores;
    const result = BotArena.resolve(original.order, bids, original.before, previous);
    return {...original, bids, before: original.before.slice(), ...result};
  }
  function run(log, index, seat, bid) {
    const altered = preview(log,index,seat,bid), end = altered.leg * 30;
    const rows = log.rows.slice(); rows[index] = altered;
    let capacity = altered.capacity.slice(), scores = altered.scores.slice();
    for (let i = index + 1; i < end; i++) {
      const original = log.rows[i], order = original.order, seats = original.seats;
      const bids = seats.map((id, s) => BotInterface.bid(log.bots[id], {...order, capacity:capacity[s], remaining:31-order.number, seed:log.seed, leg:altered.leg-1}));
      const before = capacity.slice(), result = BotArena.resolve(order,bids,capacity,scores);
      capacity = result.capacity; scores = result.scores;
      rows[i] = {leg:altered.leg, order, seats:seats.slice(), bids, before, ...result};
    }
    const totals = [0,0];
    for (const last of [rows[29], rows[59]]) last.seats.forEach((id,s) => { totals[id] += last.scores[s]; });
    const changes = [];
    for (let i=index; i<end; i++) {
      const a=log.rows[i], b=rows[i];
      const winner = r => r.winner === null ? null : r.seats[r.winner];
      if (winner(a) !== winner(b)) changes.push({index:i, leg:a.leg, order:a.order.number, original:winner(a), alternative:winner(b)});
    }
    return {row:altered, rows, totals, changes};
  }
  function winningBid(log, index) {
    const row=log.rows[index]; if (row.winner === null) return null;
    const seat=1-row.winner, limit=bounds(row,seat), rival=row.bids[row.winner];
    if (!limit.canBid) return null;
    const max=Math.min(limit.max, rival-(seat===0 ? 0 : 1));
    return max < limit.min ? null : {seat, min:limit.min, max, bid:max};
  }
  function needed(log, index) {
    const row=log.rows[index]; if (row.winner === null) return 'No winner: inspect either seat.';
    const seat=1-row.winner, limit=bounds(row,seat);
    const name=`${log.bots[row.seats[seat]]} (seat ${seat+1})`;
    if (!limit.canBid) return `${name} could not bid: ${row.before[seat] < row.order.size ? 'insufficient capacity' : 'ceiling does not exceed cost'}.`;
    const choice=winningBid(log,index);
    if (!choice) return `${name} had no legal winning bid (cost ${row.order.size*3}; seat 1 wins ties).`;
    return `${name} could win with ${choice.min}–${choice.max}${seat===0 ? ' (tie priority)' : ' (must underbid seat 1)'}.`;
  }
  /* Points one order pays, indexed by bot (0 = A, 1 = B), not by seat. */
  function gains(row) {
    const points=[0,0];
    if (row.winner !== null) points[row.seats[row.winner]] = row.bids[row.winner] - row.order.size*3;
    return points;
  }
  /* Why one seat acted differently on a later order: always traced to its capacity. */
  function cause(log, a, b, seat, isSource) {
    const name=log.bots[a.seats[seat]], was=a.bids[seat], now=b.bids[seat], say=v => v === null ? 'pass' : v;
    if (was === now) return null;
    if (isSource) return `${name} bids ${say(now)} instead of ${say(was)}`;
    const cap=`${b.before[seat]} capacity (was ${a.before[seat]})`;
    if (now === null) return b.before[seat] < a.order.size ? `${name} has ${cap}, needs ${a.order.size}: cannot bid` : `${name} has ${cap}: passes`;
    if (was === null) return `${name} still has ${cap}: bids ${now}`;
    return `${name} has ${cap}: bids ${now}, not ${was}`;
  }
  /* The chain from one changed bid to the final lead of the bot that changed it.
     steps lists every order of the leg whose points moved; lead is that bot's
     projected final margin after each step, starting from base (the original). */
  function ripple(log, index, seat, bid) {
    const alt=run(log,index,seat,bid), me=log.rows[index].seats[seat], end=alt.row.leg*30, steps=[];
    const base=log.totals[me]-log.totals[1-me], who=r => r.winner === null ? null : r.seats[r.winner];
    let lead=base;
    for (let i=index; i<end; i++) {
      const a=log.rows[i], b=alt.rows[i], before=gains(a), after=gains(b), delta=[after[0]-before[0], after[1]-before[1]];
      if (!delta[0] && !delta[1]) continue;
      lead += delta[me]-delta[1-me];
      steps.push({index:i, leg:a.leg, order:a.order.number, size:a.order.size,
        causes:[0,1].map(s => cause(log,a,b,s,i===index && s===seat)).filter(Boolean),
        original:{bot:who(a), bid:a.winner === null ? null : a.bids[a.winner], points:before[who(a)] || 0},
        alternative:{bot:who(b), bid:b.winner === null ? null : b.bids[b.winner], points:after[who(b)] || 0},
        delta, lead, winnerChanged:who(a) !== who(b)});
    }
    return {...alt, me, base, lead, steps};
  }
  /* Final lead of the bidding bot for every legal bid (and pass) on one order. */
  function sweep(log, index, seat) {
    const row=log.rows[index], limit=bounds(row,seat), me=row.seats[seat], bids=[null];
    if (limit.canBid) for (let bid=limit.min; bid<=limit.max; bid++) bids.push(bid);
    return bids.map(bid => {
      const alt=run(log,index,seat,bid);
      return {bid, lead:alt.totals[me]-alt.totals[1-me], winsOrder:alt.row.winner===seat, original:bid===row.bids[seat]};
    });
  }
  return {bounds, preview, run, explain, needed, winningBid, ripple, sweep};
})();
