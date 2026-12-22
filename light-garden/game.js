{
const $ = id => document.getElementById(id), { trace, generate, STEP } = LightEngine, TAU = Math.PI * 2, RAD = Math.PI / 180;

/* ---------- 文字：新增语言只改这里 ---------- */
const TEXT = {
  zh: { title: '光的花园', sub: '转动镜子，让光叫醒每一朵花', start: '走进花园', next: '下一片花园', levels: '花园', endless: '无尽花园', again: '再来一片', finish: '去无尽花园',
    names: ['初光', '两次转身', '一分为三', '重逢', '绕路', '白花'],
    say: ['点一下镜子，或按住它转动', '光可以转很多次弯', '棱镜把白光分成红、绿、蓝', '花外的光环是它要的颜色，红加绿是黄', '一束光可以穿过花，继续往前', '白花要红、绿、蓝一起到'],
    hint: '转好了一面镜子', win: ['开了', '醒了', '真美', '花都开了'], lib: '语言', menu: '选关', sound: '声音', reset: '重来', hintBtn: '提示', close: '关闭', nth: n => '第 ' + n + ' 片' },
  en: { title: 'Light Garden', sub: 'Turn the mirrors. Wake every flower.', start: 'Enter', next: 'Next garden', levels: 'Gardens', endless: 'Endless garden', again: 'Another garden', finish: 'Endless garden',
    names: ['First light', 'Two turns', 'One into three', 'Reunion', 'The long way', 'White flowers'],
    say: ['Tap a mirror, or hold and turn it', 'Light can turn many corners', 'A prism splits white into red, green and blue', 'The ring shows what a flower needs: red and green make yellow', 'Light passes through flowers and travels on', 'White flowers need red, green and blue together'],
    hint: 'One mirror set for you', win: ['Awake', 'In bloom', 'Beautiful', 'All in bloom'], menu: 'Levels', sound: 'Sound', reset: 'Restart', hintBtn: 'Hint', close: 'Close', nth: n => 'Garden ' + n },
  ja: { title: '光の庭', sub: '鏡を回して、花をぜんぶ起こそう', start: '庭に入る', next: '次の庭へ', levels: '庭をえらぶ', endless: '終わらない庭', again: 'もうひとつ', finish: '終わらない庭へ',
    names: ['はじめの光', '二度の曲がり角', '三つに分かれて', '再会', 'まわり道', '白い花'],
    say: ['鏡をタップ、または押さえて回す', '光は何度でも曲がれる', 'プリズムは白い光を赤・緑・青に分ける', 'まわりの輪が花の好きな色。赤と緑で黄色', '光は花を通りぬけて進む', '白い花には赤・緑・青がそろって必要'],
    hint: '鏡をひとつ合わせました', win: ['咲いた', '起きた', 'きれい', '満開'], menu: 'ステージ', sound: '音', reset: 'やり直す', hintBtn: 'ヒント', close: '閉じる', nth: n => n + ' 番目の庭' }
};

/* ---------- 存档（读不到也能玩） ---------- */
const KEY = 'light-garden-v1';
let save = { done: 0, endless: 1, lang: null, mute: false };
try { save = { ...save, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) {}
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} };
let lang = TEXT[save.lang] ? save.lang : /^ja/.test(navigator.language) ? 'ja' : /^zh/.test(navigator.language) ? 'zh' : 'en';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- 颜色 ---------- */
const HUE = { 1: [255, 84, 84], 2: [82, 236, 140], 3: [255, 208, 72], 4: [84, 158, 255], 5: [255, 112, 206], 6: [92, 236, 244], 7: [255, 242, 208] };
const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const mixc = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const WHITE = [255, 255, 255], NIGHT = [22, 58, 52];

/* ---------- 声音：全部现场合成 ---------- */
let ac, out, wet;
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
function wakeAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  try {
    ac = new A(); out = ac.createGain(); out.gain.value = save.mute ? 0 : 0.8; out.connect(ac.destination);
    const n = ac.sampleRate * 2.6 | 0, buf = ac.createBuffer(2, n, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3; }
    const rv = ac.createConvolver(); rv.buffer = buf; wet = ac.createGain(); wet.gain.value = 0.5; wet.connect(rv); rv.connect(out);
    pad();
  } catch (e) { ac = null; }
}
function note(semi, vol = 0.12, len = 1.6, type = 'sine', when = 0) {
  if (!ac || save.mute) return;
  const t = ac.currentTime + when, f = 293.66 * 2 ** (semi / 12), g = ac.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  [[1, 1], [2.01, 0.28], [3.98, 0.1]].forEach(([m, v]) => { const o = ac.createOscillator(), q = ac.createGain(); o.type = type; o.frequency.value = f * m; q.gain.value = v; o.connect(q); q.connect(g); o.start(t); o.stop(t + len); });
  g.connect(out); g.connect(wet);
}
function pad() {
  const chords = [[-24, -17, -10, -5], [-27, -20, -12, -8], [-22, -15, -10, -3], [-29, -17, -12, -5]]; let i = 0;
  const play = () => {
    if (ac && !save.mute && !document.hidden) chords[i++ % 4].forEach((s, k) => {
      const t = ac.currentTime + k * 0.3, o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = 293.66 * 2 ** (s / 12);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.035, t + 3); g.gain.linearRampToValueAtTime(0, t + 9.5); o.connect(g); g.connect(wet); o.start(t); o.stop(t + 10);
    });
  };
  play(); setInterval(play, 7500);
}

