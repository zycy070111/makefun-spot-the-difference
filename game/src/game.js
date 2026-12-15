// Double Take — Twin-Picture Atelier.
//
// A complete spot-the-difference game: three hand-drawn scenes (Lantern
// Quay, Plum Market, Observatory Garden), seven planted differences each,
// shown as an original and its twin side by side. Click either picture —
// or steer the brass cursor ring with the arrow keys and press Enter — to
// mark a difference; found ones are ringed on BOTH panels, the remaining
// counter ticks down, wrong guesses cost points, and three hints per scene
// pulse around a difference you have not found yet. Clear a scene for a
// star grade against par, then move on; clear all three for the atelier
// verdict. Everything is drawn in code (src/scenes.js), every sound is
// synthesised (src/audio.js), and the page makes no network requests.
//
// Screenshot staging: ?shot=1&level=0&found=3&mistakes=1&hint=1 freezes a
// deterministic mid-game frame (fixed clock, fixed score) so screenshots
// are real renders of this same code. ?shot=win stages the clear card.

import { LEVELS, PANEL_W, PANEL_H, drawScene } from './scenes.js';
import { sfx, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const W = 1280, H = 800;
const PANELS = [
  { x: 28, y: 128, label: 'THE ORIGINAL' },
  { x: 652, y: 128, label: 'ITS TWIN' },
];
const params = new URLSearchParams(location.search);
const shotMode = params.has('shot');

const state = {
  level: 0,
  found: new Set(),
  mistakes: 0,
  hintsLeft: 3,
  hintIndex: -1,
  hintUntil: 0,
  score: 0,
  elapsed: 0,
  startedAt: performance.now(),
  won: false,
  cleared: [false, false, false],
  message: 'Seven differences hide in the twin. Click either picture to mark one.',
  messageUntil: 0,
  cursor: { panel: 0, x: 300, y: 250, shown: false },
  wrongMarks: [],   // {panel, x, y, until}
  bursts: [],       // {panel, x, y, born} sparkle rings on a find
  lastFindLabel: '',
  streak: 0,        // consecutive finds inside the streak window
  lastFindAt: -Infinity,
};

function remaining() { return LEVELS[state.level].diffs.length - state.found.size; }
function nowSec() { return shotMode ? state.elapsed : state.elapsed + (performance.now() - state.startedAt) / 1000; }
function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
function announce(msg) { statusEl.textContent = msg; }
function say(msg, holdMs = 4200) {
  state.message = msg;
  state.messageUntil = performance.now() + holdMs;
  announce(msg);
}

function startLevel(index, keepScore = true) {
  state.level = index;
  state.found = new Set();
  state.mistakes = 0;
  state.hintsLeft = 3;
  state.hintIndex = -1;
  state.elapsed = 0;
  state.startedAt = performance.now();
  state.won = false;
  state.wrongMarks = [];
  state.bursts = [];
  state.lastFindLabel = '';
  state.streak = 0;
  state.lastFindAt = -Infinity;
  if (!keepScore) state.score = 0;
  const lv = LEVELS[index];
  say(`${lv.name} — ${lv.sub}. Find all ${lv.diffs.length} differences. Par ${fmtTime(lv.par)}.`);
}

function starsFor() {
  const lv = LEVELS[state.level];
  const t = nowSec();
  let stars = 3;
  if (t > lv.par) stars -= 1;
  if (t > lv.par * 1.8) stars -= 1;
  if (state.mistakes >= 4) stars -= 1;
  return Math.max(1, stars);
}

function guess(panel, x, y) {
  if (state.won) return;
  const diffs = LEVELS[state.level].diffs;
  let best = -1, bestDist = Infinity;
  diffs.forEach((d, i) => {
    if (state.found.has(i)) return;
    const dist = Math.hypot(x - d.x, y - d.y);
    if (dist < d.r && dist < bestDist) { best = i; bestDist = dist; }
  });
  if (best >= 0) {
    state.found.add(best);
    state.lastFindLabel = diffs[best].label;
    // Streak: finds chained within 12 seconds stack a growing bonus
    // (+250, +500, +750 …); a miss or a long pause breaks the chain.
    state.streak = nowSec() - state.lastFindAt <= 12 ? state.streak + 1 : 1;
    state.lastFindAt = nowSec();
    const streakBonus = (state.streak - 1) * 250;
    const gained = 1000 + streakBonus;
    state.score += gained;
    state.bursts.push({ x: diffs[best].x, y: diffs[best].y, born: performance.now() });
    sfx.found(state.found.size - 1);
    if (remaining() === 0) {
      state.won = true;
      state.cleared[state.level] = true;
      const timeBonus = Math.max(0, Math.round((LEVELS[state.level].par * 2 - nowSec()) * 10));
      state.score += timeBonus;
      sfx.clear();
      say(`${LEVELS[state.level].name} complete — every difference found.`);
    } else {
      say(`Found: ${diffs[best].label}. +${gained}${streakBonus ? ` (streak ×${state.streak})` : ''} · ${remaining()} remaining.`);
    }
  } else {
    state.mistakes += 1;
    state.streak = 0;
    state.lastFindAt = -Infinity;
    state.score = Math.max(0, state.score - 150);
    state.wrongMarks.push({ panel, x, y, until: performance.now() + 900 });
    sfx.wrong();
    say(`No difference there — −150. ${remaining()} still hiding.`, 2600);
  }
}

function useHint() {
  if (state.won || state.hintsLeft <= 0) {
    if (state.hintsLeft <= 0) say('No hints left in this scene — trust your eyes.', 2600);
    return;
  }
  const unfound = LEVELS[state.level].diffs.map((d, i) => i).filter((i) => !state.found.has(i));
  if (!unfound.length) return;
  state.hintsLeft -= 1;
  state.score = Math.max(0, state.score - 250);
  state.hintIndex = unfound[Math.floor(Math.random() * unfound.length)];
  state.hintUntil = performance.now() + 1600;
  sfx.hint();
  say(`A hint glows on both pictures. −250 · ${state.hintsLeft} hint${state.hintsLeft === 1 ? '' : 's'} left.`, 3000);
}

// --- layout: buttons ---------------------------------------------------------

const BUTTONS = [
  { id: 'hint', label: () => `Hint (${state.hintsLeft})`, x: 828, y: 688, w: 128, h: 46 },
  { id: 'restart', label: () => 'Restart', x: 968, y: 688, w: 118, h: 46 },
  { id: 'sound', label: () => (isMuted() ? 'Sound off' : 'Sound on'), x: 1098, y: 688, w: 154, h: 46 },
];
const TABS = LEVELS.map((lv, i) => ({ id: `level-${i}`, x: 28 + i * 212, y: 76, w: 200, h: 38, level: i }));

function pressButton(id) {
  sfx.click();
  if (id === 'hint') useHint();
  else if (id === 'restart') startLevel(state.level);
  else if (id === 'sound') { setMuted(!isMuted()); say(isMuted() ? 'Sound off.' : 'Sound on.', 1600); }
  else if (id.startsWith('level-')) startLevel(Number(id.slice(6)));
  else if (id === 'next') {
    const next = LEVELS.findIndex((lv, i) => !state.cleared[i] && i !== state.level);
    startLevel(next >= 0 ? next : (state.level + 1) % LEVELS.length);
  }
}

// --- drawing -----------------------------------------------------------------

function rr(x, y, w, h, r, fill) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
}
function txt(str, x, y, size, fill, align = 'center', weight = 700, font = 'Georgia, serif') {
  ctx.fillStyle = fill;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function drawPanel(panel, variant, t) {
  const { x, y, label } = PANELS[panel];
  // Gilt frame.
  rr(x - 7, y - 7, PANEL_W + 14, PANEL_H + 14, 16, '#8c6a2e');
  rr(x - 3, y - 3, PANEL_W + 6, PANEL_H + 6, 13, '#e8c87a');
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, PANEL_W, PANEL_H, 10); ctx.clip();
  ctx.translate(x, y);
  drawScene(ctx, state.level, variant, t);
  // Found markers: a brass ring on both panels, numbered in find order.
  [...state.found].forEach((di, order) => {
    const d = LEVELS[state.level].diffs[di];
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r * 0.82, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,252,240,.95)'; ctx.lineWidth = 7; ctx.stroke();
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r * 0.82, 0, Math.PI * 2);
    ctx.strokeStyle = '#e83a6e'; ctx.lineWidth = 4; ctx.stroke();
    ctx.beginPath(); ctx.arc(d.x + d.r * 0.58, d.y - d.r * 0.58, 13, 0, Math.PI * 2);
    ctx.fillStyle = '#e83a6e'; ctx.fill();
    ctx.strokeStyle = '#fffcf0'; ctx.lineWidth = 2.5; ctx.stroke();
    txt(String(order + 1), d.x + d.r * 0.58, d.y - d.r * 0.58 + 1, 15, '#ffffff', 'center', 800, 'Verdana, sans-serif');
  });
  // Hint pulse.
  if (state.hintIndex >= 0 && performance.now() < state.hintUntil) {
    const d = LEVELS[state.level].diffs[state.hintIndex];
    const pulse = 0.75 + 0.25 * Math.sin(performance.now() / 110);
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r * pulse + 14, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,216,90,.95)'; ctx.lineWidth = 5;
    ctx.setLineDash([10, 8]); ctx.stroke(); ctx.setLineDash([]);
  }
  // Sparkle burst on the newest find.
  for (const b of state.bursts) {
    const age = (performance.now() - b.born) / 700;
    if (age > 1) continue;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + age;
      const dist = 18 + age * 52;
      ctx.beginPath();
      ctx.arc(b.x + Math.cos(a) * dist, b.y + Math.sin(a) * dist, 4.5 * (1 - age) + 1, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,216,90,${1 - age})`; ctx.fill();
    }
  }
  // Wrong-guess crosses.
  for (const m of state.wrongMarks) {
    if (m.panel !== panel || performance.now() > m.until) continue;
    ctx.strokeStyle = '#ff5a5a'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(m.x - 15, m.y - 15); ctx.lineTo(m.x + 15, m.y + 15);
    ctx.moveTo(m.x + 15, m.y - 15); ctx.lineTo(m.x - 15, m.y + 15);
    ctx.stroke();
  }
  // Keyboard cursor ring.
  if (state.cursor.shown && state.cursor.panel === panel && !state.won) {
    const { x: cx, y: cy } = state.cursor;
    ctx.beginPath(); ctx.arc(cx, cy, 30, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,252,240,.95)'; ctx.lineWidth = 6; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, 30, 0, Math.PI * 2);
    ctx.strokeStyle = '#2ea8a0'; ctx.lineWidth = 3.5;
    ctx.setLineDash([9, 7]); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#2ea8a0';
    ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // Panel label tab.
  rr(x + 16, y - 20, 168, 30, 9, variant === 0 ? '#3a5a78' : '#8c3a6e');
  txt(label, x + 100, y - 4, 15, '#fff6e0', 'center', 800, 'Verdana, sans-serif');
}

function draw(t) {
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#241a3e'); bg.addColorStop(0.6, '#2e2150'); bg.addColorStop(1, '#1d1533');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  // Wallpaper diamonds, faint.
  ctx.fillStyle = 'rgba(232,200,122,.06)';
  for (let gy = 18; gy < H; gy += 46) {
    for (let gx = (gy % 92 === 18 ? 24 : 47); gx < W; gx += 46) {
      ctx.save(); ctx.translate(gx, gy); ctx.rotate(Math.PI / 4); ctx.fillRect(-4, -4, 8, 8); ctx.restore();
    }
  }

  // Title block.
  txt('DOUBLE TAKE', 28, 34, 37, '#ffe9b8', 'left', 800);
  txt('the twin-picture atelier', 30, 62, 16, '#c9b8e8', 'left', 400, 'Georgia, serif');

  // Remaining counter — the heart of the HUD.
  const rem = remaining();
  rr(468, 14, 344, 56, 16, rem === 0 ? '#2e7a5a' : '#e83a6e');
  ctx.strokeStyle = 'rgba(255,246,224,.85)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.roundRect(468, 14, 344, 56, 16); ctx.stroke();
  txt(rem === 0 ? 'ALL FOUND ✓' : `${rem} REMAINING`, 640, 35, 31, '#ffffff', 'center', 800, 'Verdana, sans-serif');
  txt(`${state.found.size} of ${LEVELS[state.level].diffs.length} differences found`, 640, 58, 14, 'rgba(255,255,255,.92)', 'center', 600, 'Verdana, sans-serif');

  // Score / time / mistakes.
  const stats = [
    ['SCORE', state.score.toLocaleString('en-US')],
    ['TIME', fmtTime(nowSec())],
    ['MISSES', String(state.mistakes)],
  ];
  stats.forEach(([label, value], i) => {
    const x = 836 + i * 142;
    rr(x, 14, 132, 56, 14, 'rgba(255,246,224,.1)');
    txt(label, x + 66, 30, 13, '#c9b8e8', 'center', 800, 'Verdana, sans-serif');
    txt(value, x + 66, 52, 24, '#ffe9b8', 'center', 800, 'Verdana, sans-serif');
  });

  // Scene tabs.
  for (const tab of TABS) {
    const lv = LEVELS[tab.level];
    const active = tab.level === state.level;
    rr(tab.x, tab.y, tab.w, tab.h, 11, active ? '#e8c87a' : 'rgba(255,246,224,.12)');
    txt(`${tab.level + 1}. ${lv.name}${state.cleared[tab.level] ? ' ✓' : ''}`, tab.x + tab.w / 2, tab.y + tab.h / 2 + 1, 15,
      active ? '#3a2a1a' : '#e8dcf6', 'center', 700, 'Verdana, sans-serif');
  }
  txt(LEVELS[state.level].sub, 1252, 95, 16, '#c9b8e8', 'right', 400);

  drawPanel(0, 0, t);
  drawPanel(1, 1, t);

  // Footer: progress pips, message, buttons, controls.
  const lv = LEVELS[state.level];
  lv.diffs.forEach((d, i) => {
    const x = 48 + i * 44, y = 664;
    ctx.beginPath(); ctx.arc(x, y, 15, 0, Math.PI * 2);
    ctx.fillStyle = state.found.has(i) ? '#e83a6e' : 'rgba(255,246,224,.16)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,246,224,.6)'; ctx.lineWidth = 2; ctx.stroke();
    txt(state.found.has(i) ? '✓' : '?', x, y + 1, 16, '#ffffff', 'center', 800, 'Verdana, sans-serif');
  });
  txt(`${state.found.size}/${lv.diffs.length}`, 48 + lv.diffs.length * 44 + 8, 665, 18, '#ffe9b8', 'left', 800, 'Verdana, sans-serif');
  // Streak pill: chain finds within 12s to grow the bonus.
  if (state.streak >= 2 && !state.won) {
    rr(452, 646, 352, 37, 12, '#e86a2e');
    txt(`STREAK ×${state.streak} — next find +${1000 + state.streak * 250}`, 628, 665, 16, '#ffffff', 'center', 800, 'Verdana, sans-serif');
  }

  const msg = performance.now() < state.messageUntil || shotMode
    ? state.message
    : 'Click either picture where the twin differs — or steer with ← ↑ ↓ → and press Enter.';
  rr(28, 692, 776, 44, 12, 'rgba(255,246,224,.1)');
  txt(msg, 48, 715, 17, '#f6ecd8', 'left', 400);

  for (const b of BUTTONS) {
    rr(b.x, b.y, b.w, b.h, 12, b.id === 'hint' && state.hintsLeft > 0 ? '#e8a83c' : 'rgba(255,246,224,.16)');
    txt(b.label(), b.x + b.w / 2, b.y + b.h / 2 + 1, 17, b.id === 'hint' && state.hintsLeft > 0 ? '#3a2a1a' : '#f6ecd8', 'center', 800, 'Verdana, sans-serif');
  }
  txt('Arrows move the ring · Enter marks · Tab switches picture · H hint · R restart · 1–3 scenes · M sound',
    640, 768, 15, 'rgba(201,184,232,.85)', 'center', 400, 'Verdana, sans-serif');

  if (state.won) drawClearCard();
}

function drawStar(cx, cy, r, filled) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 ? r * 0.45 : r;
    const x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad;
    if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
  }
  ctx.closePath();
  if (filled) { ctx.fillStyle = '#e8a83c'; ctx.fill(); }
  ctx.strokeStyle = '#c98a2e'; ctx.lineWidth = 3; ctx.stroke();
}

function drawClearCard() {
  ctx.fillStyle = 'rgba(20,14,38,.58)';
  ctx.fillRect(0, 0, W, H);
  const lv = LEVELS[state.level];
  const allClear = state.cleared.every(Boolean);
  rr(390, 196, 500, 408, 24, '#fbf3df');
  ctx.strokeStyle = '#e8c87a'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.roundRect(390, 196, 500, 408, 24); ctx.stroke();
  txt(allClear ? 'THE ATELIER APPLAUDS' : 'SCENE COMPLETE', 640, 248, 20, '#8c6a2e', 'center', 800, 'Verdana, sans-serif');
  txt(lv.name, 640, 292, 42, '#3a2a4a', 'center', 800);
  const stars = starsFor();
  for (let i = 0; i < 3; i++) drawStar(640 + (i - 1) * 64, 344, 26, i < stars);
  txt(`All ${lv.diffs.length} differences found in ${fmtTime(nowSec())} (par ${fmtTime(lv.par)})`, 640, 392, 19, '#5e4a6e', 'center', 400);
  txt(`${state.mistakes} miss${state.mistakes === 1 ? '' : 'es'} · score ${state.score.toLocaleString('en-US')}`, 640, 424, 19, '#5e4a6e', 'center', 400);
  if (state.lastFindLabel) txt(`Last spot: ${state.lastFindLabel}.`, 640, 456, 17, '#8c7a9e', 'center', 400);
  const nextLabel = allClear ? 'Play again — Scene I' : 'Next scene →';
  rr(500, 492, 280, 58, 15, '#e83a6e');
  txt(nextLabel, 640, 522, 21, '#ffffff', 'center', 800, 'Verdana, sans-serif');
  txt('or press Enter', 640, 574, 15, '#8c7a9e', 'center', 400, 'Verdana, sans-serif');
  state.nextButton = { x: 500, y: 492, w: 280, h: 58 };
}

// --- input -------------------------------------------------------------------

function toGame(ev) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((ev.clientX - rect.left) / rect.width) * W,
    y: ((ev.clientY - rect.top) / rect.height) * H,
  };
}
const inside = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

canvas.addEventListener('pointerdown', (ev) => {
  const p = toGame(ev);
  if (state.won && state.nextButton && inside(p, state.nextButton)) { pressButton('next'); return; }
  for (const tab of TABS) if (inside(p, tab)) { pressButton(tab.id); return; }
  for (const b of BUTTONS) if (inside(p, b)) { pressButton(b.id); return; }
  for (let i = 0; i < PANELS.length; i++) {
    const panel = PANELS[i];
    if (p.x >= panel.x && p.x <= panel.x + PANEL_W && p.y >= panel.y && p.y <= panel.y + PANEL_H) {
      state.cursor = { panel: i, x: p.x - panel.x, y: p.y - panel.y, shown: state.cursor.shown };
      guess(i, p.x - panel.x, p.y - panel.y);
      return;
    }
  }
});

window.addEventListener('keydown', (ev) => {
  const key = ev.key;
  const step = ev.shiftKey ? 42 : 14;
  const c = state.cursor;
  if (key.startsWith('Arrow')) {
    ev.preventDefault();
    c.shown = true;
    if (key === 'ArrowLeft') c.x -= step;
    if (key === 'ArrowRight') c.x += step;
    if (key === 'ArrowUp') c.y -= step;
    if (key === 'ArrowDown') c.y += step;
    c.x = Math.max(8, Math.min(PANEL_W - 8, c.x));
    c.y = Math.max(8, Math.min(PANEL_H - 8, c.y));
  } else if (key === 'Tab') {
    ev.preventDefault();
    c.shown = true;
    c.panel = 1 - c.panel;
  } else if (key === 'Enter' || key === ' ') {
    ev.preventDefault();
    if (state.won) pressButton('next');
    else { c.shown = true; guess(c.panel, c.x, c.y); }
  } else if (key === 'h' || key === 'H') useHint();
  else if (key === 'r' || key === 'R') startLevel(state.level);
  else if (key === 'm' || key === 'M') pressButton('sound');
  else if (['1', '2', '3'].includes(key)) startLevel(Number(key) - 1);
});

// --- boot / screenshot staging -------------------------------------------------

if (shotMode) {
  const level = Math.min(2, Math.max(0, Number(params.get('level') ?? 0) || 0));
  startLevel(level, false);
  const wantWin = params.get('shot') === 'win';
  const foundCount = wantWin ? LEVELS[level].diffs.length
    : Math.min(LEVELS[level].diffs.length - 1, Math.max(0, Number(params.get('found') ?? 3) || 0));
  for (let i = 0; i < foundCount; i++) state.found.add(i);
  state.mistakes = Number(params.get('mistakes') ?? 1) || 0;
  state.elapsed = Number(params.get('time') ?? 47) || 47;
  state.score = foundCount * 1000 - state.mistakes * 150 - (params.has('hint') ? 250 : 0);
  state.hintsLeft = params.has('hint') ? 2 : 3;
  state.streak = wantWin ? 0 : foundCount;
  state.lastFindAt = state.elapsed;
  if (params.has('hint') && !wantWin) {
    state.hintIndex = foundCount; // first unfound difference glows
    state.hintUntil = performance.now() + 60_000;
  }
  if (wantWin) {
    state.won = true;
    state.cleared[level] = true;
    state.lastFindLabel = LEVELS[level].diffs.at(-1).label;
  } else {
    const d = LEVELS[level].diffs[foundCount];
    state.cursor = { panel: 1, x: d.x + 58, y: d.y + 44, shown: true };
    state.message = `Found: ${LEVELS[level].diffs[foundCount - 1]?.label ?? 'the first difference'}. ${remaining()} remaining — keep looking.`;
    state.messageUntil = performance.now() + 60_000;
  }
  draw(2.4); // one frozen, deterministic frame
} else {
  startLevel(0, false);
  const loop = (ms) => {
    draw(ms / 1000);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
