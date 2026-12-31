// Run with: node --test
const test = require('node:test'), assert = require('node:assert');
const G = require('./game.js');

let seed = 7;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const int = (a, b) => a + Math.floor(rand() * (b - a + 1));
const pairs = B => {
  const s = new Set();
  B.at.forEach((p, c) => { if (G.matchRight(B, c)) s.add(p + 'r'); if (G.matchDown(B, c)) s.add(p + 'd'); });
  return s;
};
const complete = B => assert.deepStrictEqual([...B.at].sort((a, b) => a - b), B.at.map((_, i) => i));

test('no matches right after a shuffle, 2x2 to 10x10', () => {
  for (let m = 2; m <= 10; m++) for (let n = 2; n <= 10; n++) for (let k = 0; k < 10; k++) {
    const B = G.shuffle(m, n, rand);
    complete(B); assert.equal(G.countMatches(B), 0);
  }
});

test('random moves keep every piece; groups break only when reported', () => {
  let moves = 0, splits = 0;
  for (let k = 0; k < 400; k++) {
    const B = G.shuffle(int(2, 8), int(2, 8), rand);
    for (let i = 0; i < 40; i++) {
      // Half the time make a helpful move, so large groups form.
      const cell = int(0, B.at.length - 1), p = B.at[cell];
      let dc = int(-B.m, B.m), dr = int(-B.n, B.n);
      if (rand() < .5) { dc = p % B.m - cell % B.m; dr = Math.floor(p / B.m) - Math.floor(cell / B.m); }
      const { id, list } = G.components(B), mine = list[id[cell]], d = G.clamp(B, mine, dc, dr);
      const r = G.move(B, cell, dc, dr);
      if (!r) continue;
      const before = pairs(B), old = B.at;
      B.at = r.at; complete(B); moves++; splits += r.split;
      for (const c of mine) assert.equal(B.at[G.shift(B, c, ...d)], old[c], 'dragged group moves as one');
      const after = pairs(B);
      if (!r.split) for (const e of before) assert(after.has(e), 'group broke without being reported');
    }
  }
  console.log(`${moves} moves, ${splits} broke a group`);
});

test('dragging each group home always solves the puzzle', () => {
  for (let k = 0; k < 600; k++) {
    const B = G.shuffle(int(2, 10), int(2, 10), rand);
    let guard = 0;
    while (!G.solved(B)) {
      const wrong = B.at.map((p, c) => c).filter(c => B.at[c] !== c);
      const c = wrong[int(0, wrong.length - 1)], p = B.at[c];
      const homeBefore = B.at.map((p, i) => i).filter(i => B.at[i] === i);
      B.at = G.move(B, c, p % B.m - c % B.m, Math.floor(p / B.m) - Math.floor(c / B.m)).at;
      assert(homeBefore.every(i => B.at[i] === i));
      assert(++guard <= B.at.length);
    }
  }
});

test('undersized drag does nothing', () => {
  assert.equal(G.move(G.shuffle(3, 3, rand), 0, 0, 0), null);
  assert.equal(G.move(G.shuffle(3, 3, rand), 0, -2, -1), null);
});
