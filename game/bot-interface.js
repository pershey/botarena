/* The public bot interface intentionally exposes only the caller's visible state. */
const BotInterface = {
  bid(name, visibleState) { return BotArena.bid(name, visibleState); },
  fields: ['size', 'ceiling', 'capacity', 'remaining', 'number', 'seed', 'leg']
};
