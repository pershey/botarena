# BotArena / Delivery Lab

[![make.fun · u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/pershey/botarena/rank.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/pershey/botarena/reward.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)

Open `game/index.html` in desktop Chrome. No server, installation, build, or network is needed. Pick two bots and a seed, then step or play the 60-order duel. Each 30-order sequence is repeated with seats swapped and capacity reset; seat 1 wins ties. Select the colored order cells or drag the position slider to inspect a decision. Finished duels are kept in browser-local history when storage is available; open them from Replay, or recreate one with its seed and bot choices. The hash identifies the complete JSON log. JSON export and import are available in the duel and Developer screens; imports are checked against a deterministic regeneration before use.

The leaderboard plays each reference pair once as a two-leg duel on the chosen seed. Comparison pits Tactic and Tactic v2 against the same three opponents on three shared seeds: the selected seed, that seed with `-2`, and that seed with `-3`. The score totals sum the three duels per opponent. The filterable order list shows winner changes and changes to the winning bid's profit, including when the winner stays the same.

## Bot interface

`bid(name, state)` in `game/engine.js` returns an integer bid or `null` to pass. `state` contains `size`, `ceiling`, `capacity`, `remaining`, `number`, `seed`, and `leg`; it does not contain the rival's bid or capacity. Add a deterministic branch to `bid` and its name to `names`. A bid must exceed `size * 3`, be at most `ceiling`, and fit the bot's capacity. The engine validates all bids independently. Use only state-derived randomness.

Run `node main.ts` in the program harness, or set `MAKEFUN_OUTPUT_DIR` to a local output directory for a trial. It copies the static app and captured screenshots and creates the dossier using the included unchanged kit library.
