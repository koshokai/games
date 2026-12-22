// 用法：node tests/play.js [截图目录]    全部 72 关用引擎验证；每章挑关、无尽模式、拖动、提示、三种语言用真实点击验证
const { chromium, devices } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const E = require('../engine.js'), LEVELS = require('../levels.js'), dir = process.argv[2], root = path.join(__dirname, '..');
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' }; let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log(c ? '  ok  ' : ' FAIL ', m); };
(async () => {
  const wrong = LEVELS.flatMap((l, i) => { const a = l.solution.map(s => s * E.STEP), n = E.solve(l).length; return E.trace(l, a).solved && !E.trace(l).solved && n === l.solutions && n <= 3 ? [] : [i + 1]; });
  ok(LEVELS.length === 72 && !wrong.length, `${LEVELS.length} 关全部有解、开局未解 ${wrong}`);
  ok(new Set(LEVELS.map(l => JSON.stringify(l.items))).size === 72, '没有重复的关');
  [null, 'V', 'F', null, 'T', 'N'].forEach((t, c) => t && ok(LEVELS.slice(c * 12, c * 12 + 12).every(l => l.items.some(i => i.t === t)), `第 ${c + 1} 章每关都用到新机关`)); ok(LEVELS.slice(36, 48).every(l => l.items.some(i => i.g)), '第 4 章每关都有藤蔓');
  const srv = http.createServer((q, r) => { let f = path.join(root, q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[path.extname(f)] || 'text/plain' }); r.end(b); }); }).listen(0);
  const url = 'http://localhost:' + srv.address().port + '/', br = await chromium.launch(), errs = [];
  const open = async (o, q = '?fx=0') => { const p = await (await br.newContext(o)).newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('requestfailed', r => errs.push(r.url())); p.on('response', r => { if (r.status() >= 400 && !/favicon/.test(r.url())) errs.push(r.url()); }); await p.goto(url + q); await p.waitForTimeout(500); return p; };
  const get = p => p.evaluate(() => __LG.get()), shot = async (p, n) => { if (dir) await p.screenshot({ path: path.join(dir, n + '.png') }); }, phone = { ...devices['iPhone 13'], deviceScaleFactor: 1, locale: 'ja-JP' };
  const solve = async (p, tag) => {
    await p.waitForTimeout(400); const s = await get(p), seen = {};
    for (const m of s.mirrors) { if (seen[m.g]) continue; seen[m.g] = 1; const n = Math.round((((m.good - m.cur) % 180) + 180) % 180 / 22.5); for (let k = 0; k < n; k++) { if ((await get(p)).won) break; await p.touchscreen.tap(m.x, m.y); await p.waitForTimeout(20); } }
    await p.waitForSelector('#next:not([hidden])', { timeout: 15000 }).catch(() => {}); const e = await get(p); ok(e.won, tag + ' 点击通关'); return e;
  };
  const run = list => (async () => { const p = await open(phone); for (const i of list) { await p.evaluate(k => __LG.load(k), i); await solve(p, `第 ${Math.floor(i / 12) + 1} 章 ${i % 12 + 1}`); } })();
  await Promise.all([
    (async () => {   // 从头玩：章节卡、下一关、存档、旧存档迁移
      const p = await open(phone); await p.tap('#start'); await p.waitForTimeout(300); ok(await p.isVisible('#card'), '首次进入一章显示章节卡'); await p.tap('#card');
      const e = await solve(p, '第 1 关'); ok(e.clear[0] === 2 && e.moves === e.taps, '最少步数得到金瓣'); await p.tap('#next'); await p.waitForTimeout(200); ok((await get(p)).idx === 1, '进入第 2 关');
      await p.reload(); await p.waitForTimeout(300); ok((await get(p)).cleared === 1, '进度已保存'); await p.evaluate(() => localStorage.setItem('light-garden-v1', '{"done":6,"endless":3}')); await p.reload(); await p.waitForTimeout(300); ok((await get(p)).cleared === 6, '小样的旧进度能接上');
      await p.tap('#tMap'); await p.waitForTimeout(900); ok(await p.locator('.petal.got').count() === 6 && await p.locator('.petal.shut').count() === 3, '选关：6 开 3 锁'); await p.locator('.petal').nth(6).click(); await p.waitForTimeout(200); ok((await get(p)).idx === 6, '点花瓣进关');
      await p.evaluate(() => { localStorage.setItem('light-garden-v1', JSON.stringify({ clear: Object.fromEntries([...Array(71)].map((_, i) => [i, 1])) })); }); await p.reload(); await p.waitForTimeout(300); await p.tap('#start'); await solve(p, '最后一关'); await p.tap('#next'); await p.waitForTimeout(200); ok((await get(p)).endless, '全部通关后进入无尽模式');
    })(),
    run([11, 12, 23, 24]), run([35, 36, 47, 48]), run([59, 60, 66]),
    (async () => { const p = await open(phone); for (const n of [1, 6, 7, 8, 9, 10]) { const ms = await p.evaluate(k => { const t = performance.now(); __LG.load(k, true); return performance.now() - t; }, n); ok(ms < 1500, `无尽 ${n} 生成 ${ms | 0} 毫秒`); await solve(p, '无尽 ' + n); } })(),
    (async () => {
      const d = await open({ viewport: { width: 1280, height: 800 }, locale: 'en-US' }, ''); ok((await get(d)).fx, '着色器可用'); await d.waitForTimeout(1500); await shot(d, 'desktop-title'); await d.goto(url + '?fx=0'); await d.waitForTimeout(400); await d.click('#start'); await d.click('#card'); await d.waitForTimeout(1200);
      const s = await get(d), m = s.mirrors[0], g = m.good * Math.PI / 180; await d.mouse.move(m.x, m.y); await d.mouse.down(); for (let q = 1; q <= 12; q++) await d.mouse.move(m.x + s.cell * 1.4 * q / 12 * Math.cos(g), m.y + s.cell * 1.4 * q / 12 * Math.sin(g)); if (dir) { await d.waitForTimeout(200); await shot(d, 'dial'); }
      await d.mouse.up(); await d.waitForSelector('#next:not([hidden])', { timeout: 15000 }).catch(() => {}); ok((await get(d)).won, '电脑上拖动镜子通关');
      await d.evaluate(() => __LG.load(64)); for (let i = 0; i < 6; i++) { await d.evaluate(() => { if (!__LG.get().won) document.getElementById('bHint').click(); }); await d.waitForTimeout(150); } await d.waitForSelector('#next:not([hidden])', { timeout: 15000 }).catch(() => {}); const e = await get(d); ok(e.won && e.clear[64] === 1, '只用提示能过关，但没有金瓣');
      await d.click('#bMenu'); await d.waitForTimeout(900); await shot(d, 'desktop-map');
    })(),
    (async () => {
      for (const [loc, w, h, title] of [['ja-JP', 360, 640, '光の庭'], ['zh-CN', 390, 844, '光の庭'], ['en-US', 360, 640, 'Light Garden'], ['fr-FR', 768, 1024, '光の庭']]) { const p = await open({ viewport: { width: w, height: h }, locale: loc }); ok(await p.textContent('#tTitle') === title, loc + ' 默认语言'); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), w + ' 宽不溢出'); await shot(p, 'size-' + loc); await p.click('#tMap'); await p.waitForTimeout(700); ok(await p.evaluate(() => [...document.querySelectorAll('#map>*')].every(e => { const r = e.getBoundingClientRect(); return r.top >= -1 && r.bottom <= innerHeight + 1; })), loc + ' 选关页放得下'); await shot(p, 'map-' + loc); }
    })()
  ]);
  {   // 手感：真实手指会抖、会滑、会挡住镜子
    const p = await open(phone); await p.evaluate(() => { __LG.load(47); window.__fire = (t, x, y, id = 1) => document.getElementById('c').dispatchEvent(new PointerEvent(t, { clientX: x, clientY: y, pointerId: id, isPrimary: true, pointerType: 'touch', bubbles: true, cancelable: true })); }); await p.waitForTimeout(300);
    const r = await p.evaluate(async () => {
      const at = k => __LG.get().mirrors[k], C = __LG.get().cell, mod = v => ((v % 180) + 180) % 180, out = { aim: 0, shake: 0, tap: 0, lost: 0, n: 0 }, wait = t => new Promise(f => setTimeout(f, t));
      const n = __LG.get().mirrors.length;
      for (let k = 0; k < n; k++) for (let s = 0; s < 8; s++) { const m = at(k), a = (s * 22.5 + (s % 2 ? 180 : 0)) * Math.PI / 180, P = (R, w = 0) => [m.x + Math.cos(a + w) * R * C, m.y + Math.sin(a + w) * R * C]; out.n++;
        __fire('pointerdown', m.x + 6, m.y - 5); for (let q = 1; q <= 8; q++) __fire('pointermove', ...P(q / 8 * 1.2)); await wait(0); if (mod(at(k).cur - s * 22.5) > .01 && mod(at(k).cur - s * 22.5) < 179.99) out.aim++;
        const was = at(k).cur; for (let q = 0; q < 12; q++) __fire('pointermove', ...P(1.2, (q % 2 ? 1 : -1) * .2)); if (at(k).cur !== was) out.shake++; await wait(230); __fire('pointerup', ...P(1.2, .2)); if (at(k).cur !== was) out.shake++; if (__LG.get().won) return out; }
      for (let k = 0; k < n; k++) for (const [dx, dy] of [[0, 0], [12, 0], [0, 20], [-18, 14]]) { const m = at(k); __fire('pointerdown', m.x + 14, m.y + 4); __fire('pointermove', m.x + 14 + dx, m.y + 4 + dy); __fire('pointerup', m.x + 14 + dx, m.y + 4 + dy); if (Math.abs(at(k).cur - m.cur - 22.5) > .01) out.tap++; }
      const m = at(0); __fire('pointerdown', m.x, m.y, 5); const b = at(0).cur; __fire('pointerdown', m.x, m.y, 6); __fire('pointerup', m.x, m.y, 6); if (Math.abs(at(0).cur - b - 22.5) > .01) out.lost++; return out;
    });
    ok(r.n >= 24 && !r.aim, `拖向哪里镜子就朝哪里（${r.n} 次，错 ${r.aim}）`); ok(!r.shake, '手抖和抬手不会滑格 ' + r.shake); ok(!r.tap, '点歪了、点滑了也算点 ' + r.tap); ok(!r.lost, '系统吞掉抬手后仍能操作');
  }
  {   // 刘海屏：棋盘不能压到上下按钮
    const p = await open({ viewport: { width: 393, height: 852 }, locale: 'ja-JP' }); await p.addStyleTag({ content: ':root{--st:59px;--sb:34px}' }); let hit = 0;
    for (let i = 0; i < 72; i += 5) hit += await p.evaluate(k => { __LG.load(k); const s = __LG.get(), r = s.cell * .45, a = document.getElementById('bMenu').getBoundingClientRect().bottom, b = document.getElementById('bHint').getBoundingClientRect().top; return s.mirrors.filter(m => m.y - r < a || m.y + r > b).length; }, i);
    ok(!hit, '刘海屏上棋盘不压按钮'); await p.waitForTimeout(1500); await shot(p, 'notch');
  }
  ok(!errs.length, '无页面错误 ' + errs.join(' | ')); await br.close(); srv.close(); console.log(bad ? bad + ' 项失败' : '全部通过'); process.exit(bad ? 1 : 0);
})();
