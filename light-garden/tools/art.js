/* 商店截图：node tools/art.js shots <ja|en> <phone|pad|feature>   画面都来自游戏本身。图标见 tools/icon.py */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), [, , what, lang, dev] = process.argv;
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(root, q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[path.extname(f)] || 'text/plain' }); r.end(b); }); }).listen(0), url = 'http://localhost:' + srv.address().port + '/?fixed', br = await chromium.launch(), out = path.join(root, 'store'); fs.mkdirSync(out, { recursive: true });
  if (what === 'shots') {
    const [w, h, s] = { phone: [440, 956, 3], pad: [1032, 1376, 2], feature: [1024, 500, 1] }[dev], c = await br.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: s, locale: lang }), p = await c.newPage(); p.on('pageerror', e => { console.error(e); process.exitCode = 1; });
    await p.addInitScript(() => { const clear = {}; for (let i = 0; i < 31; i++) clear[i] = i % 3 ? 1 : 2; localStorage.setItem('light-garden-v1', JSON.stringify({ clear, mute: true })); });
    const shot = n => p.screenshot({ path: path.join(out, `${lang}-${dev}-${n}.jpg`), type: 'jpeg', quality: 90 }), settle = n => p.waitForFunction(k => { window.__n = (window.__n || 0); return true; }, n).then(() => p.waitForTimeout(n));
    await p.goto(url); if (dev === 'feature') await p.addStyleTag({ content: '#enter,.bar{display:none!important}' }); await settle(2500); await p.waitForFunction(() => { const ok = __LG.get().mirrors.every(m => Math.abs(m.cur - m.good) < .01); window.__since = ok ? window.__since || performance.now() : 0; return ok && performance.now() - window.__since > (innerWidth > 700 ? 4200 : 2500); }, null, { timeout: 60000 }); await shot('1-title'); if (process.argv[5] === 'title') { await br.close(); srv.close(); return; } if (dev !== 'feature') {
      // 每章挑一关摆成通关的样子
      let k = 2; for (const i of [22, 34, 45, 58, 69]) { await p.evaluate(i => { __LG.load(i); let n = 0; while (n++ < 9) document.getElementById('bHint').click(); document.getElementById('say').textContent = ''; }, i); await p.waitForFunction(() => !document.getElementById('next').hidden, null, { timeout: 60000 }); await p.evaluate(() => { document.getElementById('next').style.visibility = 'hidden'; }); await p.waitForTimeout(3500); await shot(k++ + '-play'); }
      await p.evaluate(() => { __LG.load(31); document.getElementById('bMenu').click(); }); await p.waitForTimeout(4000); await shot('7-map'); }
  }
  await br.close(); srv.close();
})();
