// mutate.js — the mutation rules of the lab: what counts as one mutation,
// how a mutation scores, and which letters are volatile this game.
import { WORD_SET, VOLATILE_POOL } from './words.js';

// Scrabble-style letter values: rarer letters pay more.
export const LETTER_VALUES = {
  a: 1, b: 3, c: 3, d: 2, e: 1, f: 4, g: 2, h: 4, i: 1, j: 8, k: 5, l: 1, m: 3,
  n: 1, o: 1, p: 3, q: 10, r: 1, s: 1, t: 1, u: 1, v: 4, w: 4, x: 8, y: 4, z: 10,
};

/**
 * Compare a word with the current word and decide whether it is exactly one
 * mutation away. Returns null when it is not, otherwise the mutation:
 *   { kind: 'swap' | 'add' | 'drop', at: index, from: letter|null, to: letter|null }
 * swap: one letter replaced (same length). add: one letter inserted.
 * drop: one letter removed.
 */
export function mutationBetween(current, next) {
  const a = current.toLowerCase();
  const b = next.toLowerCase();
  if (a === b) return null;
  if (Math.abs(a.length - b.length) > 1) return null;

  if (a.length === b.length) {
    let diff = -1;
    for (let i = 0; i < a.length; i++) {
      if (a[i] !== b[i]) {
        if (diff !== -1) return null;
        diff = i;
      }
    }
    if (diff === -1) return null;
    return { kind: 'swap', at: diff, from: a[diff], to: b[diff] };
  }

  // Lengths differ by one: the shorter word must be the longer one with a
  // single letter removed. Walk both, allowing one skip in the longer word.
  const longer = a.length > b.length ? a : b;
  const shorter = a.length > b.length ? b : a;
  const kind = a.length > b.length ? 'drop' : 'add';
  let i = 0;
  let j = 0;
  let skipped = -1;
  while (i < longer.length && j < shorter.length) {
    if (longer[i] === shorter[j]) { i++; j++; continue; }
    if (skipped !== -1) return null;
    skipped = i;
    i++;
  }
  if (skipped === -1) skipped = longer.length - 1;
  // The trailing letter of the longer word may be the skipped one.
  if (j < shorter.length) return null;
  const letter = longer[skipped];
  return kind === 'add'
    ? { kind: 'add', at: skipped, from: null, to: letter }
    : { kind: 'drop', at: skipped, from: letter, to: null };
}

/** Is `word` a real word in the lab dictionary? */
export function isRealWord(word) {
  return word.length >= 3 && WORD_SET.has(word.toLowerCase());
}

/**
 * Score one mutation. Points come from the letter that changed (rarer pays
 * more), doubled when that letter is volatile this game, plus a length bonus
 * for growing longer words and a streak bonus for long chains.
 */
export function scoreMutation(mutation, nextWord, volatile, chainLength) {
  const changed = mutation.to ?? mutation.from;
  let points = LETTER_VALUES[changed] ?? 1;
  let volatileHit = false;
  if (changed && volatile.has(changed)) {
    points *= 2;
    volatileHit = true;
  }
  const lengthBonus = Math.max(0, nextWord.length - 3) * 2;
  const streakBonus = chainLength >= 3 ? (chainLength - 2) * 2 : 0;
  return { points: points + lengthBonus + streakBonus, volatileHit, lengthBonus, streakBonus };
}

/**
 * Validate a player's attempted word against the current word and the chain
 * so far. Returns { ok: true, mutation, points, ... } or
 * { ok: false, reason: 'not-a-word' | 'not-one-letter' | 'repeat' | 'same-word', detail }.
 */
export function validateAttempt(current, attempt, usedWords, volatile, chainLength) {
  const word = attempt.trim().toLowerCase();
  if (!word) return { ok: false, reason: 'empty' };
  if (word === current.toLowerCase()) return { ok: false, reason: 'same-word' };
  if (usedWords.has(word)) return { ok: false, reason: 'repeat' };
  if (!isRealWord(word)) return { ok: false, reason: 'not-a-word' };
  const mutation = mutationBetween(current, word);
  if (!mutation) return { ok: false, reason: 'not-one-letter' };
  const scored = scoreMutation(mutation, word, volatile, chainLength);
  return { ok: true, word, mutation, ...scored };
}

/**
 * Find every legal next word from `current` that is not yet used.
 * Used by the Hint button and by the screenshot driver.
 */
export function legalNextWords(current, usedWords) {
  const out = [];
  for (const word of WORD_SET) {
    if (usedWords.has(word) || word === current) continue;
    const mutation = mutationBetween(current, word);
    if (mutation) out.push({ word, mutation });
  }
  return out.sort((a, b) => a.word.localeCompare(b.word));
}

/** Pick `count` distinct volatile letters for a game, seeded. */
export function pickVolatile(random, count = 3) {
  const shuffled = [...VOLATILE_POOL];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return new Set(shuffled.slice(0, count));
}
