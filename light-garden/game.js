{
const $ = id => document.getElementById(id), { trace, generate, turns, STEP } = LightEngine, TAU = Math.PI * 2, RAD = Math.PI / 180;
const PER = 12, CHAPTERS = LEVELS.length / PER;

/* ---------- 存档（读不到也能玩） ---------- */
const KEY = 'light-garden-v1';
let save = { clear: {}, endless: 1, lang: null, mute: false, marks: false };
try { save = { ...save, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) {}
for (let i = 0; i < (save.done || 0); i++) save.clear[i] = save.clear[i] || 1; delete save.done;   // 旧小样的进度
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} };
let lang = TEXT[save.lang] ? save.lang : /^en/.test(navigator.language) ? 'en' : 'ja';
const cleared = () => Object.keys(save.clear).length, isOpen = i => i <= cleared() + 2;   // 卡住时可以先跳过两关
const nextUp = () => { for (let i = 0; i < LEVELS.length; i++) if (!save.clear[i]) return i; return -1; };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- 颜色 ---------- */
const HUE = { 1: [255, 84, 84], 2: [82, 236, 140], 3: [255, 208, 72], 4: [84, 158, 255], 5: [255, 112, 206], 6: [92, 236, 244], 7: [255, 242, 208] };
const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const mixc = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const WHITE = [255, 255, 255], NIGHT = [22, 58, 52], VINE = [null, [170, 226, 104], [255, 176, 120], [130, 210, 255]];
const TINT = [[.05, .24, .25], [.05, .17, .33], [.13, .23, .09], [.27, .15, .07], [.02, .26, .32], [.25, .07, .12]];   // 每章的夜色
let tint = TINT[0].slice(), chapter = 0;

/* ---------- 声音：全部现场合成 ---------- */
let ac, out, wet;
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21], tone = m => PENTA[(Math.round(m.target / STEP) % 8 + 8) % 8];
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
      const t = ac.currentTime + k * .3, o = ac.createOscillator(), q = ac.createGain(); o.frequency.value = 293.66 * 2 ** ((s + [0, -2, 3, -4, 1, -5][chapter]) / 12);
      q.gain.setValueAtTime(0, t); q.gain.linearRampToValueAtTime(.035, t + 3); q.gain.linearRampToValueAtTime(0, t + 9.5); o.connect(q); q.connect(wet); o.start(t); o.stop(t + 10);
    });
  };
  play(); setInterval(play, 7500);
}
document.addEventListener('visibilitychange', () => { if (ac) (document.hidden ? ac.suspend() : ac.resume()).catch(() => {}); });
function buzz() { try { const c = window.Capacitor; if (c && c.nativePromise && c.isNativePlatform()) c.nativePromise('Haptics', 'impact', { style: 'LIGHT' }).catch(() => {}); else if (navigator.vibrate) navigator.vibrate(6); } catch (e) {} }

/* ---------- 画布与布局 ---------- */
const cv = $('c'), g = cv.getContext('2d'), bg = document.createElement('canvas'), glow = document.createElement('canvas'), tiny = document.createElement('canvas');
let W, H, dpr, cell, ox, oy, quality = 2, fx = null, ripple = { x: .5, y: .5, t: -99, p: 0 };
const X = x => ox + (x + .5) * cell, Y = y => oy + (y + .5) * cell, ring = (x, y, p) => { ripple = { x: x / W, y: y / H, t: T, p }; };
function resize() {
  dpr = Math.min(devicePixelRatio || 1, [1, 1.5, 2][quality]); W = innerWidth; H = innerHeight;
  cv.width = W * dpr; cv.height = H * dpr; glow.width = Math.ceil(W / 4); glow.height = Math.ceil(H / 4); tiny.width = Math.ceil(W / 12); tiny.height = Math.ceil(H / 12);
  place(); paintLeaves(); if (fx) fx.resize(W, H, [.34, .5, .75][quality]);
}
function place() {
  if (!lv) return; const css = (id, k) => parseFloat(getComputedStyle($(id))[k]) || 0, st = css('top', 'top') - 12, sb = css('bottom', 'bottom') - 16;   // 刘海和底部横条的高度
  const top = st + (playing ? 78 : H * .05), bottom = sb + (playing ? 92 : H * .2);
  cell = Math.min((W - 16) / lv.w, (H - top - bottom) / lv.h, W > 700 && H > 1000 ? 136 : 104); ox = (W - cell * lv.w) / 2; oy = top + (H - top - bottom - cell * lv.h) / 2;
}
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
function leaf(c, x, y, len, wid, a, fill, vein) {
  c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(len * .25, -wid, len * .75, -wid * .8, len, 0); c.bezierCurveTo(len * .75, wid * .8, len * .25, wid, 0, 0); c.fillStyle = fill; c.fill();
  if (vein) { c.strokeStyle = vein; c.lineWidth = Math.max(.5, wid * .06); c.beginPath(); c.moveTo(0, 0); c.lineTo(len * .92, 0); for (let i = 1; i < 6; i++) { const q = len * i / 6.5; c.moveTo(q, 0); c.lineTo(q + len * .12, -wid * .55 * Math.sin(i / 6.5 * Math.PI)); c.moveTo(q, 0); c.lineTo(q + len * .12, wid * .55 * Math.sin(i / 6.5 * Math.PI)); } c.stroke(); }
  c.restore();
}
// 四周的叶子只画一次；明暗和颜色由着色器按光来打
function paintLeaves() {
  bg.width = W * dpr; bg.height = H * dpr; const c = bg.getContext('2d'), R = Math.max(W, H), n = Math.round((W + H) / 13); c.scale(dpr, dpr);
  for (let layer = 0; layer < 3; layer++) for (let i = 0; i < n; i++) {
    const u = hash(i * 3 + layer * 77), side = Math.floor(hash(i + layer * 31) * 4), inn = (2 - layer) * 26 * hash(i + 5); let x, y, a;
    if (side === 0) { x = -8 + inn; y = u * H; a = 0; } else if (side === 1) { x = W + 8 - inn; y = u * H; a = Math.PI; } else if (side === 2) { x = u * W; y = H + 10 - inn; a = -Math.PI / 2; } else { x = u * W; y = -14 + inn * .4; a = Math.PI / 2; if (u < .4) continue; }
    a += (hash(i + layer * 13 + 2) - .5) * 1.9; const len = (34 + hash(i + 60) * 66) * (1 - layer * .08), k = [1, .62, .34][layer], lit = Math.max(0, 1 - Math.hypot(x - W * .16, y) / R) * .8;
    const col = [12 + 30 * lit, 46 + 58 * lit, 42 + 40 * lit].map(v => v * k); leaf(c, x, y, len, len * (.16 + hash(i + 90) * .12), a, rgba(col, 1), layer < 2 ? rgba(col.map(v => v * 1.6 + 10), .4) : null);
  }
}

