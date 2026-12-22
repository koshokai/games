/* 光的花园 · 光线引擎与关卡生成（浏览器与 Node 共用，无依赖）
   颜色是三位掩码：1 红 2 绿 4 蓝；7 为白光。角度单位为度，0 向右，90 向下。
   物件 t：S 光源 {d,c}  M 镜子 {a 镜面角度}  P 棱镜  B 花苞 {c 需要的颜色}  R 石头
        V 纱镜 {a} 一半反射一半穿过  F 滤色叶 {c 放行的颜色}  T 双生蘑菇（一对，光从一朵进、另一朵同向出）  N 睡蛾（不能被照到）
   M 和 V 可带 g：同一 g 的镜子被藤蔓连着，一起转动 */
(function (root) {
  const RAD = Math.PI / 180, MIRROR = 0.36, STEP = 22.5;

  const turns = it => it.t === 'M' || it.t === 'V';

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
    items.forEach((it, i) => { if (turns(it)) ang.set(i, angles ? angles[mi++] : it.a); if (it.t === 'B' || it.t === 'N') lit[i] = 0; });
    items.forEach((it, i) => { if (it.t === 'S') queue.push({ x: it.x, y: it.y, d: it.d, c: it.c, last: i, n: 0 }); });
    while (queue.length && segs.length < 160) {
      const r = queue.shift();
      const key = [r.last, r.c, Math.round((((r.d % 360) + 360) % 360) * 10), Math.round(r.x * 50), Math.round(r.y * 50)].join();
      if (r.n > 40 || seen.has(key)) continue; seen.add(key);
      const dx = Math.cos(r.d * RAD), dy = Math.sin(r.d * RAD);
      let best = 40, hit = -1;
      items.forEach((it, i) => {
        if (i === r.last || it.t === 'B' || it.t === 'N') return;
        let s = null;
        if (turns(it)) {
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
      if (it && !turns(it) && it.t !== 'R') { ex = it.x; ey = it.y; }
      if (it && it.t === 'R') { ex -= dx * 0.3; ey -= dy * 0.3; }
      segs.push({ x1: r.x, y1: r.y, x2: ex, y2: ey, c: r.c, end: hit });
      items.forEach((b, i) => {
        if (b.t !== 'B' && b.t !== 'N') return;
        const s = circleHit(r.x, r.y, dx, dy, b.x, b.y, 0.26);
        if (s !== null && s < best) lit[i] |= r.c;
      });
      if (!it) continue;
      hits.add(hit);
      if (turns(it)) queue.push({ x: ex, y: ey, d: 2 * ang.get(hit) - r.d, c: r.c, last: hit, n: r.n + 1 });
      if (it.t === 'V') queue.push({ x: ex, y: ey, d: r.d, c: r.c, last: hit, n: r.n + 1 });
      if (it.t === 'F' && r.c & it.c) queue.push({ x: it.x, y: it.y, d: r.d, c: r.c & it.c, last: hit, n: r.n + 1 });
      if (it.t === 'T') { const j = items.findIndex((q, k) => q.t === 'T' && k !== hit); hits.add(j); queue.push({ x: items[j].x, y: items[j].y, d: r.d, c: r.c, last: j, n: r.n + 1 }); }
      if (it.t === 'P') [[1, -45], [2, 0], [4, 45]].forEach(([c, turn]) => {
        if (r.c & c) queue.push({ x: it.x, y: it.y, d: r.d + turn, c, last: hit, n: r.n + 1 });
      });
    }
    const solved = items.every((b, i) => (b.t !== 'B' || lit[i] === b.c) && (b.t !== 'N' || !lit[i]));
    return { segs, lit, hits, solved };
  }

  const mirrorsOf = l => l.items.filter(turns);
  // 能独立转动的组：没有 g 的镜子自成一组
  function groupsOf(level) {
    const out = [], by = {};
    mirrorsOf(level).forEach((m, i) => { if (m.g) { if (by[m.g]) by[m.g].push(i); else out.push(by[m.g] = [i]); } else out.push([i]); });
    return out;
  }

  // 穷举每组的转动量，返回全部解（每面镜子的档位 0-7）
  function solve(level, limit = Infinity) {
    const ms = mirrorsOf(level), gs = groupsOf(level), start = ms.map(m => Math.round(m.a / STEP)), total = 8 ** gs.length, out = [];
    for (let k = 0; k < total && out.length < limit; k++) {
      const st = start.slice(); let v = k;
      for (const g of gs) { for (const i of g) st[i] = (st[i] + v) % 8; v = Math.floor(v / 8); }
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
    items.push({ t: 'S', ...s, c: o.source || o.prisms ? 7 : pick([1, 2, 4, 3, 6]) });
    let beams = [{ ...s, c: items[0].c }];
    const bag = []; [['M', o.mirrors], ['V', o.veils], ['P', o.prisms], ['F', o.filters], ['T', o.twins]].forEach(([t, n]) => { for (let i = 0; i < (n || 0); i++) bag.push(t); });
    const multi = c => c & (c - 1);
    while (bag.length) {
      const open = beams.map((b, i) => ({ b, i, cells: cellsAlong(b) })).filter(e => e.cells.length > 1);
      if (!open.length) return null;
      const { b, i, cells } = pick(open), [x, y] = pick(cells.slice(1));
      const fit = bag.filter(t => t === 'P' ? b.c === 7 : t === 'F' ? multi(b.c) : true); if (!fit.length) { if (rand() < 0.3) return null; continue; }
      const t = fit.includes('P') && rand() < 0.4 ? 'P' : pick(fit); bag.splice(bag.indexOf(t), 1); beams.splice(i, 1);
      if (t === 'P') { items.push({ t, x, y }); beams.push({ x, y, d: b.d - 45, c: 1 }, { x, y, d: b.d, c: 2 }, { x, y, d: b.d + 45, c: 4 }); }
      else if (t === 'F') { const c = pick([1, 2, 3, 4, 5, 6].filter(q => (q & b.c) === q && q !== b.c)); items.push({ t, x, y, c }); beams.push({ x, y, d: b.d, c }); }
      else if (t === 'T') {
        const spots = []; for (let q = 0; q < w; q++) for (let r = 0; r < h; r++) if (!at(q, r) && Math.abs(q - x) + Math.abs(r - y) > 2) spots.push([q, r]);
        if (!spots.length) return null; const [x2, y2] = pick(spots); items.push({ t, x, y }, { t, x: x2, y: y2 }); beams.push({ x: x2, y: y2, d: b.d, c: b.c });
      } else {
        const turn = pick([45, 90, 90, 135, -45, -90, -90, -135]), a = ((((b.d + b.d + turn) / 2) % 180) + 180) % 180;
        items.push({ t, x, y, a }); beams.push({ x, y, d: b.d + turn, c: b.c }); if (t === 'V') beams.push({ x, y, d: b.d, c: b.c });
      }
    }
    // 藤蔓：把几面镜子两两相连
    const loose = items.filter(turns); for (let k = 1; k <= (o.links || 0); k++) { if (loose.length < 2) return null; for (let q = 0; q < 2; q++) loose.splice(Math.floor(rand() * loose.length), 1)[0].g = k; }
    const lv = { w, h, items }, base = trace(lv);
    if (items.some((it, i) => 'MVPFT'.includes(it.t) && !base.hits.has(i))) return null;
    if (base.segs.some(sg => sg.end === 0) || base.segs.length > 40) return null;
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
    const mixable = o.prisms || o.filters;
    for (const id of buds) { const [x, y] = id.split(',').map(Number), c = mask.get(id); if (mixable && ![1, 2, 4].includes(c)) mixes++; items.push({ t: 'B', x, y, c }); }
    if (mixes < (o.mix || 0)) return null;
    const free = []; for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) if (!at(x, y) && !mask.has(x + ',' + y)) free.push([x, y]);
    for (let k = 0; k < (o.rocks || 0) && free.length; k++) { const [x, y] = free.splice(Math.floor(rand() * free.length), 1)[0]; items.push({ t: 'R', x, y }); }
    // 摆放要铺开，不能挤在一角
    const xs = items.map(i => i.x), ys = items.map(i => i.y);
    if (Math.max(...xs) - Math.min(...xs) < w - 2 || Math.max(...ys) - Math.min(...ys) < h - 3) return null;
    if (!trace(lv).solved) return null;
    const max = o.maxSolutions || 3; let sols = solve(lv, o.moths ? 60 : max + 1);
    // 睡蛾只放在"走错路会照到、走对路照不到"的格子上，每只都真的排除掉一些答案
    for (let k = 0; k < (o.moths || 0); k++) {
      const kill = new Map();
      for (const st of sols) for (const sg of trace(lv, st.map(v => v * STEP)).segs) { const L = Math.hypot(sg.x2 - sg.x1, sg.y2 - sg.y1); for (let u = 0; u <= L; u += 0.5) { const x = Math.round(sg.x1 + (sg.x2 - sg.x1) * u / L), y = Math.round(sg.y1 + (sg.y2 - sg.y1) * u / L); if (x < 0 || y < 0 || x >= w || y >= h || at(x, y) || mask.has(x + ',' + y)) continue; const id = x + ',' + y; if (!kill.has(id)) kill.set(id, new Set()); kill.get(id).add(st); } }
      const best = [...kill].sort((p, q) => q[1].size - p[1].size)[0]; if (!best) return null;
      const [x, y] = best[0].split(',').map(Number); items.push({ t: 'N', x, y }); const left = sols.filter(st => trace(lv, st.map(v => v * STEP)).solved); if (left.length === sols.length) return null; sols = left;
    }
    if (!sols.length || sols.length > max) return null;
    const ms = mirrorsOf(lv), gs = groupsOf(lv), good = ms.map(m => Math.round(m.a / STEP) % 8);
    for (let k = 0; k < 30; k++) {
      const off = gs.map(() => 1 + Math.floor(rand() * 7)), st = good.slice(); gs.forEach((q, j) => q.forEach(i => { st[i] = (good[i] + 8 - off[j]) % 8; }));
      const need = q => gs.map(g => (q[g[0]] - st[g[0]] + 8) % 8), taps = Math.min(...sols.map(q => need(q).reduce((n, v) => n + v, 0)));
      if (sols.some(q => need(q).some(v => !v)) || taps < gs.length * 2 || taps > gs.length * 5) continue;
      const t = trace(lv, st.map(v => v * STEP));
      if (!o.easy && items.some((b, i) => b.t === 'B' && t.lit[i] === b.c)) continue;
      ms.forEach((m, i) => { m.a = st[i] * STEP; });
      lv.solution = sols[0]; lv.solutions = sols.length; lv.taps = taps; lv.legs = base.segs.length; lv.mixes = mixes;
      return lv;
    }
    return null;
  }

  function generate(o, seed, tries = 6000) {
    const rand = rng(seed);
    for (let i = 0; i < tries; i++) { const l = attempt(o, rand); if (l) return l; }
    return null;
  }

  const api = { trace, solve, generate, groupsOf, turns, STEP };
  if (typeof module !== 'undefined') module.exports = api; else root.LightEngine = api;
})(globalThis);
