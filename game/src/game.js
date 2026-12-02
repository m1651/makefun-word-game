// game.js — MUTATE, the word-mutation lab: game state, timer, scoring,
// screen flow and the deterministic screenshot states (?shot=start|play|end).
import { START_WORDS } from './words.js';
import { validateAttempt, legalNextWords, pickVolatile } from './mutate.js';

export const TIME_LIMIT = 90; // seconds per game
export const CHAIN_GOAL = 10; // mutations to complete the chain
export const MAX_STRIKES = 3;
export const HINT_COST = 5;

// ---- seeded random (mulberry32) so screenshots are reproducible ----
function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') ?? 1) || 1;
const random = seededRandom(seed * 2654435761);

// ---- DOM ----
const $ = (id) => document.getElementById(id);
const howtoEl = $('howto');
const playEl = $('play');
const endEl = $('end');
const scoreEl = $('score');
const chainCountEl = $('chainCount');
const clockEl = $('clock');
const strikesEl = $('strikes');
const timerBarEl = $('timerBar');
const wordTilesEl = $('wordTiles');
const wordHintEl = $('wordHint');
const volatileEl = $('volatileLetters');
const guessInput = $('guessInput');
const feedbackEl = $('feedback');
const chainListEl = $('chainList');
const chainGoalEl = $('chainGoal');

// ---- state ----
const game = {
  phase: 'howto', // 'howto' | 'playing' | 'over'
  seedWord: '',
  current: '',
  chain: [], // { word, mutation, points, volatileHit }
  used: new Set(),
  volatile: new Set(),
  score: 0,
  strikes: 0,
  volatileHits: 0,
  timeLeft: TIME_LIMIT,
  timerId: null,
  frozen: false, // screenshot modes freeze the clock
  lastMutation: null,
};

function showSection(which) {
  howtoEl.hidden = which !== 'howto';
  playEl.hidden = which !== 'play';
  endEl.hidden = which !== 'end';
}

function renderHud() {
  scoreEl.textContent = String(game.score);
  chainCountEl.textContent = `${game.chain.length} / ${CHAIN_GOAL}`;
  const t = Math.max(0, Math.ceil(game.timeLeft));
  clockEl.textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  timerBarEl.style.width = `${(game.timeLeft / TIME_LIMIT) * 100}%`;
  timerBarEl.classList.toggle('low', game.timeLeft <= 15);
  strikesEl.textContent = '✕'.repeat(game.strikes).padEnd(MAX_STRIKES, '—');
}

function renderWordTiles() {
  wordTilesEl.innerHTML = '';
  const word = game.current.toUpperCase();
  const m = game.lastMutation;
  for (let i = 0; i < word.length; i++) {
    const tile = document.createElement('span');
    tile.className = 'tile';
    tile.textContent = word[i];
    if (m && m.kind === 'swap' && i === m.at) tile.classList.add('changed');
    if (m && m.kind === 'add' && i === m.at) tile.classList.add('added');
    if (game.volatile.has(word[i].toLowerCase())) tile.classList.add('volatile');
    wordTilesEl.appendChild(tile);
  }
  const neighbours = legalNextWords(game.current, game.used).length;
  wordHintEl.textContent = game.chain.length >= CHAIN_GOAL
    ? 'Chain complete!'
    : `${neighbours} legal mutation${neighbours === 1 ? '' : 's'} from here — swap, add or drop one letter.`;
}

function renderChain(listEl) {
  listEl.innerHTML = '';
  const seedLi = document.createElement('li');
  seedLi.className = 'seed';
  seedLi.textContent = game.seedWord.toUpperCase();
  listEl.appendChild(seedLi);
  for (const step of game.chain) {
    const sep = document.createElement('span');
    sep.className = 'chain-sep';
    sep.textContent = '→';
    listEl.appendChild(sep);
    const li = document.createElement('li');
    const word = step.word.toUpperCase();
    const m = step.mutation;
    for (let i = 0; i < word.length; i++) {
      const span = document.createElement('span');
      span.textContent = word[i];
      if ((m.kind === 'swap' || m.kind === 'add') && i === m.at) span.className = 'chg';
      li.appendChild(span);
    }
    const pts = document.createElement('span');
    pts.className = 'pts';
    pts.textContent = `+${step.points}`;
    li.appendChild(pts);
    listEl.appendChild(li);
  }
}