/* ---------- 局面 ---------- */
let lv, idx = 0, endless = false, items = [], mirrors = [], state, moves = 0, won = 0, playing = false, T = 0, drag = null, sparks = [], hinted = false;
const HOME = { w: 6, h: 11, solution: [3, 5], taps: 0, items: [{ t: 'S', x: 1, y: 0, d: 90, c: 7 }, { t: 'B', x: 1, y: 2, c: 7 }, { t: 'P', x: 1, y: 4 }, { t: 'M', x: 3, y: 6, a: 67.5 }, { t: 'M', x: 0, y: 5, a: 112.5 }, { t: 'B', x: 3, y: 8, c: 1 }, { t: 'B', x: 0, y: 8, c: 4 }, { t: 'B', x: 1, y: 9, c: 2 }] };
const ENDLESS = [{ mirrors: 4, prisms: 1, mix: 1 }, { mirrors: 2, veils: 2, prisms: 1 }, { mirrors: 2, veils: 2, filters: 2, source: 7 }, { mirrors: 5, links: 2, prisms: 1 }, { mirrors: 3, twins: 1, veils: 1, prisms: 1 }, { mirrors: 2, veils: 1, moths: 1, prisms: 1 }, { mirrors: 4, veils: 1, links: 1, twins: 1, prisms: 1 }];
const SPEC = n => n < 4 ? { w: 5, h: 7, mirrors: 3, prisms: 1, buds: [2, 3], rocks: 1, maxSolutions: 2 } : { w: 6, h: 8, buds: [2, 5], rocks: 2, maxSolutions: 3, ...ENDLESS[n % ENDLESS.length] };

function load(i, inf = false) {
  endless = inf; idx = i; let src = null;
  if (!playing) src = HOME; else if (inf) { for (let k = 0; k < 8 && !src; k++) src = generate(SPEC(i), 7000 + i * 131 + k, 700); src = src || LEVELS[6 + i % (LEVELS.length - 6)]; } else src = LEVELS[i];
  lv = JSON.parse(JSON.stringify(src)); items = lv.items; mirrors = items.filter(turns); chapter = !playing ? 0 : inf ? i % CHAPTERS : Math.floor(i / PER);
  mirrors.forEach((m, k) => { m.target = m.show = m.from = m.a; m.good = lv.solution[k] * STEP; m.pop = 0; m.kin = m.g ? mirrors.filter(q => q.g === m.g) : [m]; });
  items.forEach((b, k) => { b.i = k; b.open = b.v = b.grow = 0; b.on = false; b.born = T + .15 + k * .05; });
  state = trace(lv, mirrors.map(m => m.a)); state.view = []; moves = 0; won = 0; hinted = false; drag = null; sparks = []; $('next').hidden = true; $('win').className = ''; document.body.classList.remove('won'); place(); label();
  if (playing) { ring(X(items[0].x), Y(items[0].y), .5); if (!inf && i % PER === 0 && !save.clear[i]) card(chapter); }
}
const numeral = c => ({ ja: '壱弐参肆伍陸', zh: '壹贰叁肆伍陆', en: '123456' })[lang][c], levelName = i => TEXT[lang].ch[Math.floor(i / PER)] + ' ' + (i % PER + 1);
function label() {
  const t = TEXT[lang]; document.documentElement.lang = lang; document.title = t.title; cv.setAttribute('aria-label', t.title);
  $('tTitle').textContent = t.title; $('tSub').replaceChildren(...t.sub.map(s => { const e = document.createElement('span'); e.textContent = s; return e; }));
  $('start').textContent = cleared() ? t.cont : t.start; $('tMap').textContent = t.map; $('name').textContent = endless ? t.nth(idx) : levelName(idx);
  $('next').textContent = nextLabel(); say(endless ? '' : t.say[chapter][idx % PER] || ''); count();
  [['bMenu', 'menu'], ['bSound', 'sound'], ['bReset', 'reset'], ['bHint', 'hintBtn'], ['bClose', 'close'], ['bPrev', 'prev'], ['bFwd', 'fwd']].forEach(([b, k]) => $(b).setAttribute('aria-label', t[k]));
  $('endless').textContent = t.endless; $('bMarks').textContent = t.marks; $('bMarks').setAttribute('aria-pressed', save.marks); $('bSound2').textContent = t.sound; $('bSound2').setAttribute('aria-pressed', !save.mute);
  document.querySelectorAll('.langs').forEach(el => el.replaceChildren(...[['ja', '日本語'], ['en', 'English'], ['zh', '中文']].map(([k, n]) => { const b = document.createElement('button'); b.textContent = n; b.lang = k; b.setAttribute('aria-pressed', k === lang); b.onclick = () => { lang = save.lang = k; store(); label(); if (!$('map').hidden) wheel(); }; return b; })));
  $('wave').style.opacity = save.mute ? 0 : 1;
}
const nextLabel = () => { const t = TEXT[lang]; return endless ? t.again : nextUp() < 0 ? t.endless : t.next; };
const say = s => { $('say').textContent = s; }, count = () => { $('moves').textContent = playing && moves ? TEXT[lang].moves(moves) : ''; };
let cardTimer = 0;
function card(c) {
  const t = TEXT[lang], el = $('card'); $('cNum').textContent = numeral(c); $('cName').textContent = t.ch[c]; $('cIntro').textContent = t.intro[c];
  el.hidden = false; el.className = ''; void el.offsetWidth; el.className = 'go'; clearTimeout(cardTimer); cardTimer = setTimeout(() => { el.hidden = true; }, 3400);
  note(0, .07, 3); note(7, .06, 3, 'sine', .2); note(14, .05, 3.4, 'sine', .4);
}
$('card').addEventListener('pointerdown', () => { $('card').hidden = true; });

