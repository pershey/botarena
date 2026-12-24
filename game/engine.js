/* BotArena's deterministic sealed-bid simulation. No clock or external state is used. */
const BotArena = (() => {
  const names = ['Sprint', 'Margin', 'Tactic', 'Fixed Random', 'Reserve', 'Dispatch'];
  function hash(text) { let h = 2166136261; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619); return (h >>> 0).toString(16).padStart(8, '0'); }
  function random(seed) { let x = parseInt(hash(String(seed)), 16) || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; }; }
  function orders(seed) { const r = random(seed); return Array.from({length: 30}, (_, i) => ({number: i + 1, size: 1 + Math.floor(r() * 5), ceiling: 8 + Math.floor(r() * 21)})); }
  // A bot sees only its own capacity, the current order and the number of orders remaining.
  function bid(name, state) {
    const {size, ceiling, capacity, remaining, seed, leg, number} = state;
    const cost = size * 3; if (capacity < size || ceiling <= cost) return null;
    let offer;
    if (name === 'Sprint') offer = cost + 1 + (ceiling - cost > 6 ? 1 : 0);
    else if (name === 'Margin') offer = cost + Math.max(1, Math.floor((ceiling - cost) * .75));
    else if (name === 'Tactic') offer = cost + Math.max(1, Math.floor((ceiling - cost) * (capacity / Math.max(1, remaining) < 1 ? .7 : .35)));
    else if (name === 'Tactic v2') offer = cost + Math.max(1, Math.floor((ceiling - cost) * (capacity / Math.max(1, remaining) < 1.3 ? .84 : .48)));
    else if (name === 'Fixed Random') offer = cost + 1 + Math.floor(random(`${seed}|${leg}|${number}|${name}`)() * (ceiling - cost));
    else if (name === 'Reserve') offer = cost + Math.max(1, Math.floor((ceiling - cost) * (capacity < 10 && remaining > 8 ? .9 : .55)));
    else if (name === 'Dispatch') offer = cost + Math.max(1, Math.floor((ceiling - cost) * (size >= 4 ? .2 : remaining < 8 ? .3 : .65)));
    else throw new Error('Unknown bot');
    return Math.min(ceiling, offer);
  }
  function resolve(order, bids, capacities, scores) {
    const valid = bids.map((b, i) => Number.isInteger(b) && b > order.size * 3 && b <= order.ceiling && capacities[i] >= order.size);
    let winner = null;
    if (valid[0] && (!valid[1] || bids[0] <= bids[1])) winner = 0;
    else if (valid[1]) winner = 1;
    const nextCapacity = capacities.slice(), nextScores = scores.slice();
    if (winner !== null) { nextCapacity[winner] -= order.size; nextScores[winner] += bids[winner] - order.size * 3; }
    return {valid, winner, capacity: nextCapacity, scores: nextScores};
  }
  function duel(a, b, seed) {
    const sequence = orders(seed), rows = [], totals = [0, 0];
    for (let leg = 0; leg < 2; leg++) {
      const seats = leg === 0 ? [0, 1] : [1, 0], bots = [a, b]; let capacity = [24, 24], scores = [0, 0];
      for (const order of sequence) {
        const bids = seats.map((identity, seat) => bid(bots[identity], {...order, capacity: capacity[seat], remaining: 31 - order.number, seed, leg}));
        const before = capacity.slice(), result = resolve(order, bids, capacity, scores);
        capacity = result.capacity; scores = result.scores;
        rows.push({leg: leg + 1, order, seats: seats.slice(), bids, before, ...result});
      }
      seats.forEach((identity, seat) => { totals[identity] += scores[seat]; });
    }
    return {format: 'botarena-duel-v1', seed: String(seed), bots: [a, b], priority: 'seat 1', rows, totals};
  }
  function logHash(log) { return hash(JSON.stringify(log)); }
  function league(seed) {
    const table = names.map(name => ({name, wins: 0, draws: 0, losses: 0, points: 0, score: 0, played: 0}));
    for (let a = 0; a < names.length; a++) for (let b = a + 1; b < names.length; b++) {
      const d = duel(names[a], names[b], seed); const x = table[a], y = table[b]; x.score += d.totals[0]; y.score += d.totals[1]; x.played++; y.played++;
      if (d.totals[0] === d.totals[1]) { x.draws++; y.draws++; x.points++; y.points++; }
      else { const win = d.totals[0] > d.totals[1] ? x : y, lose = win === x ? y : x; win.wins++; win.points += 3; lose.losses++; }
    }
    return table.sort((a,b) => b.points - a.points || b.score / b.played - a.score / a.played || a.name.localeCompare(b.name));
  }
  return {names, hash, orders, bid, resolve, duel, logHash, league};
})();