function setFeedback(text, kind) {
  feedbackEl.textContent = text;
  feedbackEl.className = `feedback ${kind}`;
}

function describeMutation(m) {
  if (m.kind === 'swap') return `swapped ${m.from.toUpperCase()} → ${m.to.toUpperCase()}`;
  if (m.kind === 'add') return `added ${m.to.toUpperCase()}`;
  return `dropped ${m.from.toUpperCase()}`;
}

// ---- game flow ----
function startGame() {
  const startWord = START_WORDS[Math.floor(random() * START_WORDS.length)];
  game.seedWord = startWord;
  game.current = startWord;
  game.chain = [];
  game.used = new Set([startWord]);
  game.volatile = pickVolatile(random);
  game.score = 0;
  game.strikes = 0;
  game.volatileHits = 0;
  game.timeLeft = TIME_LIMIT;
  game.lastMutation = null;
  game.phase = 'playing';
  game.frozen = false;

  volatileEl.innerHTML = '';
  for (const letter of game.volatile) {
    const chip = document.createElement('span');
    chip.className = 'vol-letter';
    chip.textContent = letter.toUpperCase();
    volatileEl.appendChild(chip);
  }
  chainGoalEl.textContent = `— ${CHAIN_GOAL} to complete`;
  guessInput.value = '';
  showSection('play');
  setFeedback('Mutate the word above by exactly one letter.', 'info');
  renderHud();
  renderWordTiles();
  renderChain(chainListEl);

  clearInterval(game.timerId);
  game.timerId = setInterval(() => {
    if (game.frozen || game.phase !== 'playing') return;
    game.timeLeft -= 0.25;
    renderHud();
    if (game.timeLeft <= 0) endGame('time');
  }, 250);
  guessInput.focus();
}

function applyValidAttempt(result) {
  game.current = result.word;
  game.used.add(result.word);
  game.chain.push({
    word: result.word,
    mutation: result.mutation,
    points: result.points,
    volatileHit: result.volatileHit,
  });
  game.score += result.points;
  if (result.volatileHit) game.volatileHits++;
  game.lastMutation = result.mutation;
  const volNote = result.volatileHit ? ' Volatile letter — points doubled!' : '';
  const bonusNote = result.lengthBonus > 0 || result.streakBonus > 0
    ? ` (incl. +${result.lengthBonus + result.streakBonus} bonus)`
    : '';
  setFeedback(
    `${result.word.toUpperCase()} — ${describeMutation(result.mutation)}! +${result.points} pts.${bonusNote}${volNote}`,
    'good',
  );
  renderHud();
  renderWordTiles();
  renderChain(chainListEl);
  if (game.chain.length >= CHAIN_GOAL) endGame('complete');
}

function applyBadAttempt(result, attempt) {
  game.strikes++;
  guessInput.classList.remove('shake');
  void guessInput.offsetWidth; // restart the shake animation
  guessInput.classList.add('shake');
  const shown = (attempt || '').trim().toUpperCase();
  const messages = {
    'same-word': `That's the same word — mutate it! (${MAX_STRIKES - game.strikes} strike${MAX_STRIKES - game.strikes === 1 ? '' : 's'} left)`,
    repeat: `“${shown}” is already in your chain. (${MAX_STRIKES - game.strikes} strikes left)`,
    'not-a-word': `“${shown}” isn't in the lab dictionary. (${MAX_STRIKES - game.strikes} strikes left)`,
    'not-one-letter': `“${shown}” is more than one mutation — change, add or drop exactly ONE letter. (${MAX_STRIKES - game.strikes} strikes left)`,
    empty: 'Type a word first.',
  };
  setFeedback(messages[result.reason] ?? 'That mutation failed.', 'bad');
  renderHud();
  if (game.strikes >= MAX_STRIKES) endGame('strikes');
}

function submitAttempt() {
  if (game.phase !== 'playing') return;
  const attempt = guessInput.value;
  const result = validateAttempt(game.current, attempt, game.used, game.volatile, game.chain.length);
  if (result.ok) {
    applyValidAttempt(result);
    guessInput.value = '';
  } else if (result.reason === 'empty') {
    setFeedback('Type a word first.', 'info');
  } else {
    applyBadAttempt(result, attempt);
  }
  guessInput.focus();
}