/* ---------- 选关：一章是一朵十二瓣的花 ---------- */
let page = 0, sx = null; const NS = 'http://www.w3.org/2000/svg', PETAL_HUE = [[1, 3], [4, 6], [2, 3], [3, 1], [6, 2], [5, 1]];
function wheel() {
  const t = TEXT[lang], s = $('wheel'), mk = (n, a, p, text) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (text !== undefined) e.textContent = text; p.append(e); return e; }; s.replaceChildren();
  const now = nextUp(); let n = 0;
  for (let k = 0; k < PER; k++) {
    const i = page * PER + k, open = isOpen(i), got = save.clear[i], a = k * 30, col = mixc(HUE[PETAL_HUE[page][0]], HUE[PETAL_HUE[page][1]], k / 11); if (got) n++;
    const b = mk('g', { class: 'petal' + (got ? ' got' : '') + (got === 2 ? ' gold' : '') + (open ? '' : ' shut') + (i === now ? ' now' : ''), role: 'button', tabindex: open ? 0 : -1, 'aria-label': levelName(i), 'aria-disabled': !open, style: `--c:${rgba(col, 1)};--d:${k * 35}ms` }, mk('g', { transform: `rotate(${a})` }, s));
    mk('path', { d: 'M0 -66 C-22 -84 -37 -122 -17 -152 Q-5 -165 0 -168 Q5 -165 17 -152 C37 -122 22 -84 0 -66Z' }, b); mk('path', { class: 'vein', d: 'M0 -74 L0 -92 M0 -138 L0 -156' }, b);
    mk('text', { transform: `translate(0 -115) rotate(${-a})`, 'text-anchor': 'middle', 'dominant-baseline': 'central' }, b, k + 1); if (got === 2) mk('circle', { cy: -146, r: 3.4, class: 'star' }, b);
    const go = () => { if (!open) return; closeMap(); begin(); load(i); }; b.addEventListener('click', go); b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
  }
  mk('circle', { r: 54, class: 'core' }, s); mk('text', { class: 'big', 'text-anchor': 'middle', 'dominant-baseline': 'central', y: -8 }, s, numeral(page)); mk('text', { class: 'small', 'text-anchor': 'middle', y: 34 }, s, n + ' / ' + PER);
  $('mName').textContent = t.ch[page]; $('mIntro').textContent = t.intro[page]; $('bPrev').disabled = page === 0; $('bFwd').disabled = page === CHAPTERS - 1;
}
function openMap() { page = playing && !endless ? chapter : Math.floor(Math.max(0, nextUp()) / PER); $('map').hidden = false; document.body.classList.add('mapping'); wheel(); }
function closeMap() { $('map').hidden = true; document.body.classList.remove('mapping'); }
const flip = d => { const p = Math.min(CHAPTERS - 1, Math.max(0, page + d)); if (p !== page) { page = p; wheel(); note(PENTA[p], .06, 1.2); } };
$('bPrev').onclick = () => flip(-1); $('bFwd').onclick = () => flip(1);
$('map').addEventListener('pointerdown', e => { sx = e.clientX; }); $('map').addEventListener('pointerup', e => { if (sx !== null && Math.abs(e.clientX - sx) > 60) flip(e.clientX < sx ? 1 : -1); sx = null; });

