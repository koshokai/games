/* 生成并固定全部关卡：node tools/bake.js   前 6 关沿用现有 levels.js，存档不受影响 */
const E = require('../engine.js'), fs = require('fs'), path = require('path'), { fork } = require('child_process');
const S = { w: 6, h: 8, rocks: 2, maxSolutions: 2 }, one = { w: 5, h: 7, rocks: 1, maxSolutions: 1 };
const CH = [
  [[S, { mirrors: 4, prisms: 1, buds: [2, 3], mix: 1 }, 3], [S, { mirrors: 5, prisms: 1, buds: [2, 3], mix: 1 }, 3]],
  [[one, { mirrors: 0, veils: 1, buds: [2, 2], easy: 1 }, 1], [one, { mirrors: 1, veils: 1, buds: [2, 2] }, 2], [S, { mirrors: 1, veils: 2, buds: [2, 3] }, 2], [S, { mirrors: 2, veils: 1, prisms: 1, buds: [3, 4], mix: 1 }, 3], [S, { mirrors: 3, veils: 1, prisms: 1, buds: [3, 4], mix: 1 }, 2], [S, { mirrors: 3, veils: 2, prisms: 1, buds: [3, 5], mix: 2 }, 2]],
  [[one, { mirrors: 1, filters: 1, buds: [1, 1], source: 7 }, 1], [one, { mirrors: 2, filters: 1, buds: [1, 1], source: 7 }, 1], [one, { mirrors: 1, veils: 1, filters: 1, buds: [2, 2], source: 7 }, 2], [S, { mirrors: 2, veils: 1, filters: 2, buds: [2, 3], source: 7 }, 3], [S, { mirrors: 2, veils: 2, filters: 2, buds: [2, 4], source: 7, mix: 1 }, 3], [S, { mirrors: 3, veils: 2, filters: 2, buds: [2, 4], source: 7, mix: 1 }, 2]],
  [[one, { mirrors: 2, links: 1, buds: [1, 1] }, 2], [S, { mirrors: 3, links: 1, prisms: 1, buds: [2, 3] }, 2], [S, { mirrors: 4, links: 2, prisms: 1, buds: [2, 3], mix: 1 }, 3], [S, { mirrors: 4, veils: 1, links: 2, prisms: 1, buds: [3, 4], mix: 1 }, 3], [S, { mirrors: 5, veils: 1, links: 2, prisms: 1, buds: [2, 5], mix: 1 }, 2]],
  [[one, { mirrors: 1, twins: 1, buds: [1, 1] }, 1], [one, { mirrors: 2, twins: 1, buds: [1, 1] }, 2], [S, { mirrors: 2, twins: 1, prisms: 1, buds: [2, 3] }, 3], [S, { mirrors: 3, twins: 1, veils: 1, prisms: 1, buds: [2, 4], mix: 1 }, 3], [S, { mirrors: 5, twins: 1, links: 1, prisms: 1, buds: [2, 4], mix: 1 }, 3]],
  [[one, { mirrors: 2, moths: 1, buds: [1, 1] }, 1], [S, { mirrors: 2, veils: 1, moths: 1, buds: [1, 2] }, 2], [S, { mirrors: 3, veils: 1, moths: 2, prisms: 1, buds: [2, 3], maxSolutions: 3 }, 3], [S, { mirrors: 3, veils: 1, moths: 1, twins: 1, prisms: 1, buds: [2, 4] }, 3], [S, { mirrors: 4, veils: 1, moths: 1, links: 1, twins: 1, prisms: 1, buds: [2, 5], mix: 1 }, 3]]
];
if (process.send) {
  const ch = +process.argv[2], out = []; let seed = 1000 * (ch + 1), slot = 0;
  for (const [base, extra, n] of CH[ch]) {
    const pool = [], end = Date.now() + 6500 * Math.max(1, n / 1.5) * .8;
    // 每个难度多生成几倍，挑光路长、混色多、解唯一的
    while (pool.length < n * 8 && Date.now() < end) { const l = E.generate({ ...base, ...extra }, ++seed, 1500); if (l) pool.push(l); }
    const score = l => l.legs + l.mixes * 3 - (l.solutions - 1) * 4 + l.items.filter(i => i.t === 'B').length;
    pool.sort((a, b) => score(b) - score(a)); const got = pool.slice(0, n).sort((a, b) => score(a) - score(b));
    if (got.length < n) console.error('章', ch + 1, '档', slot, '只有', got.length, '/', n); out.push(...got); slot++;
  }
  process.send(out, () => process.exit());
} else {
  const file = path.join(__dirname, '../levels.js'), keep = require(file).slice(0, 6), t = Date.now();
  Promise.all(CH.map((_, i) => new Promise((ok, no) => { const p = fork(__filename, [i]); p.on('message', ok); p.on('exit', c => c && no(c)); }))).then(r => {
    r[0] = [...keep, ...r[0]]; const all = r.flat().map(({ w, h, items, solution, solutions, taps }) => ({ w, h, items: items.map(({ t, x, y, d, c, a, g }) => ({ t, x, y, d, c, a, g })), solution, solutions, taps }));
    fs.writeFileSync(file, '/* 由 tools/bake.js 生成：6 章，每章 12 关。solution 是每面镜子的档位（每档 22.5 度） */\nconst LEVELS = [\n' + all.map(l => '  ' + JSON.stringify(l)).join(',\n') + "\n];\nif (typeof module !== 'undefined') module.exports = LEVELS;\n");
    console.log('每章', r.map(x => x.length).join(' '), '共', all.length, (Date.now() - t) / 1000 + 's');
  });
}