/* ---------- 画布与布局 ---------- */
const cv = $('c'), g = cv.getContext('2d'), bg = document.createElement('canvas'), glow = document.createElement('canvas'), tiny = document.createElement('canvas');
let W, H, dpr, cell, ox, oy;
const X = x => ox + (x + 0.5) * cell, Y = y => oy + (y + 0.5) * cell;
function resize() {
  dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight;
  cv.width = W * dpr; cv.height = H * dpr; glow.width = Math.ceil(W / 4); glow.height = Math.ceil(H / 4); tiny.width = Math.ceil(W / 20); tiny.height = Math.ceil(H / 20);
  place(); paintBackground();
}
function place() {
  if (!lv) return; const top = playing ? 72 : H * .36, bottom = playing ? 86 : H * .27;
  cell = Math.min((W - 16) / lv.w, (H - top - bottom) / lv.h, 104); ox = (W - cell * lv.w) / 2; oy = top + (H - top - bottom - cell * lv.h) / 2;
}
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

function leaf(c, x, y, len, wid, a, fill, vein) {
  c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(len * .25, -wid, len * .75, -wid * .8, len, 0); c.bezierCurveTo(len * .75, wid * .8, len * .25, wid, 0, 0); c.fillStyle = fill; c.fill();
  if (vein) { c.strokeStyle = vein; c.lineWidth = Math.max(.5, wid * .06); c.beginPath(); c.moveTo(0, 0); c.lineTo(len * .92, 0); for (let i = 1; i < 6; i++) { const q = len * i / 6.5; c.moveTo(q, 0); c.lineTo(q + len * .12, -wid * .55 * Math.sin(i / 6.5 * Math.PI)); c.moveTo(q, 0); c.lineTo(q + len * .12, wid * .55 * Math.sin(i / 6.5 * Math.PI)); } c.stroke(); }
  c.restore();
}
function paintBackground() {
  bg.width = W * dpr; bg.height = H * dpr; const c = bg.getContext('2d'); c.scale(dpr, dpr);
  let q = c.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#0d3b40'); q.addColorStop(.45, '#07282b'); q.addColorStop(1, '#03110f'); c.fillStyle = q; c.fillRect(0, 0, W, H);
  // 月光从左上角漫进来
  const R = Math.max(W, H); q = c.createRadialGradient(W * .16, -H * .04, 0, W * .16, -H * .04, R * .8); q.addColorStop(0, 'rgba(178,228,214,.36)'); q.addColorStop(.3, 'rgba(92,170,160,.13)'); q.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = q; c.fillRect(0, 0, W, H);
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) { c.save(); c.translate(W * .16, -H * .05); c.rotate((38 + i * 11) * RAD); q = c.createLinearGradient(0, 0, R * 1.1, 0); q.addColorStop(0, 'rgba(160,220,205,.055)'); q.addColorStop(1, 'rgba(160,220,205,0)'); c.fillStyle = q; c.beginPath(); c.moveTo(0, 0); c.lineTo(R * 1.1, -R * (.02 + hash(i) * .05)); c.lineTo(R * 1.1, R * (.03 + hash(i + 9) * .05)); c.fill(); c.restore(); }
  // 虚化的远处光斑
  for (let i = 0; i < 26; i++) { const x = hash(i + 20) * W, y = hash(i + 50) * H, r = 10 + hash(i + 80) * 46; q = c.createRadialGradient(x, y, 0, x, y, r); const a = .018 + hash(i + 3) * .03; q.addColorStop(0, `rgba(150,220,180,${a})`); q.addColorStop(.8, `rgba(120,200,170,${a * .8})`); q.addColorStop(1, 'rgba(120,200,170,0)'); c.fillStyle = q; c.fillRect(x - r, y - r, r * 2, r * 2); }
  c.globalCompositeOperation = 'source-over';
  // 四周的叶子，越靠边越近、越暗
  const n = Math.round((W + H) / 13);
  for (let layer = 0; layer < 3; layer++) for (let i = 0; i < n; i++) {
    const u = hash(i * 3 + layer * 77), side = Math.floor(hash(i + layer * 31) * 4), inn = (2 - layer) * 26 * hash(i + 5);
    let x, y, a; if (side === 0) { x = -8 + inn; y = u * H; a = 0; } else if (side === 1) { x = W + 8 - inn; y = u * H; a = Math.PI; } else if (side === 2) { x = u * W; y = H + 10 - inn; a = -Math.PI / 2; } else { x = u * W; y = -14 + inn * .4; a = Math.PI / 2; if (u < .4) continue; }
    a += (hash(i + layer * 13 + 2) - .5) * 1.9; const len = (34 + hash(i + 60) * 66) * (1 - layer * .08), k = [1, .62, .34][layer], lit = Math.max(0, 1 - Math.hypot(x - W * .16, y) / R) * .8;
    const col = [8 + 26 * lit, 44 + 56 * lit, 40 + 38 * lit].map(v => v * k);
    leaf(c, x, y, len, len * (.16 + hash(i + 90) * .12), a, rgba(col, .96), layer < 2 ? rgba(col.map(v => v * 1.55 + 8), .35) : null);
  }
  q = c.createRadialGradient(W / 2, H * .5, R * .2, W / 2, H * .5, R * .78); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(0,8,8,.62)'); c.fillStyle = q; c.fillRect(0, 0, W, H);
}