/* ---------- 操作：点一下转一格；按住往外拖，镜子就朝向手指，一格一格卡住 ---------- */
const mirrorAt = (x, y) => { let best = null, d = Math.max(cell * .72, 40); for (const m of mirrors) { const q = Math.hypot(x - X(m.x), y - Y(m.y)); if (q < d) { d = q; best = m; } } return best; };
const spin = (m, d) => m.kin.forEach(q => { q.target += d; });
function turned(m, n) { moves += n; count(); m.kin.forEach(q => { q.pop = 1; }); note(tone(m) + 12 * (mirrors.indexOf(m) % 2), .07, .9); if (m.g) note(tone(m) + 7, .04, 1.1, 'sine', .05); buzz(); }
cv.addEventListener('pointerdown', e => {
  wakeAudio(); if (drag && (e.isPrimary || e.pointerId === drag.id)) release({ type: 'pointercancel', pointerId: drag.id });   // 系统吞掉了上一次抬手
  if (!playing || won || drag) return; const m = mirrorAt(e.clientX, e.clientY); if (!m) return;
  e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (x) {}
  drag = { m, id: e.pointerId, x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, aim: false, far: 0, t: performance.now(), from: m.target };
});
cv.addEventListener('pointermove', e => {
  if (!drag) { cv.style.cursor = playing && !won && mirrorAt(e.clientX, e.clientY) ? 'grab' : 'default'; return; }
  if (e.pointerId !== drag.id) return; const m = drag.m, dx = e.clientX - X(m.x), dy = e.clientY - Y(m.y), r = Math.hypot(dx, dy); drag.px = e.clientX; drag.py = e.clientY;
  drag.far = Math.max(drag.far, Math.hypot(e.clientX - drag.x, e.clientY - drag.y)); if (!drag.aim && drag.far >= 16 && r > cell * .32) drag.aim = true;
  if (!drag.aim || r < cell * .26) return;   // 离轴心太近时方向不可信，保持原来那一格
  const off = (((Math.atan2(dy, dx) / RAD - m.target + 90) % 180) + 180) % 180 - 90;   // 镜子转半圈是一样的，取近的一边
  if (Math.abs(off) > STEP * .5 + 4) { spin(m, Math.round(off / STEP) * STEP); m.kin.forEach(q => { q.pop = Math.max(q.pop, .5); }); note(tone(m) + 12, .035, .35); buzz(); }   // 多过 4 度才换格，手抖不会来回跳
});
const release = e => {
  if (!drag || e.pointerId !== drag.id) return; const { m, from, far, aim, t } = drag, up = e.type === 'pointerup', quick = performance.now() - t < 220 && far < 30; drag = null;
  if (up && (!aim || quick)) { spin(m, from - m.target + STEP); turned(m, 1); return; }   // 点得再歪也算点
  const n = Math.abs(Math.round((m.target - from) / STEP)) % 8; if (n) turned(m, Math.min(n, 8 - n));
};
['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => cv.addEventListener(n, release));
function dial() {   // 按住时在手指外面亮出刻度盘，手挡不住
  if (!drag) return; const m = drag.m, x = X(m.x), y = Y(m.y), R = cell * 1.12, a = m.show * RAD; g.save(); g.translate(x, y); g.lineCap = 'round';
  g.strokeStyle = 'rgba(255,243,201,.28)'; g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.stroke();
  for (let i = 0; i < 16; i++) { const q = i * STEP * RAD, on = Math.abs(Math.cos(q - m.target * RAD)) > .985, k = on ? .13 : .05; g.strokeStyle = on ? '#fff3c9' : 'rgba(224,246,236,.6)'; g.lineWidth = on ? 4 : 1.6; g.beginPath(); g.moveTo(Math.cos(q) * R * (1 - k), Math.sin(q) * R * (1 - k)); g.lineTo(Math.cos(q) * R * (1 + k), Math.sin(q) * R * (1 + k)); g.stroke(); }
  g.strokeStyle = 'rgba(255,243,201,.5)'; g.lineWidth = 1.4; g.setLineDash([2, 6]); g.beginPath(); for (const d of [-1, 1]) { g.moveTo(Math.cos(a) * cell * .46 * d, Math.sin(a) * cell * .46 * d); g.lineTo(Math.cos(a) * R * .85 * d, Math.sin(a) * R * .85 * d); } g.stroke(); g.restore();
}
function begin() { wakeAudio(); if (playing) return; playing = true; document.body.classList.add('playing'); note(0, .1, 2.4); note(7, .08, 2.6, 'sine', .15); note(12, .08, 3, 'sine', .3); }
$('start').onclick = () => { begin(); const i = nextUp(); i < 0 ? load(save.endless, true) : load(i); };
$('tMap').onclick = () => { wakeAudio(); openMap(); }; $('bMenu').onclick = openMap; $('bClose').onclick = closeMap;
$('endless').onclick = () => { closeMap(); begin(); load(save.endless, true); };
$('bSound').onclick = $('bSound2').onclick = () => { save.mute = !save.mute; store(); wakeAudio(); if (out) out.gain.value = save.mute ? 0 : .8; label(); };
$('bMarks').onclick = () => { save.marks = !save.marks; store(); label(); };
$('bReset').onclick = () => { if (won) return; mirrors.forEach(m => { m.target = m.from; }); moves = 0; hinted = false; count(); note(-5, .08, 1); };
$('bHint').onclick = () => {
  if (won) return; const m = mirrors.find(q => (((q.target - q.good) % 180) + 180) % 180 > 1); if (!m) return;
  spin(m, (((m.good - m.target) % 180) + 180) % 180); m.kin.forEach(q => { q.pop = 1; }); hinted = true; say(TEXT[lang].hint); note(4, .08, 1.4); note(9, .06, 1.6, 'sine', .12);
};
$('next').onclick = () => { if (endless) return load(idx + 1, true); let i = idx + 1; while (i < LEVELS.length && save.clear[i]) i++; if (i >= LEVELS.length) i = nextUp(); i < 0 ? load(save.endless, true) : load(i); };
addEventListener('keydown', e => { if (e.key === 'Escape') closeMap(); });

/* ---------- 绘制 ---------- */
function burst(x, y, col, n) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = (.3 + Math.random() * 1.6) * cell; sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - cell * .4, life: 1, k: .35 + Math.random() * .5, col, s: 1 + Math.random() * 2.2 }); } }
function clipOut(s) {
  if (s.end >= 0) return s; const dx = s.x2 - s.x1, dy = s.y2 - s.y1, m = .95; let u = 1;
  if (dx > 0) u = Math.min(u, (lv.w - 1 + m - s.x1) / dx); if (dx < 0) u = Math.min(u, (-m - s.x1) / dx); if (dy > 0) u = Math.min(u, (lv.h - 1 + m - s.y1) / dy); if (dy < 0) u = Math.min(u, (-m - s.y1) / dy);
  u = Math.max(0, u); return { ...s, x2: s.x1 + dx * u, y2: s.y1 + dy * u, fade: true };
}
// 开局时光从灯里一路射出去
function reveal(segs) {
  const u = (T - items[0].born - .15) / .95; if (u >= 1) return segs; const at = new Map(), key = (x, y) => x.toFixed(2) + ',' + y.toFixed(2); let max = 1;
  segs = segs.map(s => { const len = Math.hypot(s.x2 - s.x1, s.y2 - s.y1), a = key(s.x1, s.y1), b = key(s.x2, s.y2), d0 = at.has(a) ? at.get(a) : at.size ? max * .6 : 0; if (!at.has(b)) at.set(b, d0 + len); max = Math.max(max, d0 + len); return { ...s, d0, len }; });
  const far = Math.max(0, u) * max; return segs.filter(s => s.d0 < far).map(s => { const q = Math.min(1, (far - s.d0) / (s.len || 1)); return q === 1 ? s : { ...s, x2: s.x1 + (s.x2 - s.x1) * q, y2: s.y1 + (s.y2 - s.y1) * q, end: -1 }; });
}
function beams(c, scale, thick) {
  for (const s of state.view) {
    c.lineCap = s.fade ? 'butt' : 'round'; const col = HUE[s.c], x1 = X(s.x1) * scale, y1 = Y(s.y1) * scale, x2 = X(s.x2) * scale, y2 = Y(s.y2) * scale, cut = Math.max(0, 1 - 1.1 * cell * scale / (Math.hypot(x2 - x1, y2 - y1) || 1));
    for (const [w, a, wh] of thick) { const k = mixc(col, WHITE, wh); if (s.fade) { const q = c.createLinearGradient(x1, y1, x2, y2); q.addColorStop(0, rgba(k, a)); q.addColorStop(cut, rgba(k, a)); q.addColorStop(1, rgba(k, 0)); c.strokeStyle = q; } else c.strokeStyle = rgba(k, a); c.lineWidth = w * cell * scale; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); }
  }
}
// 色标：红圆、绿三角、蓝方，不靠颜色也能分辨
function pip(p, x, y, r, a) { g.save(); g.translate(x, y); g.beginPath(); if (p === 1) g.arc(0, 0, r, 0, TAU); else if (p === 2) { g.moveTo(0, -r * 1.2); g.lineTo(r * 1.1, r * .8); g.lineTo(-r * 1.1, r * .8); g.closePath(); } else g.rect(-r * .9, -r * .9, r * 1.8, r * 1.8); g.fillStyle = rgba(mixc(HUE[p], WHITE, .45), a); g.fill(); g.strokeStyle = `rgba(2,20,20,${a})`; g.lineWidth = 1.5; g.stroke(); g.restore(); }
function pips(c, x, y, r) { const ps = [1, 2, 4].filter(p => c & p); ps.forEach((p, i) => pip(p, x + (i - (ps.length - 1) / 2) * r * 2.6, y, r, 1)); }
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
  if (save.marks && ga > .02) parts.forEach((p, i) => { const a = -Math.PI / 2 + (i + .5) * TAU / parts.length; pip(p, Math.cos(a) * cell * .43, Math.sin(a) * cell * .43, cell * .075, ga); });
  g.restore();
}
function mirror(m) {
  const x = X(m.x), y = Y(m.y), L = cell * .37 * m.grow, held = drag && drag.m.kin.includes(m), p = m.pop, veil = m.t === 'V', rim = m.g ? VINE[m.g] : [196, 232, 214];
  g.save(); g.translate(x, y); g.fillStyle = 'rgba(2,16,18,.55)'; g.beginPath(); g.arc(0, 0, L * 1.16, 0, TAU); g.fill();
  g.strokeStyle = rgba(rim, held ? .95 : (m.g ? .6 : .3) + p * .4); g.lineWidth = held ? 2 : 1.2; g.stroke();
  for (let i = 0; i < 16; i++) { const a = i * STEP * RAD, near = Math.abs(Math.cos(a - m.show * RAD)) > .985; g.fillStyle = near ? '#fff6d8' : rgba(rim, i % 2 ? .3 : .55); g.beginPath(); g.arc(Math.cos(a) * L * 1.16, Math.sin(a) * L * 1.16, near ? 2.3 : i % 2 ? .9 : 1.5, 0, TAU); g.fill(); }
  g.rotate(m.show * RAD); g.scale(1 + p * .1, 1 + p * .1); g.lineCap = 'round'; let q = g.createLinearGradient(0, -L * .2, 0, L * .2);
  (veil ? [[0, 'rgba(214,246,255,.6)'], [.5, 'rgba(120,190,220,.16)'], [1, 'rgba(214,246,255,.6)']] : [[0, '#f4fff8'], [.35, '#8fb9ae'], [.52, '#eafff6'], [.7, '#5d8d85'], [1, '#23504d']]).forEach(([a, c]) => q.addColorStop(a, c));
  g.fillStyle = q; g.beginPath(); g.moveTo(-L * 1.05, 0); g.bezierCurveTo(-L * .6, -L * .24, L * .6, -L * .24, L * 1.05, 0); g.bezierCurveTo(L * .6, L * .24, -L * .6, L * .24, -L * 1.05, 0); g.fill();
  if (veil) { g.strokeStyle = 'rgba(226,250,255,.95)'; g.lineWidth = 1.2; g.stroke(); g.beginPath(); for (let i = -4; i <= 4; i++) { const u = i / 5, h = .17 * (1 - u * u) * L; g.moveTo(u * L, -h); g.lineTo(u * L, h); } g.strokeStyle = 'rgba(226,250,255,.6)'; g.lineWidth = 1; g.stroke(); }
  else { q = g.createLinearGradient(-L, 0, L, 0); q.addColorStop(0, '#b9f3ff'); q.addColorStop(.5, '#ffffff'); q.addColorStop(1, '#a5e4dc'); g.strokeStyle = q; g.lineWidth = L * .085; g.beginPath(); g.moveTo(-L * .84, 0); g.lineTo(L * .84, 0); g.stroke(); }
  g.fillStyle = m.g ? rgba(rim, 1) : '#fff3c9'; g.beginPath(); g.arc(0, 0, L * .1, 0, TAU); g.fill(); g.strokeStyle = 'rgba(20,50,40,.8)'; g.lineWidth = 1; g.stroke(); g.restore();
}
function vines() {
  mirrors.forEach(m => { if (m.g && m.kin[0] === m) m.kin.slice(1).forEach(b => {
    const x1 = X(m.x), y1 = Y(m.y), x2 = X(b.x), y2 = Y(b.y), dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), off = Math.min(46, L * .2) + (calm ? 0 : Math.sin(T * .8 + m.g) * 5), cx = (x1 + x2) / 2 - dy / L * off, cy = (y1 + y2) / 2 + dx / L * off, col = VINE[m.g], pop = m.pop;
    const at = u => [(1 - u) ** 2 * x1 + 2 * u * (1 - u) * cx + u * u * x2, (1 - u) ** 2 * y1 + 2 * u * (1 - u) * cy + u * u * y2], n = Math.max(3, Math.round(L / 24)); g.globalAlpha = Math.min(m.grow, b.grow, 1); g.lineCap = 'round';
    [[5, .22], [2.2, .8]].forEach(([w, a]) => { g.strokeStyle = rgba(mixc(mixc(col, NIGHT, .35), WHITE, pop * .5), a); g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo(cx, cy, x2, y2); g.stroke(); });
    for (let i = 1; i < n; i++) { const [px, py] = at(i / n), [qx, qy] = at(i / n + .02); leaf(g, px, py, 13, 4.5, Math.atan2(qy - py, qx - px) + (i % 2 ? .9 : -.9), rgba(mixc(col, NIGHT, .25), 1), null); }
    if (pop > 0) { const [px, py] = at(1 - pop); g.fillStyle = rgba(mixc(col, WHITE, .6), pop); g.beginPath(); g.arc(px, py, 5, 0, TAU); g.fill(); } g.globalAlpha = 1;
  }); });
}
function filter(f) {
  const x = X(f.x), y = Y(f.y), r = cell * .4 * f.grow, col = HUE[f.c]; g.save(); g.translate(x, y); g.rotate(-Math.PI / 2 + (calm ? 0 : Math.sin(T * .7 + f.i) * .03)); g.translate(-r, 0);
  const q = g.createLinearGradient(0, -r * .5, r * 2, r * .5); q.addColorStop(0, rgba(col, .75)); q.addColorStop(.5, rgba(mixc(col, WHITE, .35), .5)); q.addColorStop(1, rgba(col, .8)); leaf(g, 0, 0, r * 2, r * .92, 0, q, rgba(mixc(col, WHITE, .75), .85));
  g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(r * .5, -r * .92, r * 1.5, -r * .74, r * 2, 0); g.bezierCurveTo(r * 1.5, r * .74, r * .5, r * .92, 0, 0); g.strokeStyle = rgba(mixc(col, WHITE, .65), 1); g.lineWidth = 1.6; g.stroke(); g.restore(); if (save.marks) pips(f.c, x, y, cell * .08);
}
function twin(m) {
  const x = X(m.x), y = Y(m.y), r = cell * .38 * m.grow, on = state.hits.has(m.i); g.save(); g.translate(x, y);
  for (let i = 0; i < 3; i++) { const u = ((calm ? 0 : T) * .35 + i / 3) % 1; g.strokeStyle = `rgba(140,244,232,${(1 - u) * (on ? .7 : .28)})`; g.lineWidth = 1.4; g.beginPath(); g.arc(0, r * .1, r * (.35 + u * .85), 0, TAU); g.stroke(); }
  let q = g.createLinearGradient(0, 0, 0, r); q.addColorStop(0, '#fff7e2'); q.addColorStop(1, '#6f8f82'); g.fillStyle = q; g.beginPath(); g.moveTo(-r * .2, -r * .05); g.bezierCurveTo(-r * .16, r * .4, -r * .32, r * .75, -r * .3, r * .85); g.quadraticCurveTo(0, r * .98, r * .3, r * .85); g.bezierCurveTo(r * .32, r * .75, r * .16, r * .4, r * .2, -r * .05); g.fill();
  q = g.createRadialGradient(-r * .25, -r * .5, 0, 0, -r * .2, r * 1.05); q.addColorStop(0, '#d6fff6'); q.addColorStop(.4, on ? '#4fe3d2' : '#2f9f9c'); q.addColorStop(1, '#0b4a55'); g.fillStyle = q; g.beginPath(); g.moveTo(-r * .92, 0); g.bezierCurveTo(-r * .85, -r * 1.15, r * .85, -r * 1.15, r * .92, 0); g.quadraticCurveTo(0, r * .26, -r * .92, 0); g.fill();
  g.strokeStyle = 'rgba(214,255,246,.55)'; g.lineWidth = 1; g.stroke(); [[-.45, -.32, .11], [.08, -.55, .14], [.5, -.24, .1], [-.05, -.14, .07]].forEach(([a, b, c]) => { g.fillStyle = 'rgba(240,255,246,.88)'; g.beginPath(); g.ellipse(a * r, b * r, c * r, c * r * .8, 0, 0, TAU); g.fill(); }); g.restore();
}
function moth(m) {
  const x = X(m.x), y = Y(m.y), r = cell * .4 * m.grow, wake = Math.max(0, Math.min(1.2, m.open)), t = calm ? 0 : T, up = wake > .1, beat = up ? Math.abs(Math.sin(t * 15)) * .45 * wake : Math.sin(t * 1.1 + m.i) * .03; g.save(); g.translate(x, y + (up ? Math.sin(t * 21) * 1.6 : 0));
  if (wake > .05) { g.strokeStyle = `rgba(255,120,96,${wake * (.55 + .4 * Math.sin(t * 7))})`; g.lineWidth = 2.4; g.setLineDash([6, 6]); g.beginPath(); g.arc(0, 0, cell * .44, 0, TAU); g.stroke(); g.setLineDash([]); }
  for (const s of [-1, 1]) {
    g.save(); g.scale(s * (.72 + wake * .28 - beat), 1); const q = g.createLinearGradient(0, -r, r, r); q.addColorStop(0, '#fbf1dc'); q.addColorStop(.5, '#c9ad8a'); q.addColorStop(1, '#6a5548'); g.fillStyle = q; g.strokeStyle = 'rgba(60,40,34,.7)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, r * .05); g.bezierCurveTo(r * .5, r * .1, r * .8, r * .4, r * .55, r * .82); g.bezierCurveTo(r * .3, r * .9, r * .08, r * .5, 0, r * .3); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(0, -r * .3); g.bezierCurveTo(r * .35, -r * .85, r * .95, -r * .8, r * 1.02, -r * .45); g.bezierCurveTo(r * .98, r * .05, r * .5, r * .3, 0, r * .15); g.fill(); g.stroke();
    [['#4b3a3c', .15], ['#ffe2a0', .08]].forEach(([c, k]) => { g.fillStyle = c; g.beginPath(); g.arc(r * .6, -r * .32, r * k, 0, TAU); g.fill(); }); g.restore();
    g.strokeStyle = '#e8d8bc'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, -r * .38); g.quadraticCurveTo(s * r * .1, -r * .75, s * r * .32, -r * .82); g.stroke();
  }
  g.fillStyle = '#f0e3cc'; g.beginPath(); g.ellipse(0, 0, r * .13, r * .42, 0, 0, TAU); g.fill(); g.restore();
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
const DRAW = { B: flower, F: filter, T: twin, N: moth, M: mirror, V: mirror, P: prism, S: source }, flies = Array.from({ length: 24 }, (_, i) => ({ a: hash(i) * 99, x: hash(i + 100), y: hash(i + 200), s: .3 + hash(i + 300) * .7 }));
const dot = (c, x, y, r, col, a) => { const q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, rgba(col, a)); q.addColorStop(1, rgba(col, 0)); c.fillStyle = q; c.fillRect(x - r, y - r, r * 2, r * 2); };