function showHint() {
  if (game.phase !== 'playing') return;
  const options = legalNextWords(game.current, game.used);
  if (options.length === 0) {
    setFeedback('No legal mutation exists from here — the chain is stuck.', 'bad');
    return;
  }
  const pick = options[Math.floor(random() * options.length)];
  game.score = Math.max(0, game.score - HINT_COST);
  setFeedback(`Hint: ${pick.word.toUpperCase()} works (${describeMutation(pick.mutation)}). −${HINT_COST} pts.`, 'info');
  renderHud();
  guessInput.value = pick.word;
  guessInput.focus();
  guessInput.select();
}

function endGame(reason) {
  clearInterval(game.timerId);
  game.phase = 'over';
  const titles = {
    complete: 'Chain complete — the lab salutes you!',
    time: "Time's up — the reaction cooled.",
    strikes: 'Three strikes — the experiment fizzled.',
  };
  const lines = {
    complete: `You grew a full chain of ${CHAIN_GOAL} mutations from ${game.seedWord.toUpperCase()} before the clock ran out.`,
    time: `The 90 seconds ran out with ${game.chain.length} mutation${game.chain.length === 1 ? '' : 's'} grown from ${game.seedWord.toUpperCase()}.`,
    strikes: `Three invalid mutations ended the run with ${game.chain.length} mutation${game.chain.length === 1 ? '' : 's'} grown from ${game.seedWord.toUpperCase()}.`,
  };
  $('endTitle').textContent = titles[reason];
  $('endLine').textContent = lines[reason];
  $('finalScore').textContent = String(game.score);
  $('statChain').textContent = String(game.chain.length);
  const best = game.chain.reduce((a, b) => (b.points > (a?.points ?? -1) ? b : a), null);
  $('statBest').textContent = best ? `${best.word.toUpperCase()} +${best.points}` : '—';
  const longest = [...game.chain.map((s) => s.word), game.seedWord].reduce((a, b) => (b.length > a.length ? b : a), game.seedWord);
  $('statLongest').textContent = longest.toUpperCase();
  $('statVolatile').textContent = String(game.volatileHits);
  renderChain($('finalChain'));
  showSection('end');
}

// ---- wiring ----
$('startBtn').addEventListener('click', startGame);
$('againBtn').addEventListener('click', startGame);
$('mutateForm').addEventListener('submit', (e) => { e.preventDefault(); submitAttempt(); });
$('hintBtn').addEventListener('click', showHint);
guessInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); submitAttempt(); }
  if (e.key === 'Escape') guessInput.value = '';
});
document.addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() === 'r' && game.phase === 'over') startGame();
});

// ---- deterministic screenshot states ----
// ?shot=play&seed=N: a game mid-chain with a candidate word typed in.
// ?shot=end&seed=N: a finished game on the results screen.
// The clock is frozen in both so the screenshot is stable.
function applyScriptedChain(count) {
  for (let i = 0; i < count; i++) {
    const options = legalNextWords(game.current, game.used);
    if (options.length === 0) break;
    const pick = options[Math.floor(random() * options.length)];
    const result = validateAttempt(game.current, pick.word, game.used, game.volatile, game.chain.length);
    if (!result.ok) break;
    applyValidAttempt(result);
  }
}

if (shot === 'play' || shot === 'end') {
  startGame();
  game.frozen = true;
  clearInterval(game.timerId);
  if (shot === 'play') {
    applyScriptedChain(4);
    game.timeLeft = 47;
    const options = legalNextWords(game.current, game.used);
    if (options.length > 0) guessInput.value = options[0].word;
    const last = game.chain[game.chain.length - 1];
    if (last) {
      setFeedback(
        `${last.word.toUpperCase()} — ${describeMutation(last.mutation)}! +${last.points} pts. One letter at a time — keep the chain growing.`,
        'good',
      );
    }
    renderHud();
  } else {
    applyScriptedChain(CHAIN_GOAL);
    if (game.phase !== 'over') endGame('complete');
  }
}

// Debug / driver hook: the screenshot driver reads the live state.
window.__mutateGame = {
  state: () => ({
    phase: game.phase,
    score: game.score,
    chain: game.chain.length,
    current: game.current,
    seedWord: game.seedWord,
    strikes: game.strikes,
    timeLeft: Math.round(game.timeLeft),
    volatile: [...game.volatile],
    legalMoves: legalNextWords(game.current, game.used).length,
  }),
  start: startGame,
  submit: (word) => { guessInput.value = word; submitAttempt(); },
};