/* ---------- 局面 ---------- */
let lv, idx = 0, endless = false, items = [], mirrors = [], state, moves = 0, won = 0, playing = false, T = 0, drag = null, sparks = [], hintsUsed = 0;
const SPEC = n => n < 4 ? { w: 5, h: 7, mirrors: 3, prisms: 1, buds: [2, 3], rocks: 1, maxSolutions: 2 } : n < 9 ? { w: 6, h: 8, mirrors: 4, prisms: 1, buds: [2, 3], rocks: 2, mix: 1, maxSolutions: 2 } : { w: 6, h: 8, mirrors: n % 3 ? 4 : 5, prisms: 1, buds: [2, 4], rocks: 3, mix: 2, maxSolutions: 2 };
const taps = [];

function load(i, inf = false) {
  endless = inf; idx = i; let src = null;
  if (inf) { for (let k = 0; k < 6 && !src; k++) src = generate(SPEC(i), 7000 + i * 131 + k, 2500); src = src || LEVELS[5]; } else src = LEVELS[i];
  lv = JSON.parse(JSON.stringify(src)); items = lv.items; mirrors = items.filter(m => m.t === 'M');
  mirrors.forEach((m, k) => { m.target = m.show = m.from = m.a; m.vel = 0; m.good = lv.solution[k] * STEP; m.pop = 0; });
  items.forEach((b, k) => { b.i = k; if (b.t === 'B') { b.open = 0; b.v = 0; b.on = false; b.partial = 0; } b.born = T + .15 + k * .07; });
  moves = 0; won = 0; hintsUsed = 0; drag = null; $('next').hidden = true; place(); label();
}
function label() {
  const t = TEXT[lang]; document.documentElement.lang = lang; document.title = t.title; $('tTitle').textContent = t.title; $('tSub').textContent = t.sub; $('start').textContent = t.start;
  $('name').textContent = endless ? t.nth(idx) : t.names[idx]; $('mTitle').textContent = t.levels; $('endless').textContent = t.endless;
  $('next').textContent = endless ? t.again : idx < LEVELS.length - 1 ? t.next : t.finish; say(endless ? '' : t.say[idx]);
  [['bMenu', 'menu'], ['bSound', 'sound'], ['bReset', 'reset'], ['bHint', 'hintBtn'], ['bClose', 'close']].forEach(([b, k]) => $(b).setAttribute('aria-label', t[k]));
  $('langs').replaceChildren(...[['zh', '中文'], ['en', 'English'], ['ja', '日本語']].map(([k, n]) => { const b = document.createElement('button'); b.textContent = n; b.setAttribute('aria-pressed', k === lang); b.onclick = () => { lang = save.lang = k; store(); label(); }; return b; }));
  $('wave').style.opacity = save.mute ? 0 : 1;
}
const say = s => { $('say').textContent = s; };
function menu() {
  $('grid').replaceChildren(...LEVELS.map((_, i) => { const b = document.createElement('button'); b.textContent = i + 1; b.disabled = i > save.done; if (i < save.done) b.className = 'done'; b.onclick = () => { $('menu').hidden = true; load(i); }; return b; }));
  $('menu').hidden = false;
}