function draw() {
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, W, H); if (!fx) g.drawImage(bg, 0, 0, W, H);
  if (playing) for (let x = 0; x < lv.w; x++) for (let y = 0; y < lv.h; y++) { g.fillStyle = 'rgba(200,236,222,.2)'; g.beginPath(); g.arc(X(x), Y(y), 1.3, 0, TAU); g.fill(); }
  items.forEach(i => { const q = Math.min(1, Math.max(0, (T - i.born) / .55)); i.grow = q === 1 ? 1 : Math.max(.01, 1 - (1 - q) ** 3 * Math.cos(q * 5)); });
  state.view = reveal(state.segs); items.forEach(i => { if (i.t === 'R') rock(i); }); vines();
  // 光：低清画布做光晕（也送进着色器照亮雾和叶子），原画布画光芯
  const gl = glow.getContext('2d'), ty = tiny.getContext('2d'), k = glow.width / W, surge = won ? Math.max(0, 1 - (T - won) / 1.6) : 0;
  gl.globalCompositeOperation = 'source-over'; gl.clearRect(0, 0, glow.width, glow.height); gl.globalCompositeOperation = 'lighter'; beams(gl, k, [[.2, .22, 0], [.09, .55, .1]]);
  items.forEach(b => { const a = b.t === 'B' ? Math.min(1, Math.max(0, b.open)) * .9 : b.t === 'S' ? .8 : 0; if (a > 0) dot(gl, X(b.x) * k, Y(b.y) * k, cell * k * ((b.t === 'B' ? .8 : .6) + surge * 1.6), HUE[b.c], Math.min(1, a * ((b.c === 7 ? .3 : .5) + surge * .4))); });
  ty.globalCompositeOperation = 'copy'; ty.drawImage(glow, 0, 0, tiny.width, tiny.height); if (fx && !fx.draw(calm ? 5 : T, tint, { x: ripple.x, y: ripple.y, age: Math.min(9, T - ripple.t), p: calm ? 0 : ripple.p })) fx = null;
  g.globalCompositeOperation = 'lighter'; g.imageSmoothingQuality = 'high'; g.globalAlpha = .75; if (!fx) g.drawImage(tiny, 0, 0, W, H); g.drawImage(glow, 0, 0, W, H); g.globalAlpha = 1; beams(g, 1, [[.075, .3, .1], [.026, .95, .72]]);
  // 光里的浮尘顺着光走
  state.view.forEach((s, j) => { const dx = s.x2 - s.x1, dy = s.y2 - s.y1, len = Math.hypot(dx, dy) || 1, n = Math.floor(Math.min(14, len) * 5); for (let i = 0; i < n; i++) { const u = (hash(i + j * 17) + T * (calm ? 0 : .16) / Math.max(1, len) * (.5 + hash(i))) % 1, off = Math.sin(T * .8 + i * 2.1) * .07, a = (.35 + .65 * Math.sin(T * 2.3 + i * 1.9) ** 2) * .85 * (s.fade ? 1 - u : 1); g.fillStyle = rgba(mixc(HUE[s.c], WHITE, .55), a); g.beginPath(); g.arc(X(s.x1 + dx * u - dy / len * off), Y(s.y1 + dy * u + dx / len * off), .7 + hash(i + 7) * 1.1, 0, TAU); g.fill(); } });
  flies.forEach(f => { const x = (f.x + Math.sin(T * .11 * f.s + f.a) * .09) * W, y = (f.y + Math.cos(T * .13 * f.s + f.a * 2) * .07) * H, a = Math.max(0, Math.sin(T * f.s * 1.3 + f.a)) * .75; dot(g, x, y, 9, [206, 240, 130], a * .5); g.fillStyle = `rgba(244,255,200,${a})`; g.beginPath(); g.arc(x, y, 1.3, 0, TAU); g.fill(); });
  g.globalCompositeOperation = 'source-over'; for (const t of 'BFTNMVPS') items.forEach(i => { if (i.t === t) DRAW[t](i); });
  if (save.marks && playing) state.view.forEach(s => { const L = Math.hypot(s.x2 - s.x1, s.y2 - s.y1), u = .5 / L; if (s.c !== 7 && L > .9) pips(s.c, X(s.x1 + (s.x2 - s.x1) * u), Y(s.y1 + (s.y2 - s.y1) * u), cell * .06); });
  g.globalCompositeOperation = 'lighter'; state.view.forEach(s => { const h = items[s.end]; if (h && !'BNF'.includes(h.t)) dot(g, X(s.x2), Y(s.y2), cell * .22, mixc(HUE[s.c], WHITE, .6), .85); });
  sparks.forEach(p => { g.strokeStyle = rgba(mixc(p.col, WHITE, .35), p.life); g.lineWidth = p.s * (.4 + p.life * .6) * 1.6; g.lineCap = 'round'; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * .035, p.y - p.vy * .035); g.stroke(); });
  dial();
  // 第一关的无字引导：镜子外圈一圈圈荡开
  if (playing && !endless && idx === 0 && !moves && T > items[0].born + 1.6) { const m = mirrors[0], u = (T * .6) % 1; g.strokeStyle = `rgba(255,241,196,${(1 - u) * .8})`; g.lineWidth = 2; g.beginPath(); g.arc(X(m.x), Y(m.y), cell * (.42 + u * .4), 0, TAU); g.stroke(); }
}

