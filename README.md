# MUTATE — the word-mutation lab

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/m1651/makefun-word-game/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/m1651/makefun-word-game/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

A complete, original browser word game that runs offline in desktop Chrome
from static files — no install, no network, keyboard and mouse.

## The game

There is no secret word to find: the word itself is the creature. You start
from a seed word (e.g. FIRE) and grow a living chain by mutating it — change,
add, or drop **exactly one letter** per move to form a new real English word
(FIRE → DIRE → DARE → BARE → BAKE…).

- **Scoring:** points come from the letter you changed (rarer letters pay
  more, Scrabble-style values). Three randomly chosen **volatile letters**
  pay double, plus length and streak bonuses.
- **Goal:** grow 10 mutations before the 90-second timer runs out.
- **Strikes:** three invalid mutations (not a word, more than one letter
  changed, a repeat, the same word) end the experiment.
- **Hint button** (−5 pts) reveals one legal move.
- The in-game how-to screen shows the rules, controls, scoring, and the
  twist, with a worked demo chain (PLANT → PLANK → FLANK). Every move gives
  readable feedback naming the exact mutation and points, and the end screen
  shows score, best mutation, longest word, volatile hits, and the full chain.

## How to play

Open `game/index.html` in desktop Chrome (or serve `game/` with any static
server). Type a word and press Enter (or click Submit) to mutate. `H` hints,
`R` restarts.

## Files

- `game/` — the game (index.html, style.css, src/*.js). 2,406-word dictionary.
- `screenshots/` — real renders of the game in a browser.
- `main.ts` — hand-in program: copies `game/` and `screenshots/` to the
  output and writes `dossier.json`.
- `vendor/makefun-game.ts` — the dossier house library, unchanged from the kit.
