// Photo tile puzzle: the rules only. Nothing here knows about the screen.
//
// A board is { m, n, at } with m columns, n rows.
// at[cell] = the piece in that cell. Cells and pieces are both numbered
// left to right, top to bottom, so the puzzle is solved when at[i] === i.
// Groups are never stored: pieces that touch the way they do in the photo
// always belong together, so groups can be worked out from the board.
const Game = (() => {
  // Do the pieces in two touching cells match? b is right of a, or below a.
  const matchRight = (B, c) => {
    const { m, at } = B;
    return c % m < m - 1 && at[c] % m < m - 1 && at[c + 1] === at[c] + 1;
  };
  const matchDown = (B, c) => {
    const { m, n, at } = B;
    return c + m < m * n && at[c + m] === at[c] + m;
  };

  const countMatches = B => B.at.reduce((s, _, c) => s + matchRight(B, c) + matchDown(B, c), 0);

  // Label every cell with a group number, looking only at cells in `only` if given.
  function components(B, only) {
    const { m } = B, id = B.at.map(() => -1), list = [];
    for (let s = 0; s < id.length; s++) {
      if (id[s] >= 0 || (only && !only.has(s))) continue;
      const cells = [s];
      id[s] = list.length;
      for (let i = 0; i < cells.length; i++) {
        const c = cells[i], near = [];
        if (matchRight(B, c)) near.push(c + 1);
        if (matchDown(B, c)) near.push(c + m);
        if (c % m && matchRight(B, c - 1)) near.push(c - 1);
        if (c >= m && matchDown(B, c - m)) near.push(c - m);
        for (const d of near) if (id[d] < 0 && (!only || only.has(d))) { id[d] = list.length; cells.push(d); }
      }
      list.push(cells);
    }
    return { id, list };
  }

  const solved = B => B.at.every((p, i) => p === i);

  function shuffle(m, n, rand = Math.random) {
    const N = m * n, B = { m, n, at: [...Array(N).keys()] };
    for (let tries = 0; tries < 400; tries++) {
      for (let i = N - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [B.at[i], B.at[j]] = [B.at[j], B.at[i]];
      }
      if (!countMatches(B)) return B;
    }
    B.at = [...Array(N).keys()].reverse(); // never has a match
    return B;
  }

  // Move one cell by (dc, dr); -1 if that leaves the board.
  const shift = (B, c, dc, dr) => {
    const x = c % B.m + dc, y = Math.floor(c / B.m) + dr;
    return x < 0 || y < 0 || x >= B.m || y >= B.n ? -1 : y * B.m + x;
  };

  // Limit a drag so the whole group stays on the board.
  function clamp(B, cells, dc, dr) {
    const xs = cells.map(c => c % B.m), ys = cells.map(c => Math.floor(c / B.m));
    return [
      Math.max(-Math.min(...xs), Math.min(B.m - 1 - Math.max(...xs), dc)) + 0,
      Math.max(-Math.min(...ys), Math.min(B.n - 1 - Math.max(...ys), dr)) + 0
    ];
  }

  // Every possible offset, those nearest to (pc, pr) first.
  function offsets(B, pc, pr) {
    const out = [];
    for (let r = 1 - B.n; r < B.n; r++) for (let c = 1 - B.m; c < B.m; c++) out.push([c, r]);
    return out.sort((a, b) => Math.hypot(a[0] - pc, a[1] - pr) - Math.hypot(b[0] - pc, b[1] - pr));
  }

  // Fit whole blocks of cells into the free cells. Returns Map(old cell -> new cell) or null.
  function fitWhole(B, blocks, free, offs) {
    const order = [...blocks].sort((a, b) => b.length - a.length), left = new Set(free), to = new Map();
    let budget = 20000;
    const place = i => {
      if (i === order.length) return true;
      for (const [dc, dr] of offs) {
        if (--budget < 0) return false;
        const dest = order[i].map(c => shift(B, c, dc, dr));
        if (!dest.every(d => left.has(d))) continue;
        dest.forEach((d, k) => { left.delete(d); to.set(order[i][k], d); });
        if (place(i + 1)) return true;
        dest.forEach(d => left.add(d));
      }
      return false;
    };
    return place(0) ? to : null;
  }

  // Last resort: keep placing the largest part that fits.
  function fitParts(B, cells, free, offs) {
    const rest = new Set(cells), left = new Set(free), to = new Map();
    while (rest.size) {
      let best = null;
      for (const block of components(B, rest).list)
        for (const [dc, dr] of offs) {
          const ok = block.filter(c => left.has(shift(B, c, dc, dr)));
          if (!best || ok.length > best.ok.length) best = { ok, dc, dr };
        }
      for (const c of best.ok) {
        const d = shift(B, c, best.dc, best.dr);
        to.set(c, d); left.delete(d); rest.delete(c);
      }
    }
    return to;
  }

  // Drag the group in `cell` by (dc, dr).
  // Returns { at, split } or null if nothing would move. split = a group had to break.
  function move(B, cell, dc, dr) {
    const { id, list } = components(B), G = list[id[cell]];
    [dc, dr] = clamp(B, G, dc, dr);
    if (!dc && !dr) return null;

    const offs = offsets(B, -dc, -dr);
    const build = maps => {
      const at = B.at.slice();
      for (const to of maps) for (const [a, b] of to) at[b] = B.at[a];
      return at;
    };
    const slide = (cells, x, y) => new Map(cells.map(c => [c, shift(B, c, x, y)]));
    const wholeGroups = cells => {
      const s = new Set(cells), ids = [...new Set(cells.map(c => id[c]))];
      return ids.every(g => list[g].every(c => s.has(c))) ? ids.map(g => list[g]) : null;
    };

    const main = slide(G, dc, dr), landed = new Set(main.values()), inG = new Set(G);
    const hit = [...landed].filter(c => !inG.has(c));
    const free = G.filter(c => !landed.has(c));

    // 1. Everything we land on moves, in one piece, into the space left behind.
    const whole = wholeGroups(hit);
    let to = whole && fitWhole(B, whole, free, offs);
    if (to) return { at: build([main, to]), split: false };

    // 2. We landed on part of a bigger group: slide all of it the opposite way.
    //    Never disturb pieces that already sit in their final cell, so the
    //    puzzle can always be finished by dragging each group home.
    const H = [...new Set(hit.map(c => id[c]))].flatMap(g => list[g]);
    const back = slide(H, -dc, -dr), backTo = new Set(back.values()), inH = new Set(H);
    if (![...backTo].some(c => c < 0 || landed.has(c))) {
      const pushed = [...backTo].filter(c => !inG.has(c) && !inH.has(c));
      const groups = wholeGroups(pushed);
      if (groups && pushed.every(c => B.at[c] !== c)) {
        const open = [...G, ...H].filter(c => !landed.has(c) && !backTo.has(c));
        to = fitWhole(B, groups, open, offs);
        if (to) return { at: build([main, back, to]), split: false };
      }
    }

    // 3. No way to keep it whole.
    return { at: build([main, fitParts(B, hit, free, offs)]), split: true };
  }

  return { matchRight, matchDown, countMatches, components, solved, shuffle, shift, clamp, move };
})();
if (typeof module !== 'undefined') module.exports = Game;