/* ---------- 每帧 ---------- */
function step(dt) {
  T += dt; tint = mixc(tint, TINT[$('map').hidden ? chapter : page], 1 - Math.exp(-2.2 * dt)); let still = !drag;
  mirrors.forEach(m => { m.show += (m.target - m.show) * (1 - Math.exp(-(drag && drag.m.kin.includes(m) ? 34 : 22) * dt)); if (Math.abs(m.target - m.show) < .15) m.show = m.target; else still = false; m.pop = Math.max(0, m.pop - dt * 2.6); });
  if (!playing) { const u = calm ? 0 : Math.max(0, Math.sin(T * .42 - 1.2)) ** 2; mirrors.forEach((m, i) => { m.target = m.show = m.good + u * (i ? -38 : 34); }); still = u < .001; }
  state = trace(lv, mirrors.map(m => m.show)); state.segs = state.segs.map(clipOut); const ready = T > items[0].born + 1.1;
  items.forEach(b => {
    if (b.t !== 'B' && b.t !== 'N') return; const got = ready ? state.lit[b.i] : 0, sleeper = b.t === 'N', on = sleeper ? got > 0 : got === b.c;
    if (on && !b.on && still) { b.on = true; if (sleeper) { note(-11, .07, .5, 'triangle'); note(-10, .06, .5, 'triangle', .05); } else if (playing) { const k = items.filter(q => q.t === 'B' && q.on).length; burst(X(b.x), Y(b.y), HUE[b.c], calm ? 0 : 30); ring(X(b.x), Y(b.y), .45); note(PENTA[Math.min(9, 2 + k)], .13, 2.4); note(PENTA[Math.min(9, 4 + k)], .07, 2.8, 'sine', .09); buzz(); } }
    if (!on) b.on = false; const goal = b.on ? 1 : on ? .55 : !sleeper && got & b.c ? .16 : 0; b.v += ((goal - b.open) * 60 - b.v * 9.5) * dt; b.open += b.v * dt;
  });
  if (playing && !won && still && state.solved && ready) win();
  sparks = sparks.filter(p => { p.life -= dt * p.k; p.vx *= 1 - dt * 1.4; p.vy = p.vy * (1 - dt * 1.4) - cell * .1 * dt; p.x += p.vx * dt; p.y += p.vy * dt; return p.life > 0; });
}
function win() {
  won = T; const t = TEXT[lang], gold = !hinted && moves <= lv.taps, buds = items.filter(b => b.t === 'B'), mark = won, later = (ms, f) => setTimeout(() => { if (won === mark) f(); }, ms), mid = f => buds.reduce((n, b) => n + f(b), 0) / buds.length;
  [0, 4, 7, 12, 16].forEach((s, i) => note(s, .1, 3.2, 'sine', .3 + i * .11)); if (gold) [19, 24, 28].forEach((s, i) => note(s, .05, 2.6, 'sine', .95 + i * .1));
  if (endless) save.endless = Math.max(save.endless, idx + 1); else save.clear[idx] = Math.max(save.clear[idx] || 0, gold ? 2 : 1); store();
  document.body.classList.add('won'); $('win').textContent = t.win; $('win').className = 'go' + (gold ? ' gold' : ''); say(!endless && nextUp() < 0 ? t.all : gold ? t.gold : '');
  later(260, () => ring(mid(b => X(b.x)), mid(b => Y(b.y)), 1.5)); if (!calm) [260, 620, 1050].forEach(ms => later(ms, () => buds.forEach(b => burst(X(b.x), Y(b.y), HUE[b.c], 20))));
  later(1350, () => { $('next').textContent = nextLabel(); $('next').hidden = false; });
}
let last = 0, slow = 0, seen = 0;
function frame(t) {
  const raw = (t - last) / 1000 || .016; last = t;
  if (raw < .5) { seen++; if (raw > .026) slow++; if (seen >= 90 && !fixed) { if (slow > 60 && quality > 0) { quality--; resize(); } seen = slow = 0; } }   // 跑不动就自动降画质
  step(Math.min(.04, raw)); draw(); requestAnimationFrame(frame);
}
const query = new URLSearchParams(location.search), fixed = query.has('fixed');   // 测试和截图用：?fx=0 关着色器，?fixed 锁定画质
if (query.get('fx') === '0') quality = 0; else fx = makeFx($('fx'), bg, tiny); if (!fx) $('fx').style.display = 'none';
load(0); resize(); addEventListener('resize', resize);
window.__LG = { get: () => ({ idx, endless, won: !!won, cleared: cleared(), clear: save.clear, moves, quality, fx: !!fx, lit: state.lit, taps: lv.taps, solution: lv.solution, mirrors: mirrors.map((m, i) => ({ x: X(m.x), y: Y(m.y), cur: m.target, good: m.good, g: m.g || 'm' + i })), cell }), load: (i, inf) => { begin(); load(i, inf); $('card').hidden = true; } };
requestAnimationFrame(frame);
}
