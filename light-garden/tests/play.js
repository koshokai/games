// 用真实点击通关全部 6 关和 3 片无尽花园；另测拖动、提示、三种语言。用法：node tests/play.js [截图目录]
const { chromium, devices } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const E = require('../engine.js'), LEVELS = require('../levels.js'), dir = process.argv[2], root = path.join(__dirname, '..');
(async () => {
  let bad = 0; const ok = (c, m) => { console.log(c ? '  ok  ' : ' FAIL ', m); if (!c) bad++; };
  LEVELS.forEach((l, i) => { const a = l.solution.map(s => s * 22.5); ok(E.trace(l, a).solved && !E.trace(l).solved, `第 ${i + 1} 关有解且开局未解（解 ${E.solve(l).length} 个，最少 ${l.taps} 下）`); });
  const srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url.split('?')[0]); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript' }[path.extname(f)] || 'text/plain' }); r.end(b); }); }).listen(0);
  const url = 'http://localhost:' + srv.address().port, br = await chromium.launch(), errs = [];
  const open = async o => { const c = await br.newContext(o), p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(url); await p.waitForTimeout(900); return p; };
  const get = p => p.evaluate(() => { const s = __LG.get(); return s; });
  const shot = async (p, n) => { if (dir) await p.screenshot({ path: path.join(dir, n + '.png') }); };
  const solve = async (p, tag) => {
    await p.waitForTimeout(1500); await shot(p, tag + '-a'); const s = await get(p);
    for (const m of s.mirrors) { const n = Math.round((((m.good - m.cur) % 180) + 180) % 180 / 22.5); for (let k = 0; k < n; k++) { if ((await get(p)).won) break; await p.touchscreen.tap(m.x, m.y); await p.waitForTimeout(40); } }
    await p.waitForSelector('#next:not([hidden])', { timeout: 20000 }).catch(() => {}); await p.waitForTimeout(500); await shot(p, tag + '-b'); const e = await get(p); ok(e.won, tag + ' 点击通关'); return e;
  };
  const phone = { ...devices['iPhone 13'], locale: 'zh-CN' };
  // 四组互不依赖，同时跑
  await Promise.all([
    (async () => {
      const p = await open(phone); await shot(p, 'title'); await p.tap('#start');
      for (let i = 0; i < 6; i++) { await solve(p, 'L' + (i + 1)); await p.tap('#next'); }
      await p.waitForTimeout(400); ok((await get(p)).endless, '最后一关之后进入无尽模式'); await p.tap('#bMenu'); await p.waitForTimeout(300); await shot(p, 'menu'); await p.reload(); await p.waitForTimeout(500); ok((await get(p)).done === 6, '进度已保存');
    })(),
    (async () => { const p = await open(phone); await p.tap('#start'); for (const n of [1, 5, 9]) { await p.evaluate(k => __LG.load(k, true), n); await solve(p, 'E' + n); } })(),
    (async () => {
  const d = await open({ viewport: { width: 1280, height: 800 }, locale: 'en-US' }); await d.click('#start'); await d.waitForTimeout(1600);
  let s = await get(d), m = s.mirrors[0], r = s.cell * .4; const rad = q => q * Math.PI / 180; await d.mouse.move(m.x + r, m.y); await d.mouse.down(); await d.mouse.move(m.x + r * Math.cos(.3), m.y + r * Math.sin(.3));
  let turn = (((m.good - m.cur) % 180) + 180) % 180; for (let q = 0; q <= 40; q++) await d.mouse.move(m.x + r * Math.cos(.3 + rad(turn * q / 40)), m.y + r * Math.sin(.3 + rad(turn * q / 40)));
  await d.mouse.up(); await d.waitForTimeout(2600); ok((await get(d)).won, '电脑上拖动镜子通关'); await shot(d, 'desktop');
  await d.evaluate(() => __LG.load(4)); await d.waitForTimeout(1500); await shot(d, 'desktop5'); for (let i = 0; i < 4; i++) { await d.click('#bHint'); await d.waitForTimeout(400); } await d.waitForTimeout(1500); ok((await get(d)).won, '只用提示也能过关');
    })(),
    (async () => {
  const j = await open({ viewport: { width: 360, height: 640 }, locale: 'ja-JP' }); ok(await j.textContent('#tTitle') === '光の庭', '日文'); await j.click('#start'); await j.evaluate(() => __LG.load(3)); await j.waitForTimeout(1500); await shot(j, 'ja'); ok(await j.evaluate(() => document.documentElement.scrollWidth <= 360), '小屏不溢出');
    })()
  ]);
  ok(!errs.length, '无页面错误 ' + errs.join(' | ')); await br.close(); srv.close(); console.log(bad ? bad + ' 项失败' : '全部通过'); process.exit(bad ? 1 : 0);
})();