/* ---------- 操作：点一下转一档，按住可以拖着转 ---------- */
const mirrorAt = (x, y) => { let best = null, d = cell * .62; for (const m of mirrors) { const q = Math.hypot(x - X(m.x), y - Y(m.y)); if (q < d) { d = q; best = m; } } return best; };
function turned(m) { moves++; m.pop = 1; const i = mirrors.indexOf(m); note(PENTA[(Math.round(m.target / STEP) % 8 + 8) % 8] + 12 * (i % 2), .07, .9); if (navigator.vibrate) try { navigator.vibrate(6); } catch (e) {} }
cv.addEventListener('pointerdown', e => {
  wakeAudio(); if (!playing || won) return; const m = mirrorAt(e.clientX, e.clientY); if (!m) return;
  e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (x) {}
  drag = { m, id: e.pointerId, x: e.clientX, y: e.clientY, a: null, last: Math.round(m.target / STEP) };
});
cv.addEventListener('pointermove', e => {
  if (!drag) { cv.style.cursor = playing && !won && mirrorAt(e.clientX, e.clientY) ? 'grab' : 'default'; return; }
  if (e.pointerId !== drag.id) return; const m = drag.m;
  if (drag.a === null) { if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 9) return; drag.a = Math.atan2(e.clientY - Y(m.y), e.clientX - X(m.x)) / RAD; return; }
  // 离轴心太近时角度不可信，等手指移开
  if (Math.hypot(e.clientX - X(m.x), e.clientY - Y(m.y)) < cell * .16) { drag.a = Math.atan2(e.clientY - Y(m.y), e.clientX - X(m.x)) / RAD; return; }
  const a = Math.atan2(e.clientY - Y(m.y), e.clientX - X(m.x)) / RAD; let d = a - drag.a; d = ((d + 540) % 360) - 180; drag.a = a; m.target += d;
  const s = Math.round(m.target / STEP); if (s !== drag.last) { drag.last = s; note(PENTA[(s % 8 + 8) % 8] + 12, .025, .35); }
});
const release = e => {
  if (!drag || e.pointerId !== drag.id) return; const m = drag.m;
  if (drag.a === null) { if (e.type === 'pointerup') { m.target = Math.round(m.target / STEP) * STEP + STEP; turned(m); } } else { m.target = Math.round(m.target / STEP) * STEP; turned(m); }
  drag = null;
};
cv.addEventListener('pointerup', release); cv.addEventListener('pointercancel', release);
$('start').onclick = () => { wakeAudio(); note(0, .1, 2.4); note(7, .08, 2.6, 'sine', .15); note(12, .08, 3, 'sine', .3); playing = true; $('title').classList.add('out'); $('top').style.opacity = $('bottom').style.opacity = 1; load(Math.min(save.done, LEVELS.length - 1)); };
$('bMenu').onclick = menu; $('bClose').onclick = () => { $('menu').hidden = true; };
$('endless').onclick = () => { $('menu').hidden = true; load(save.endless, true); };
$('bSound').onclick = () => { save.mute = !save.mute; store(); wakeAudio(); if (out) out.gain.value = save.mute ? 0 : .8; label(); };
$('bReset').onclick = () => { if (won) return load(idx, endless); mirrors.forEach(m => { m.target = m.from; }); note(-5, .08, 1); };
$('bHint').onclick = () => {
  if (won) return; const wrong = mirrors.filter(m => (((m.target - m.good) % 180) + 180) % 180 > 1); if (!wrong.length) return;
  const m = wrong[0]; m.target += (((m.good - m.target) % 180) + 180) % 180; m.pop = 1; hintsUsed++; say(TEXT[lang].hint); note(4, .08, 1.4); note(9, .06, 1.6, 'sine', .12);
};
$('next').onclick = () => { if (endless) load(idx + 1, true); else if (idx < LEVELS.length - 1) load(idx + 1); else load(save.endless, true); };

function burst(x, y, col, n) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = (.3 + Math.random() * 1.6) * cell; sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - cell * .4, life: 1, k: .35 + Math.random() * .5, col, s: 1 + Math.random() * 2.2 }); } }

