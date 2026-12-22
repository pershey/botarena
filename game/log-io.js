/* Round-trip the unchanged duel format; regenerate before accepting an import. */
const DuelLogIO = {
  exportText(log) { return JSON.stringify(log, null, 2); },
  importText(text) {
    const data = JSON.parse(text);
    if (!data || !Array.isArray(data.bots) || data.bots.length !== 2 ||
        !data.bots.every(n => BotArena.names.includes(n)) || typeof data.seed !== 'string') throw Error('Invalid bot or seed');
    const rebuilt = BotArena.duel(data.bots[0], data.bots[1], data.seed);
    if (JSON.stringify(rebuilt) !== JSON.stringify(data)) throw Error('Log does not match its seed and bots');
    return rebuilt;
  }
};
