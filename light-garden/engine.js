/* 光的花园 · 光线引擎与关卡生成（浏览器与 Node 共用，无依赖）
   颜色是三位掩码：1 红 2 绿 4 蓝；7 为白光。角度单位为度，0 向右，90 向下。
   物件 t：S 光源 {d,c}  M 镜子 {a 镜面角度}  P 棱镜  B 花苞 {c 需要的颜色}  R 石头 */
(function (root) {
  const RAD = Math.PI / 180, MIRROR = 0.36, STEP = 22.5;

  function circleHit(px, py, dx, dy, cx, cy, r) {
    const ox = cx - px, oy = cy - py, along = ox * dx + oy * dy;
    if (along <= 0) return null;
    const off = Math.abs(ox * dy - oy * dx);
    return off < r ? along : null;
  }

  // angles: 按镜子出现顺序给出的角度；缺省用关卡里的 a
  function trace(level, angles) {
    const { w, h, items } = level, segs = [], lit = {}, hits = new Set(), queue = [], seen = new Set();
    const ang = new Map(); let mi = 0;
    items.forEach((it, i) => { if (it.t === 'M') ang.set(i, angles ? angles[mi++] : it.a); if (it.t === 'B') lit[i] = 0; });
    items.forEach((it, i) => { if (it.t === 'S') queue.push({ x: it.x, y: it.y, d: it.d, c: it.c, last: i, n: 0 }); });
    while (queue.length && segs.length < 160) {
      const r = queue.shift();
      const key = [r.last, r.c, Math.round((((r.d % 360) + 360) % 360) * 10), Math.round(r.x * 50), Math.round(r.y * 50)].join();
      if (r.n > 40 || seen.has(key)) continue; seen.add(key);
      const dx = Math.cos(r.d * RAD), dy = Math.sin(r.d * RAD);
      let best = 40, hit = -1;
      items.forEach((it, i) => {
        if (i === r.last || it.t === 'B') return;
        let s = null;
        if (it.t === 'M') {
          const a = ang.get(i) * RAD, mx = Math.cos(a), my = Math.sin(a), den = dx * my - dy * mx;
          if (Math.abs(den) < 1e-3) return;
          const ox = it.x - r.x, oy = it.y - r.y;
          s = (ox * my - oy * mx) / den;
          const u = (ox * dy - oy * dx) / den;
          if (Math.abs(u) > MIRROR) return;
        } else s = circleHit(r.x, r.y, dx, dy, it.x, it.y, it.t === 'R' ? 0.36 : 0.28);
        if (s !== null && s > 1e-4 && s < best) { best = s; hit = i; }
      });
      let ex = r.x + dx * best, ey = r.y + dy * best;
      const it = items[hit];
      if (it && it.t !== 'M' && it.t !== 'R') { ex = it.x; ey = it.y; }
      if (it && it.t === 'R') { ex -= dx * 0.3; ey -= dy * 0.3; }
      segs.push({ x1: r.x, y1: r.y, x2: ex, y2: ey, c: r.c, end: hit });
      items.forEach((b, i) => {
        if (b.t !== 'B') return;
        const s = circleHit(r.x, r.y, dx, dy, b.x, b.y, 0.26);
        if (s !== null && s < best) lit[i] |= r.c;
      });
      if (!it) continue;
      hits.add(hit);
      if (it.t === 'M') queue.push({ x: ex, y: ey, d: 2 * ang.get(hit) - r.d, c: r.c, last: hit, n: r.n + 1 });
      if (it.t === 'P') [[1, -45], [2, 0], [4, 45]].forEach(([c, turn]) => {
        if (r.c & c) queue.push({ x: it.x, y: it.y, d: r.d + turn, c, last: hit, n: r.n + 1 });
      });
    }
    const solved = items.every((b, i) => b.t !== 'B' || lit[i] === b.c);
    return { segs, lit, hits, solved };
  }

  const mirrorsOf = l => l.items.filter(i => i.t === 'M');

  // 穷举所有镜子朝向，返回全部解（每面镜子 0–7 档）
  function solve(level, limit = Infinity) {
    const n = mirrorsOf(level).length, total = 8 ** n, out = [];
    for (let k = 0; k < total && out.length < limit; k++) {
      const st = []; let v = k; for (let i = 0; i < n; i++) { st.push(v % 8); v = Math.floor(v / 8); }
      if (trace(level, st.map(s => s * STEP)).solved) out.push(st);
    }
    return out;
  }

  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  // 一次尝试：先摆出一个成立的答案，再把镜子转乱。失败返回 null
  function attempt(o, rand) {
    const pick = a => a[Math.floor(rand() * a.length)], { w, h } = o, items = [];
    const at = (x, y) => items.find(i => i.x === x && i.y === y);
    const cellsAlong = b => {
      const dx = Math.round(Math.cos(b.d * RAD)), dy = Math.round(Math.sin(b.d * RAD)), out = [];
      for (let x = b.x + dx, y = b.y + dy; x >= 0 && y >= 0 && x < w && y < h && !at(x, y); x += dx, y += dy) out.push([x, y]);
      return out;
    };
    const side = Math.floor(rand() * 4);
    const s = [{ x: 0, y: 1 + Math.floor(rand() * (h - 2)), d: 0 }, { x: w - 1, y: 1 + Math.floor(rand() * (h - 2)), d: 180 }, { x: 1 + Math.floor(rand() * (w - 2)), y: 0, d: 90 }, { x: 1 + Math.floor(rand() * (w - 2)), y: h - 1, d: 270 }][side];
    items.push({ t: 'S', ...s, c: o.prisms ? 7 : pick([1, 2, 4, 3, 6]) });
    let beams = [{ ...s, c: items[0].c }], mLeft = o.mirrors, pLeft = o.prisms;
    while (mLeft + pLeft > 0) {
      const open = beams.map((b, i) => ({ b, i, cells: cellsAlong(b) })).filter(e => e.cells.length > 1);
      if (!open.length) return null;
      const { b, i, cells } = pick(open), [x, y] = pick(cells.slice(1));
      const prism = pLeft && b.c === 7 && (!mLeft || rand() < 0.6);
      if (!prism && !mLeft) return null;
      beams.splice(i, 1);
      if (prism) { items.push({ t: 'P', x, y }); pLeft--; beams.push({ x, y, d: b.d - 45, c: 1 }, { x, y, d: b.d, c: 2 }, { x, y, d: b.d + 45, c: 4 }); }
      else {
        const turn = pick([45, 90, 90, 135, -45, -90, -90, -135]), a = ((((b.d + b.d + turn) / 2) % 180) + 180) % 180;
        items.push({ t: 'M', x, y, a }); mLeft--; beams.push({ x, y, d: b.d + turn, c: b.c });
      }
    }
    const lv = { w, h, items }, base = trace(lv);
    if (items.some((it, i) => (it.t === 'M' || it.t === 'P') && !base.hits.has(i))) return null;
    // 沿途每个空格收到的颜色：末段光束上放花苞，优先放在颜色相混的交叉点
    const mask = new Map(), legs = [];
    for (const sg of base.segs) {
      const L = Math.hypot(sg.x2 - sg.x1, sg.y2 - sg.y1), cells = [];
      const ux = Math.round((sg.x2 - sg.x1) / L), uy = Math.round((sg.y2 - sg.y1) / L);
      for (let x = Math.round(sg.x1) + ux, y = Math.round(sg.y1) + uy, k = 0; k++ < 12 && x >= 0 && y >= 0 && x < w && y < h && !at(x, y); x += ux, y += uy) { const id = x + ',' + y; mask.set(id, (mask.get(id) || 0) | sg.c); cells.push(id); }
      if (sg.end < 0) legs.push(cells);
    }
    const buds = new Set();
    for (const cells of legs) {
      if (!cells.length) return null;
      if (cells.some(c => buds.has(c))) continue;
      const mixed = cells.filter(c => ![1, 2, 4].includes(mask.get(c)));
      buds.add(o.mix && mixed.length ? pick(mixed) : pick(cells));
    }
    if (buds.size < o.buds[0] || buds.size > o.buds[1]) return null;
    let mixes = 0;
    for (const id of buds) { const [x, y] = id.split(',').map(Number), c = mask.get(id); if (o.prisms && ![1, 2, 4].includes(c)) mixes++; items.push({ t: 'B', x, y, c }); }
    if (mixes < (o.mix || 0)) return null;
    const free = []; for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) if (!at(x, y) && !mask.has(x + ',' + y)) free.push([x, y]);
    for (let k = 0; k < (o.rocks || 0) && free.length; k++) { const [x, y] = free.splice(Math.floor(rand() * free.length), 1)[0]; items.push({ t: 'R', x, y }); }
    // 摆放要铺开，不能挤在一角
    const xs = items.map(i => i.x), ys = items.map(i => i.y);
    if (Math.max(...xs) - Math.min(...xs) < w - 2 || Math.max(...ys) - Math.min(...ys) < h - 3) return null;
    if (!trace(lv).solved) return null;
    const sols = solve(lv, (o.maxSolutions || 3) + 1);
    if (!sols.length || sols.length > (o.maxSolutions || 3)) return null;
    for (let k = 0; k < 30; k++) {
      const st = mirrorsOf(lv).map(() => Math.floor(rand() * 8));
      const taps = Math.min(...sols.map(q => q.reduce((n, v, i) => n + ((v - st[i] + 8) % 8), 0)));
      const wrong = Math.min(...sols.map(q => q.filter((v, i) => v !== st[i]).length));
      const t = trace(lv, st.map(v => v * STEP));
      if (wrong < st.length || taps < st.length * 2 || taps > st.length * 5) continue;
      if (items.some((b, i) => b.t === 'B' && t.lit[i] === b.c)) continue;
      mirrorsOf(lv).forEach((m, i) => { m.a = st[i] * STEP; });
      lv.solution = sols[0]; lv.solutions = sols.length; lv.taps = taps;
      return lv;
    }
    return null;
  }

  function generate(o, seed, tries = 6000) {
    const rand = rng(seed);
    for (let i = 0; i < tries; i++) { const l = attempt(o, rand); if (l) return l; }
    return null;
  }

  const api = { trace, solve, generate, STEP };
  if (typeof module !== 'undefined') module.exports = api; else root.LightEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