/* ---------- 绘制 ---------- */
// 离开花园的光在边缘外淡出，不穿过文字和按钮
function clipOut(s) {
  if (s.end >= 0) return s; const dx = s.x2 - s.x1, dy = s.y2 - s.y1, m = .95; let u = 1;
  if (dx > 0) u = Math.min(u, (lv.w - 1 + m - s.x1) / dx); if (dx < 0) u = Math.min(u, (-m - s.x1) / dx); if (dy > 0) u = Math.min(u, (lv.h - 1 + m - s.y1) / dy); if (dy < 0) u = Math.min(u, (-m - s.y1) / dy);
  u = Math.max(0, u); return { ...s, x2: s.x1 + dx * u, y2: s.y1 + dy * u, fade: true };
}
function beams(c, scale, thick, alpha) {
  for (const s of state.segs) {
    c.lineCap = s.fade ? 'butt' : 'round';
    const col = HUE[s.c], x1 = X(s.x1) * scale, y1 = Y(s.y1) * scale, x2 = X(s.x2) * scale, y2 = Y(s.y2) * scale;
    const len = Math.hypot(x2 - x1, y2 - y1) || 1, cut = Math.max(0, 1 - 1.1 * cell * scale / len);
    for (const [w, a, wh] of thick) { const k = mixc(col, WHITE, wh); if (s.fade) { const q = c.createLinearGradient(x1, y1, x2, y2); q.addColorStop(0, rgba(k, a * alpha)); q.addColorStop(cut, rgba(k, a * alpha)); q.addColorStop(1, rgba(k, 0)); c.strokeStyle = q; } else c.strokeStyle = rgba(k, a * alpha); c.lineWidth = w * cell * scale; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); }
  }
}
function flower(b) {
  const x = X(b.x), y = Y(b.y), o = Math.max(0, b.open), e = Math.min(1, o), R = cell * .5 * b.grow, col = HUE[b.c], sway = calm ? 0 : Math.sin(T * .9 + b.i) * .05, rot = b.i * 1.3 + sway;
  g.save(); g.translate(x, y);
  // 托叶
  for (let i = 0; i < 5; i++) leaf(g, 0, 0, R * (.62 + .42 * e), R * .19, rot + .4 + i * TAU / 5, rgba(mixc([20, 74, 58], [46, 132, 88], e), 1), 'rgba(150,220,170,.22)');
  // 两层花瓣：闭合时短而旋紧，开放时舒展
  const twist = (1 - e) * 1.5, seed = b.c === 7 ? 9 : [0, 6, 7, 6, 8, 7, 8][b.c];
  for (let ring = 0; ring < 3; ring++) {
    const n = ring === 2 ? 5 : seed, L = R * [1, .76, .5][ring] * (.4 + .6 * o), w = L * (.24 + .16 * e) * (n > 7 ? .86 : 1);
    for (let i = 0; i < n; i++) {
      g.save(); g.rotate(rot + (i + ring * .5) * TAU / n + twist * (1 - ring * .2)); const q = g.createLinearGradient(0, 0, L, 0), base = mixc(NIGHT, b.c === 7 ? [252, 245, 228] : col, .42 + .55 * e);
      q.addColorStop(0, rgba(mixc(base, [40, 30, 60], .45 - .25 * e), 1)); q.addColorStop(.55, rgba(mixc(base, WHITE, .1 * ring * e), 1)); q.addColorStop(1, rgba(mixc(base, WHITE, .2 + .42 * e), 1));
      g.fillStyle = q; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(L * .3, -w * 1.1, L * .85, -w * 1.15, L, -w * .1); g.quadraticCurveTo(L * .95, 0, L, w * .1); g.bezierCurveTo(L * .85, w * 1.15, L * .3, w * 1.1, 0, 0); g.fill();
      g.strokeStyle = rgba(mixc(base, [0, 20, 20], .45), .45); g.lineWidth = .7; g.stroke(); g.strokeStyle = rgba(mixc(base, WHITE, .5), .28); g.beginPath(); g.moveTo(L * .15, 0); g.quadraticCurveTo(L * .5, -w * .12, L * .84, 0); g.stroke(); g.restore();
    }
  }
  if (e > .05) { for (let i = 0; i < 11; i++) { const a = i * 2.399 + rot, d = R * .035 * Math.sqrt(i) * 1.5 * e * 1.6; g.fillStyle = rgba([255, 240, 180], e); g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, R * .042, 0, TAU); g.fill(); } }
  // 配方光环：每段是需要的一种光，照到的那段亮起来
  const parts = [1, 2, 4].filter(p => b.c & p), got = state.lit[b.i], extra = got & ~b.c, ga = 1 - e;
  if (ga > .02) parts.forEach((p, i) => { const gap = parts.length > 1 ? .2 : 0, s0 = -Math.PI / 2 + i * TAU / parts.length + gap, s1 = s0 + TAU / parts.length - gap * 2, on = got & p; g.strokeStyle = rgba(mixc(HUE[p], WHITE, on ? .35 : 0), (on ? 1 : .62) * ga * (extra ? .5 : 1)); g.lineWidth = cell * (on ? .05 : .03); g.lineCap = 'round'; g.beginPath(); g.arc(0, 0, cell * .43 * b.grow, s0, parts.length > 1 ? s1 : s0 + TAU); g.stroke(); });
  g.restore();
}
function mirror(m) {
  const x = X(m.x), y = Y(m.y), L = cell * .37 * m.grow, held = drag && drag.m === m, p = m.pop;
  g.save(); g.translate(x, y);
  g.fillStyle = 'rgba(3,22,22,.5)'; g.beginPath(); g.arc(0, 0, L * 1.16, 0, TAU); g.fill();
  g.strokeStyle = `rgba(196,232,214,${held ? .7 : .26 + p * .4})`; g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, L * 1.16, 0, TAU); g.stroke();
  for (let i = 0; i < 16; i++) { const a = i * STEP * RAD; g.fillStyle = `rgba(214,240,224,${i % 2 ? .28 : .5})`; g.beginPath(); g.arc(Math.cos(a) * L * 1.16, Math.sin(a) * L * 1.16, i % 2 ? .9 : 1.5, 0, TAU); g.fill(); }
  g.rotate(m.show * RAD); const s = 1 + p * .08; g.scale(s, s);
  // 银质叶形镜框与镜面
  g.fillStyle = 'rgba(0,10,12,.45)'; g.beginPath(); g.ellipse(1, 4, L * 1.02, L * .2, 0, 0, TAU); g.fill();
  let q = g.createLinearGradient(0, -L * .2, 0, L * .2); q.addColorStop(0, '#f4fff8'); q.addColorStop(.35, '#8fb9ae'); q.addColorStop(.52, '#eafff6'); q.addColorStop(.7, '#5d8d85'); q.addColorStop(1, '#23504d');
  g.fillStyle = q; g.beginPath(); g.moveTo(-L * 1.05, 0); g.bezierCurveTo(-L * .6, -L * .24, L * .6, -L * .24, L * 1.05, 0); g.bezierCurveTo(L * .6, L * .24, -L * .6, L * .24, -L * 1.05, 0); g.fill();
  q = g.createLinearGradient(-L, 0, L, 0); q.addColorStop(0, '#b9f3ff'); q.addColorStop(.5, '#ffffff'); q.addColorStop(1, '#a5e4dc'); g.strokeStyle = q; g.lineWidth = L * .085; g.lineCap = 'round'; g.beginPath(); g.moveTo(-L * .84, 0); g.lineTo(L * .84, 0); g.stroke();
  g.fillStyle = '#fff3c9'; g.beginPath(); g.arc(0, 0, L * .1, 0, TAU); g.fill(); g.strokeStyle = '#6d7c4f'; g.lineWidth = 1; g.stroke(); g.restore();
}
function prism(p) {
  const x = X(p.x), y = Y(p.y), r = cell * .36 * p.grow; g.save(); g.translate(x, y + r * .12);
  const path = () => { g.beginPath(); for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * TAU / 3, b = a + TAU / 3; if (!i) g.moveTo(Math.cos(a - .12) * r, Math.sin(a - .12) * r); g.quadraticCurveTo(Math.cos(a) * r * 1.08, Math.sin(a) * r * 1.08, Math.cos(a + .12) * r, Math.sin(a + .12) * r); g.lineTo(Math.cos(b - .12) * r, Math.sin(b - .12) * r); } g.closePath(); };
  path(); let q = g.createLinearGradient(-r, -r, r, r); q.addColorStop(0, 'rgba(230,255,250,.5)'); q.addColorStop(.5, 'rgba(120,200,200,.2)'); q.addColorStop(1, 'rgba(220,240,255,.42)'); g.fillStyle = q; g.fill();
  g.save(); path(); g.clip(); g.globalCompositeOperation = 'lighter'; [HUE[1], HUE[3], HUE[2], HUE[4]].forEach((c, i) => { g.strokeStyle = rgba(c, .3); g.lineWidth = r * .13; g.beginPath(); g.moveTo(-r * .2 + i * r * .13, -r); g.lineTo(-r * .55 + i * r * .32, r); g.stroke(); }); g.restore();
  path(); g.strokeStyle = 'rgba(236,255,250,.92)'; g.lineWidth = 1.6; g.stroke(); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(0, -r * .8); g.lineTo(-r * .62, r * .32); g.lineTo(-r * .34, r * .32); g.closePath(); g.fill(); g.restore();
}
function source(s) {
  const x = X(s.x), y = Y(s.y), r = cell * .27 * s.grow, col = HUE[s.c], pulse = 1 + (calm ? 0 : Math.sin(T * 2.2) * .04); g.save(); g.translate(x, y); g.rotate(s.d * RAD);
  // 铃兰灯笼：花萼在后，光从开口出去
  for (let i = -2; i <= 2; i++) leaf(g, -r * .2, 0, r * 1.25, r * .3, Math.PI + i * .5, i % 2 ? '#1f6550' : '#2b8064', 'rgba(170,230,190,.3)');
  let q = g.createRadialGradient(r * .25, 0, 0, 0, 0, r * 1.15); q.addColorStop(0, '#ffffff'); q.addColorStop(.45, rgba(mixc(col, WHITE, .55), 1)); q.addColorStop(1, rgba(mixc(col, NIGHT, .3), 1)); g.fillStyle = q; g.beginPath(); g.moveTo(-r, 0); g.bezierCurveTo(-r * .9, -r * 1.1, r * .4, -r * 1.05, r * 1.05 * pulse, -r * .72); g.quadraticCurveTo(r * .7, 0, r * 1.05 * pulse, r * .72); g.bezierCurveTo(r * .4, r * 1.05, -r * .9, r * 1.1, -r, 0); g.fill();
  g.strokeStyle = rgba(mixc(col, NIGHT, .5), .6); g.lineWidth = 1; g.stroke(); g.restore();
}
function rock(k) {
  const x = X(k.x), y = Y(k.y), r = cell * .34 * k.grow; g.save(); g.translate(x, y); g.fillStyle = 'rgba(0,12,12,.45)'; g.beginPath(); g.ellipse(3, r * .5, r * 1.1, r * .55, 0, 0, TAU); g.fill();
  const pts = []; for (let i = 0; i < 9; i++) { const a = i * TAU / 9, d = r * (.82 + hash(k.i * 7 + i) * .26); pts.push([Math.cos(a) * d, Math.sin(a) * d * .88]); }
  g.beginPath(); pts.forEach((p, i) => { const n = pts[(i + 1) % 9], mx = (p[0] + n[0]) / 2, my = (p[1] + n[1]) / 2; i ? g.quadraticCurveTo(p[0], p[1], mx, my) : g.moveTo(mx, my); }); g.quadraticCurveTo(pts[0][0], pts[0][1], (pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2); g.closePath();
  const q = g.createLinearGradient(-r, -r, r * .6, r); q.addColorStop(0, '#6f9088'); q.addColorStop(.4, '#36544f'); q.addColorStop(1, '#10292a'); g.fillStyle = q; g.fill(); g.save(); g.clip();
  for (let i = 0; i < 26; i++) { const a = Math.PI + hash(i + k.i) * Math.PI * 1.1, d = r * (.45 + hash(i + 40) * .6); g.fillStyle = ['#3f8a5c', '#5aa76a', '#2b6b50'][i % 3]; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d * .85, r * (.08 + hash(i + 70) * .11), 0, TAU); g.fill(); } g.restore(); g.restore();
}
const flies = Array.from({ length: 22 }, (_, i) => ({ a: hash(i) * 99, x: hash(i + 100), y: hash(i + 200), s: .3 + hash(i + 300) * .7 }));

function draw() {
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.drawImage(bg, 0, 0, W, H);
  const shown = playing ? 1 : .34;
  // 草地上的露点
  if (playing) for (let x = 0; x < lv.w; x++) for (let y = 0; y < lv.h; y++) { g.fillStyle = 'rgba(180,226,208,.17)'; g.beginPath(); g.arc(X(x), Y(y), 1.3, 0, TAU); g.fill(); }
  items.forEach(i => { const q = Math.min(1, Math.max(0, (T - i.born) / .55)); i.grow = q === 1 ? 1 : 1 - (1 - q) ** 3 * Math.cos(q * 5); });
  g.globalAlpha = shown; items.forEach(i => { if (i.t === 'R') rock(i); });
  g.globalAlpha = 1;
  // 光：低清画布做光晕，原画布画光芯
  const beamIn = Math.min(1, Math.max(0, (T - items[0].born) / .9)) * shown, gl = glow.getContext('2d'), k = glow.width / W;
  gl.globalCompositeOperation = 'source-over'; gl.fillStyle = '#000'; gl.fillRect(0, 0, glow.width, glow.height); gl.globalCompositeOperation = 'lighter'; beams(gl, k, [[.2, .2, 0], [.09, .55, .1]], beamIn);
  items.forEach(b => { const a = b.t === 'B' ? Math.min(1, Math.max(0, b.open)) * .85 : b.t === 'S' ? .8 : 0; if (a <= 0) return; const x = X(b.x) * k, y = Y(b.y) * k, r = cell * k * (b.t === 'B' ? .72 : .6), q = gl.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, rgba(HUE[b.c], a * (b.c === 7 ? .3 : .5) * shown)); q.addColorStop(1, rgba(HUE[b.c], 0)); gl.fillStyle = q; gl.fillRect(x - r, y - r, r * 2, r * 2); });
  const ty = tiny.getContext('2d'); ty.globalCompositeOperation = 'copy'; ty.imageSmoothingEnabled = true; ty.drawImage(glow, 0, 0, tiny.width, tiny.height);
  g.globalCompositeOperation = 'lighter'; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.globalAlpha = .75; g.drawImage(tiny, 0, 0, W, H); g.globalAlpha = .8; g.drawImage(glow, 0, 0, W, H); g.globalAlpha = 1;
  beams(g, 1, [[.075, .3, .1], [.026, .95, .72]], beamIn);
  // 光里的浮尘
  state.segs.forEach((s, j) => { const dx = s.x2 - s.x1, dy = s.y2 - s.y1, L = Math.min(14, Math.hypot(dx, dy)), n = Math.floor(L * 5); for (let i = 0; i < n; i++) { const u = (hash(i + j * 17) + T * .035 * (calm ? 0 : 1) * (.5 + hash(i))) % 1, off = Math.sin(T * .8 + i * 2.1) * .07, a = (.35 + .65 * Math.sin(T * 2.3 + i * 1.9) ** 2) * .8 * beamIn, len = Math.hypot(dx, dy) || 1, px = X(s.x1 + dx * u - dy / len * off), py = Y(s.y1 + dy * u + dx / len * off); g.fillStyle = rgba(mixc(HUE[s.c], WHITE, .55), a); g.beginPath(); g.arc(px, py, .7 + hash(i + 7) * 1.1, 0, TAU); g.fill(); } });
  // 萤火虫
  flies.forEach(f => { const x = (f.x + Math.sin(T * .11 * f.s + f.a) * .09) * W, y = (f.y + Math.cos(T * .13 * f.s + f.a * 2) * .07) * H, a = Math.max(0, Math.sin(T * f.s * 1.3 + f.a)) * .75, r = 9, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(236,255,170,${a})`); q.addColorStop(.16, `rgba(206,240,130,${a * .5})`); q.addColorStop(1, 'rgba(190,240,120,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); });
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = shown; items.forEach(i => { if (i.t === 'B') flower(i); }); items.forEach(i => { if (i.t === 'M') mirror(i); if (i.t === 'P') prism(i); if (i.t === 'S') source(i); }); g.globalAlpha = 1;
  // 光点落在镜面上
  g.globalCompositeOperation = 'lighter'; state.segs.forEach(s => { const h = items[s.end]; if (!h || h.t === 'B') return; const x = X(s.x2), y = Y(s.y2), r = cell * .2, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, rgba(mixc(HUE[s.c], WHITE, .6), .85 * beamIn)); q.addColorStop(1, rgba(HUE[s.c], 0)); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); });
  sparks.forEach(p => { g.fillStyle = rgba(mixc(p.col, WHITE, .35), p.life); g.beginPath(); g.arc(p.x, p.y, p.s * (.4 + p.life * .6), 0, TAU); g.fill(); });
  // 第一关的无字引导：镜子外圈一圈圈荡开
  if (playing && !endless && idx === 0 && !moves && T > items[0].born + 1.6) { const m = mirrors[0], u = (T * .6) % 1; g.strokeStyle = `rgba(255,241,196,${(1 - u) * .8})`; g.lineWidth = 2; g.beginPath(); g.arc(X(m.x), Y(m.y), cell * (.42 + u * .4), 0, TAU); g.stroke(); }
  g.globalCompositeOperation = 'source-over';
}

/* ---------- 每帧 ---------- */
function step(dt) {
  T += dt;
  let still = !drag;
  mirrors.forEach(m => {
    const near = drag && drag.m === m ? 38 : 15; m.show += (m.target - m.show) * (1 - Math.exp(-near * dt)); if (Math.abs(m.target - m.show) < .15) m.show = m.target; else still = false; m.pop = Math.max(0, m.pop - dt * 3.2);
  });
  if (!playing) mirrors.forEach((m, i) => { m.target = m.show = m.a + (calm ? 0 : Math.sin(T * .22 + i * 2) * 34); });
  state = trace(lv, mirrors.map(m => m.show)); state.segs = state.segs.map(clipOut);
  items.forEach(b => {
    if (b.t !== 'B') return; const on = state.lit[b.i] === b.c && (playing || true);
    if (on && !b.on && still && playing) { b.on = true; burst(X(b.x), Y(b.y), HUE[b.c], calm ? 0 : 26); note(PENTA[2 + items.filter(q => q.on).length] , .13, 2.4); note(PENTA[4 + items.filter(q => q.on).length] , .07, 2.8, 'sine', .09); }
    if (!on) b.on = false;
    const goal = b.on ? 1 : on ? .55 : state.lit[b.i] & b.c ? .16 : 0; b.v += ((goal - b.open) * 60 - b.v * 9.5) * dt; b.open += b.v * dt;
  });
  if (playing && !won && still && state.solved && T > items[0].born + .8) {
    won = T; [0, 4, 7, 12, 16].forEach((s, i) => note(s, .1, 3.2, 'sine', .35 + i * .13));
    if (endless) save.endless = Math.max(save.endless, idx + 1); else save.done = Math.max(save.done, idx + 1); store();
    const w = TEXT[lang].win; say(w[(idx + moves) % w.length]); setTimeout(() => { if (won) { say(''); $('next').hidden = false; } }, 1700);
    if (!calm) [0, 350, 800].forEach(ms => setTimeout(() => { if (won) items.forEach(b => { if (b.t === 'B') burst(X(b.x), Y(b.y), HUE[b.c], 16); }); }, ms));
  }
  sparks = sparks.filter(p => { p.life -= dt * p.k; p.vx *= 1 - dt * 1.4; p.vy = p.vy * (1 - dt * 1.4) - cell * .1 * dt; p.x += p.vx * dt; p.y += p.vy * dt; return p.life > 0; });
}
let last = 0;
function frame(t) { const dt = Math.min(.04, (t - last) / 1000 || .016); last = t; step(dt); draw(); requestAnimationFrame(frame); }

lv = null; load(3); resize(); addEventListener('resize', resize); label();
addEventListener('keydown', e => { if (e.key === 'Escape') $('menu').hidden = true; });
window.__LG = { get: () => ({ idx, endless, won: !!won, done: save.done, moves, lit: state.lit, mirrors: mirrors.map(m => ({ x: X(m.x), y: Y(m.y), cur: m.target, good: m.good })), cell }), load };
requestAnimationFrame(frame);
}
