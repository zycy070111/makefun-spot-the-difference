// The three twin pictures of Double Take, drawn entirely in code.
//
// Every scene is a function of (variant, time): variant 0 is the original,
// variant 1 is its twin. The two calls walk exactly the same drawing code;
// the only branches on `variant` are the seven planted differences listed
// in LEVELS, each with the centre and click radius the game tests against.
// Everything decorative (stars, cobbles, petals, ripples) comes from a
// seeded generator, so both panels — and every screenshot — agree pixel
// for pixel apart from the differences themselves.
//
// Panel space is 600 x 500. Colours are flat with soft gradients: a
// storybook plate, not a photograph, so a changed colour or a missing cat
// reads clearly at a glance yet still hides in a busy scene.

export const PANEL_W = 600;
export const PANEL_H = 500;

export const LEVELS = [
  {
    id: 'lantern-quay',
    name: 'Lantern Quay',
    sub: 'Scene I · dusk harbour',
    par: 90,
    diffs: [
      { x: 506, y: 64, r: 44, label: 'the moon has waned' },
      { x: 540, y: 214, r: 40, label: 'the lighthouse changed its stripes' },
      { x: 150, y: 238, r: 34, label: 'a cottage window went dark' },
      { x: 238, y: 326, r: 46, label: 'the sail was re-dyed' },
      { x: 92, y: 386, r: 42, label: 'the quay sign was repainted' },
      { x: 338, y: 452, r: 42, label: 'oranges became plums' },
      { x: 468, y: 450, r: 40, label: 'the quay cat slipped away' },
    ],
  },
  {
    id: 'plum-market',
    name: 'Plum Market',
    sub: 'Scene II · night market',
    par: 110,
    diffs: [
      { x: 300, y: 88, r: 52, label: 'the lane sign changed its fruit' },
      { x: 118, y: 156, r: 40, label: 'one lantern burns teal' },
      { x: 82, y: 222, r: 36, label: 'a round window turned square' },
      { x: 168, y: 282, r: 48, label: 'the awning was re-striped' },
      { x: 508, y: 146, r: 40, label: 'the roof cat is gone' },
      { x: 252, y: 428, r: 46, label: 'the fruit pile changed' },
      { x: 472, y: 424, r: 40, label: 'a pickle jar vanished' },
    ],
  },
  {
    id: 'observatory-garden',
    name: 'Observatory Garden',
    sub: 'Scene III · dawn garden',
    par: 130,
    diffs: [
      { x: 196, y: 88, r: 46, label: 'an extra bird joined the dawn' },
      { x: 108, y: 244, r: 48, label: 'the apple tree was picked bare' },
      { x: 428, y: 176, r: 38, label: 'the dome window went dark' },
      { x: 486, y: 262, r: 46, label: 'the telescope swung round' },
      { x: 172, y: 428, r: 42, label: 'the pond duck paddled off' },
      { x: 324, y: 458, r: 44, label: 'the tulips changed colour' },
      { x: 516, y: 442, r: 46, label: 'the gate sign was re-lettered' },
    ],
  },
];

// --- small drawing kit -------------------------------------------------------

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const C = (ctx, x, y, r, fill) => {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
};
const E = (ctx, x, y, rx, ry, fill, rot = 0) => {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
};
const R = (ctx, x, y, w, h, fill) => { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); };
function RR(ctx, x, y, w, h, r, fill) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
}
function poly(ctx, pts, fill) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
}
function line(ctx, x1, y1, x2, y2, stroke, w = 2) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
  ctx.strokeStyle = stroke; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.stroke();
}
function grad(ctx, y0, y1, stops) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  for (const [at, col] of stops) g.addColorStop(at, col);
  return g;
}
function text(ctx, str, x, y, size, fill, align = 'center', weight = 700, font = 'Georgia, serif') {
  ctx.fillStyle = fill;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function stars(ctx, seed, count, ymax, t, col = 'rgba(255,244,214,') {
  const rand = rng(seed);
  for (let i = 0; i < count; i++) {
    const x = rand() * PANEL_W, y = rand() * ymax, r = 0.8 + rand() * 1.7;
    const tw = 0.45 + 0.55 * Math.abs(Math.sin(t * 0.7 + i * 1.7));
    C(ctx, x, y, r, `${col}${(0.85 * tw).toFixed(3)})`);
  }
}
function cloud(ctx, x, y, s, fill) {
  E(ctx, x, y, 44 * s, 15 * s, fill);
  E(ctx, x - 30 * s, y + 5 * s, 30 * s, 11 * s, fill);
  E(ctx, x + 32 * s, y + 5 * s, 32 * s, 12 * s, fill);
  E(ctx, x + 2 * s, y - 10 * s, 28 * s, 13 * s, fill);
}
function cat(ctx, x, y, s, body, dark) {
  // Sitting cat, tail curled round its feet — the atelier's resident.
  ctx.strokeStyle = dark; ctx.lineWidth = 5 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(x + 16 * s, y + 14 * s, 15 * s, -0.4, 2.4); ctx.stroke();
  E(ctx, x, y + 8 * s, 15 * s, 18 * s, body);                 // haunches
  E(ctx, x, y - 14 * s, 12 * s, 11 * s, body);                // head
  poly(ctx, [[x - 11 * s, y - 20 * s], [x - 12 * s, y - 32 * s], [x - 3 * s, y - 24 * s]], body);
  poly(ctx, [[x + 11 * s, y - 20 * s], [x + 12 * s, y - 32 * s], [x + 3 * s, y - 24 * s]], body);
  C(ctx, x - 4.5 * s, y - 15 * s, 1.7 * s, '#2b2135');
  C(ctx, x + 4.5 * s, y - 15 * s, 1.7 * s, '#2b2135');
  E(ctx, x, y - 9 * s, 2.2 * s, 1.5 * s, '#e58aa5');
  line(ctx, x - 13 * s, y - 10 * s, x - 5 * s, y - 10.5 * s, 'rgba(43,33,53,.55)', 1.1 * s);
  line(ctx, x + 13 * s, y - 10 * s, x + 5 * s, y - 10.5 * s, 'rgba(43,33,53,.55)', 1.1 * s);
  E(ctx, x - 7 * s, y + 24 * s, 6 * s, 3.4 * s, body);
  E(ctx, x + 7 * s, y + 24 * s, 6 * s, 3.4 * s, body);
}
function lampPost(ctx, x, y, s, glow) {
  line(ctx, x, y, x, y - 74 * s, '#2e2a3d', 5 * s);
  E(ctx, x, y + 2 * s, 12 * s, 4 * s, '#2e2a3d');
  const g = ctx.createRadialGradient(x, y - 84 * s, 2, x, y - 84 * s, 44 * s);
  g.addColorStop(0, glow); g.addColorStop(1, 'rgba(255,190,90,0)');
  C(ctx, x, y - 84 * s, 44 * s, g);
  RR(ctx, x - 10 * s, y - 96 * s, 20 * s, 24 * s, 5 * s, '#ffd98a');
  ctx.strokeStyle = '#2e2a3d'; ctx.lineWidth = 2.4 * s;
  ctx.strokeRect(x - 10 * s, y - 96 * s, 20 * s, 24 * s);
  poly(ctx, [[x - 14 * s, y - 96 * s], [x + 14 * s, y - 96 * s], [x, y - 108 * s]], '#2e2a3d');
}
function bird(ctx, x, y, s, col) {
  ctx.strokeStyle = col; ctx.lineWidth = 2.6 * s; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(x - 9 * s, y, 9 * s, Math.PI * 1.15, Math.PI * 1.95);
  ctx.arc(x + 9 * s, y, 9 * s, Math.PI * 1.05, Math.PI * 1.85);
  ctx.stroke();
}

// --- Scene I: Lantern Quay ---------------------------------------------------

function drawQuay(ctx, v, t) {
  R(ctx, 0, 0, 600, 500, grad(ctx, 0, 500, [[0, '#2c2a5e'], [0.42, '#7a4a7e'], [0.62, '#e08a63'], [0.72, '#f2b879'], [1, '#3d5a78']]));
  stars(ctx, 11, 70, 190, t);
  // Moon — difference 1: full in the original, a crescent in the twin.
  const halo = ctx.createRadialGradient(506, 64, 8, 506, 64, 78);
  halo.addColorStop(0, 'rgba(255,238,190,.55)'); halo.addColorStop(1, 'rgba(255,238,190,0)');
  C(ctx, 506, 64, 78, halo);
  C(ctx, 506, 64, 29, '#ffeec2');
  C(ctx, 496, 56, 6, 'rgba(232,205,150,.8)'); C(ctx, 516, 76, 4.5, 'rgba(232,205,150,.8)');
  if (v === 1) C(ctx, 522, 52, 25, '#37306a');
  cloud(ctx, 120, 70, 1, 'rgba(84,62,110,.75)');
  cloud(ctx, 330, 48, 0.8, 'rgba(96,68,116,.7)');
  cloud(ctx, 215, 118, 0.65, 'rgba(150,90,110,.55)');
  bird(ctx, 150, 130, 0.9, 'rgba(40,30,60,.8)');
  bird(ctx, 196, 112, 0.7, 'rgba(40,30,60,.8)');
  bird(ctx, 392, 96, 0.8, 'rgba(40,30,60,.75)');

  // Far headland and harbour town.
  poly(ctx, [[0, 300], [90, 238], [210, 262], [320, 300]], '#4a3a63');
  const houses = [
    [18, 252, 56, 62, '#e8b4a0', '#8c4a5e'], [82, 238, 62, 76, '#f2d3a7', '#a85a4a'],
    [152, 258, 54, 56, '#c9d6c5', '#5e6e8c'], [214, 244, 60, 70, '#eec9c9', '#7e4a63'],
    [282, 256, 52, 58, '#f6e3b8', '#96603e'], [342, 248, 58, 66, '#d8c8e8', '#5a4a7e'],
  ];
  const rand = rng(23);
  for (const [hx, hy, hw, hh, wall, roof] of houses) {
    R(ctx, hx, hy, hw, hh, wall);
    poly(ctx, [[hx - 5, hy], [hx + hw + 5, hy], [hx + hw / 2, hy - 26]], roof);
    for (let wy = hy + 12; wy < hy + hh - 8; wy += 20) {
      for (let wx = hx + 9; wx < hx + hw - 10; wx += 18) {
        const lit = rand() > 0.38;
        // Difference 3: the marked cottage window (150, 238) goes dark.
        const isMarked = Math.abs(wx + 5 - 150) < 10 && Math.abs(wy + 7 - 238) < 11;
        RR(ctx, wx, wy, 10, 14, 2, isMarked && v === 1 ? '#3a3350' : lit ? '#ffd98a' : '#4a4468');
      }
    }
  }
  // The marked window, drawn crisply over the grid so it reads at a glance.
  RR(ctx, 141, 228, 18, 22, 3, v === 1 ? '#322c4a' : '#ffe3a1');
  ctx.strokeStyle = '#5e4a3a'; ctx.lineWidth = 2.5; ctx.strokeRect(141, 228, 18, 22);
  line(ctx, 150, 228, 150, 250, '#5e4a3a', 2);

  // Lighthouse on its rock — difference 2: red stripes become teal.
  poly(ctx, [[478, 336], [600, 336], [600, 300], [540, 282], [500, 306]], '#463a5c');
  const stripe = v === 1 ? '#1f8a8c' : '#d84a4a';
  poly(ctx, [[522, 330], [558, 330], [550, 158], [530, 158]], '#f6ead8');
  ctx.save();
  ctx.beginPath(); ctx.moveTo(522, 330); ctx.lineTo(558, 330); ctx.lineTo(550, 158); ctx.lineTo(530, 158); ctx.closePath(); ctx.clip();
  R(ctx, 518, 196, 46, 34, stripe);
  R(ctx, 518, 262, 46, 34, stripe);
  ctx.restore();
  R(ctx, 524, 146, 32, 14, '#2e2a3d');
  RR(ctx, 531, 122, 18, 26, 3, '#ffe9a8');
  poly(ctx, [[526, 122], [554, 122], [540, 104]], '#2e2a3d');
  const beam = ctx.createLinearGradient(540, 135, 380, 200);
  beam.addColorStop(0, 'rgba(255,233,168,.34)'); beam.addColorStop(1, 'rgba(255,233,168,0)');
  poly(ctx, [[532, 128], [360, 176], [372, 226], [532, 146]], beam);
  RR(ctx, 533, 300, 14, 30, 6, '#4a3a4a');

  // Water with sunset path and ripples.
  R(ctx, 0, 314, 600, 96, grad(ctx, 314, 410, [[0, '#e8956d'], [0.25, '#7a6a8e'], [1, '#33506e']]));
  const rip = rng(37);
  for (let i = 0; i < 90; i++) {
    const x = rip() * 600, y = 322 + rip() * 82, w = 8 + rip() * 30;
    const shimmer = 0.25 + 0.5 * Math.abs(Math.sin(t * 1.3 + i));
    line(ctx, x, y, x + w, y, `rgba(255,214,160,${(0.4 * shimmer).toFixed(3)})`, 2);
  }
  for (let i = 0; i < 26; i++) {
    const y = 326 + i * 3.2, w = 26 + i * 2.4;
    line(ctx, 506 - w / 2 + Math.sin(t * 2 + i) * 4, y, 506 + w / 2, y, 'rgba(255,238,190,.35)', 2.4);
  }

  // Boats. The big sail — difference 4 — is cream, then coral.
  const boat = (x, y, s, hull, sail) => {
    line(ctx, x, y - 88 * s, x, y, '#3a2e3a', 4 * s);
    poly(ctx, [[x + 4 * s, y - 84 * s], [x + 4 * s, y - 8 * s], [x + 52 * s, y - 10 * s]], sail);
    poly(ctx, [[x - 4 * s, y - 76 * s], [x - 4 * s, y - 8 * s], [x - 38 * s, y - 10 * s]], '#f2e4c8');
    poly(ctx, [[x - 52 * s, y], [x + 58 * s, y], [x + 40 * s, y + 20 * s], [x - 34 * s, y + 20 * s]], hull);
    R(ctx, x - 52 * s, y - 4 * s, 110 * s, 6 * s, '#3a2e3a');
    poly(ctx, [[x, y - 88 * s], [x + 20 * s, y - 82 * s], [x, y - 75 * s]], '#e8b13c');
  };
  boat(96, 366, 0.62, '#7e4a3a', '#e8dcc0');
  boat(238, 378, 1, '#5e3a5e', v === 1 ? '#e86a5a' : '#f6ead2');
  boat(420, 362, 0.55, '#3a5a6e', '#dfe8dd');
  E(ctx, 238, 406, 66, 6, 'rgba(30,30,60,.25)');

  // Quay foreground: cobbles, bunting, lamps, crates.
  R(ctx, 0, 408, 600, 92, grad(ctx, 408, 500, [[0, '#6e5468'], [1, '#46354e']]));
  const cob = rng(41);
  for (let i = 0; i < 110; i++) {
    E(ctx, cob() * 600, 416 + cob() * 78, 9 + cob() * 13, 3.5 + cob() * 3, `rgba(255,220,190,${0.05 + cob() * 0.09})`);
  }
  ctx.strokeStyle = 'rgba(46,36,58,.9)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(6, 404); ctx.quadraticCurveTo(300, 452, 594, 400); ctx.stroke();
  const flagCols = ['#e86a5a', '#f2b84b', '#4aa88c', '#7a8ad8', '#e58ab5'];
  for (let i = 0; i < 15; i++) {
    const u = (i + 0.5) / 15;
    const x = 6 + u * 588, y = 404 + Math.sin(u * Math.PI) * 26 - u * 4;
    const sway = Math.sin(t * 2 + i * 1.3) * 2;
    poly(ctx, [[x - 10, y], [x + 10, y], [x + sway, y + 20]], flagCols[i % flagCols.length]);
  }
  lampPost(ctx, 36, 486, 0.92, 'rgba(255,190,90,.5)');
  lampPost(ctx, 566, 486, 0.92, 'rgba(255,190,90,.5)');

  // Quay sign — difference 5: QUAY 7 becomes QUAY 3.
  line(ctx, 92, 478, 92, 404, '#3a2e3a', 6);
  RR(ctx, 44, 366, 96, 40, 7, '#f6ead2');
  ctx.strokeStyle = '#7e4a3a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(44, 366, 96, 40, 7); ctx.stroke();
  text(ctx, v === 1 ? 'QUAY 3' : 'QUAY 7', 92, 387, 21, '#5e3a3a');
  C(ctx, 54, 376, 2.6, '#7e4a3a'); C(ctx, 130, 376, 2.6, '#7e4a3a');

  // Crates of fruit — difference 6: oranges become plums.
  const crate = (x, y, fruit, leaf) => {
    RR(ctx, x - 42, y - 6, 84, 44, 5, '#96603e');
    line(ctx, x - 42, y + 8, x + 42, y + 8, '#7a4a2e', 3);
    line(ctx, x - 42, y + 24, x + 42, y + 24, '#7a4a2e', 3);
    const fr = rng(x);
    for (let i = 0; i < 11; i++) {
      const fx = x - 32 + (i % 6) * 13 + fr() * 4, fy = y - 12 - Math.floor(i / 6) * 12 + fr() * 3;
      C(ctx, fx, fy, 8.5, fruit);
      E(ctx, fx + 3, fy - 8, 4.5, 2.4, leaf, -0.6);
    }
  };
  crate(196, 462, '#d84a6a', '#4a8c5a');
  crate(338, 462, v === 1 ? '#7a4a9e' : '#f08c2e', '#4a8c5a');
  // Barrels and rope.
  for (const bx of [428, 404]) {
    RR(ctx, bx - 17, 448, 34, 42, 9, '#7a5238');
    line(ctx, bx - 17, 460, bx + 17, 460, '#4a3a2e', 4);
    line(ctx, bx - 17, 478, bx + 17, 478, '#4a3a2e', 4);
  }
  ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(150, 484, 15, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(150, 484, 8, 0, Math.PI * 2); ctx.stroke();

  // The quay cat — difference 7: present, then gone (only paw prints stay).
  if (v === 0) cat(ctx, 468, 448, 1.05, '#3a3350', '#2b2440');
  else {
    E(ctx, 456, 482, 6, 4, 'rgba(255,220,190,.35)', 0.4);
    E(ctx, 474, 488, 6, 4, 'rgba(255,220,190,.3)', 0.4);
    E(ctx, 492, 482, 6, 4, 'rgba(255,220,190,.25)', 0.4);
  }
}

// --- Scene II: Plum Market ---------------------------------------------------

function lantern(ctx, x, y, s, body, t, swaySeed) {
  const sway = Math.sin(t * 1.6 + swaySeed) * 3;
  line(ctx, x, y - 26 * s, x + sway, y - 12 * s, 'rgba(30,24,48,.85)', 2);
  const g = ctx.createRadialGradient(x + sway, y, 2, x + sway, y, 42 * s);
  g.addColorStop(0, 'rgba(255,196,110,.5)'); g.addColorStop(1, 'rgba(255,196,110,0)');
  C(ctx, x + sway, y, 42 * s, g);
  E(ctx, x + sway, y, 17 * s, 20 * s, body);
  ctx.strokeStyle = 'rgba(90,40,40,.45)'; ctx.lineWidth = 1.6;
  for (const k of [-0.62, -0.3, 0, 0.3, 0.62]) {
    ctx.beginPath(); ctx.ellipse(x + sway, y, Math.abs(17 * s * Math.cos(k * 1.4)) + 1, 20 * s, 0, 0, Math.PI * 2); ctx.stroke();
  }
  R(ctx, x + sway - 7 * s, y - 24 * s, 14 * s, 5 * s, '#8c6a2e');
  R(ctx, x + sway - 7 * s, y + 19 * s, 14 * s, 5 * s, '#8c6a2e');
  line(ctx, x + sway, y + 24 * s, x + sway, y + 38 * s, '#e8b13c', 3);
}

function drawMarket(ctx, v, t) {
  R(ctx, 0, 0, 600, 500, grad(ctx, 0, 500, [[0, '#1d1b42'], [0.5, '#3a2a5e'], [1, '#5e3a52']]));
  stars(ctx, 53, 90, 210, t);
  C(ctx, 64, 52, 22, '#f6ead2');
  C(ctx, 76, 44, 19, '#23204c');
  // Rooftops behind the stalls.
  const roofs = [[-10, 196, 150, '#2e2650'], [120, 168, 170, '#362a58'], [300, 190, 160, '#2a2450'], [448, 162, 170, '#382c5c']];
  for (const [x, y, w, col] of roofs) {
    R(ctx, x, y, w, 340, col);
    poly(ctx, [[x - 8, y], [x + w + 8, y], [x + w - 26, y - 34], [x + 26, y - 34]], '#241e44');
  }
  const win = rng(59);
  for (let i = 0; i < 34; i++) {
    const x = 14 + win() * 560, y = 196 + win() * 96;
    if (Math.abs(x - 82) < 30 && Math.abs(y - 222) < 30) continue;
    RR(ctx, x, y, 13, 17, 3, win() > 0.35 ? 'rgba(255,205,130,.92)' : 'rgba(90,80,130,.8)');
  }
  // Difference 3: a round window becomes square.
  if (v === 0) {
    C(ctx, 82, 222, 17, '#ffe0a0');
    ctx.strokeStyle = '#8c6a4a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(82, 222, 17, 0, Math.PI * 2); ctx.stroke();
    line(ctx, 65, 222, 99, 222, '#8c6a4a', 3); line(ctx, 82, 205, 82, 239, '#8c6a4a', 3);
  } else {
    RR(ctx, 65, 205, 34, 34, 3, '#ffe0a0');
    ctx.strokeStyle = '#8c6a4a'; ctx.lineWidth = 4; ctx.strokeRect(65, 205, 34, 34);
    line(ctx, 65, 222, 99, 222, '#8c6a4a', 3); line(ctx, 82, 205, 82, 239, '#8c6a4a', 3);
  }
  // Roof cat — difference 5.
  if (v === 0) cat(ctx, 508, 132, 0.85, '#8a74b8', '#6a5596');
  else bird(ctx, 508, 128, 1, 'rgba(246,234,210,.85)');

  // Strings of lanterns. Difference 2: one burns teal instead of red.
  for (const [y0, sag] of [[118, 40], [176, 34]]) {
    ctx.strokeStyle = 'rgba(20,16,40,.9)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-6, y0); ctx.quadraticCurveTo(300, y0 + sag * 2, 606, y0 - 8); ctx.stroke();
  }
  const lampCols = ['#e84a4a', '#f28c2e', '#e84a7a', '#f2b84b', '#e84a4a', '#f28c2e', '#e84a7a'];
  lampCols.forEach((col, i) => {
    const x = 52 + i * 82, y = 140 + Math.sin((i / 6) * Math.PI) * 26;
    const isMarked = i === 1;
    lantern(ctx, isMarked ? 118 : x, isMarked ? 156 : y, 0.95, isMarked && v === 1 ? '#1fb8a8' : col, t, i * 1.4);
  });
  ['#f2b84b', '#e84a7a', '#f28c2e', '#e84a4a', '#f2b84b', '#e84a7a'].forEach((col, i) => {
    const x = 88 + i * 86, y = 198 + Math.sin((i / 5) * Math.PI) * 20;
    lantern(ctx, x, y, 0.72, col, t, i * 2.1 + 1);
  });

  // Hanging lane sign — difference 1: PLUM LANE becomes PEAR LANE.
  line(ctx, 252, 34, 252, 62, '#191430', 4);
  line(ctx, 348, 34, 348, 62, '#191430', 4);
  RR(ctx, 214, 62, 172, 52, 10, '#5e3a2e');
  RR(ctx, 221, 69, 158, 38, 7, '#f6e3c2');
  C(ctx, 244, 88, 10, v === 1 ? '#9ec94a' : '#8c4a9e');
  E(ctx, 248, 76, 6, 3.4, '#4a8c5a', -0.5);
  text(ctx, v === 1 ? 'PEAR LANE' : 'PLUM LANE', 312, 89, 22, '#5e3a2e');

  // Stalls. Difference 4: the left awning swaps plum/cream for teal/cream.
  const stall = (x, w, stripeA, stripeB, counter) => {
    R(ctx, x, 330, w, 118, counter);
    R(ctx, x - 6, 322, w + 12, 14, '#4a2e3a');
    line(ctx, x + 8, 448, x + 8, 268, '#3a2430', 6);
    line(ctx, x + w - 8, 448, x + w - 8, 268, '#3a2430', 6);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x - 16, 292); ctx.lineTo(x + w + 16, 292); ctx.lineTo(x + w - 6, 246); ctx.lineTo(x + 6, 246);
    ctx.closePath(); ctx.clip();
    for (let i = 0; i < 10; i++) R(ctx, x - 16 + i * ((w + 32) / 10), 240, (w + 32) / 10, 58, i % 2 ? stripeA : stripeB);
    ctx.restore();
    for (let i = 0; i < 8; i++) C(ctx, x - 2 + i * ((w + 8) / 7), 294, 11, i % 2 ? stripeA : stripeB);
  };
  stall(56, 224, v === 1 ? '#1f8a8c' : '#8c3a6e', '#f6ead2', '#6e4258');
  stall(330, 224, '#b84a3a', '#f6e3b8', '#5e3a4a');

  // Goods: jars, baskets, hanging garlic, scales.
  const jar = (x, y, s, body, lid) => {
    E(ctx, x, y, 17 * s, 21 * s, body);
    RR(ctx, x - 11 * s, y - 27 * s, 22 * s, 10 * s, 3 * s, lid);
    E(ctx, x - 6 * s, y - 6 * s, 4 * s, 9 * s, 'rgba(255,255,255,.35)', 0.3);
  };
  jar(96, 396, 0.9, '#c96a4a', '#8c6a2e');
  jar(140, 402, 0.75, '#7a9e6e', '#5e3a2e');
  jar(392, 398, 0.85, '#d8a04a', '#8c4a2e');
  jar(436, 404, 0.7, '#9e5a7a', '#5e3a2e');
  // Difference 7: the tall pickle jar on the right counter vanishes.
  if (v === 0) jar(472, 424, 1.15, '#5a9e6e', '#e8b13c');
  else E(ctx, 472, 448, 20, 5, 'rgba(20,14,34,.35)');
  // Fruit piles — difference 6: oranges become green apples.
  const pile = (x, y, col, leafCol) => {
    const fr = rng(x * 3);
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 5 - row; i++) {
        const fx = x - 30 + row * 8 + i * 16 + fr() * 3, fy = y - row * 13;
        C(ctx, fx, fy, 9.5, col);
        E(ctx, fx + 3, fy - 9, 4.5, 2.4, leafCol, -0.6);
      }
    }
    poly(ctx, [[x - 44, y + 8], [x + 44, y + 8], [x + 34, y + 30], [x - 34, y + 30]], '#96603e');
    line(ctx, x - 40, y + 18, x + 40, y + 18, '#7a4a2e', 3);
  };
  pile(252, 428, v === 1 ? '#9ec94a' : '#f08c2e', '#3e7a4a');
  pile(512, 356, '#d84a6a', '#4a8c5a');
  pile(108, 348, '#f2c84b', '#4a8c5a');
  // Hanging garlic strings and paper fans on the right stall.
  for (const gx of [356, 382]) {
    line(ctx, gx, 296, gx, 352, 'rgba(246,234,210,.7)', 2);
    for (let i = 0; i < 4; i++) E(ctx, gx + (i % 2 ? 6 : -6), 308 + i * 13, 7, 9, '#f2ead8');
  }
  for (const [fx, col] of [[492, '#e58ab5'], [528, '#7ac8c0']]) {
    ctx.beginPath(); ctx.moveTo(fx, 340); ctx.arc(fx, 340, 26, Math.PI * 1.08, Math.PI * 1.92); ctx.closePath();
    ctx.fillStyle = col; ctx.fill();
    for (let i = 0; i <= 4; i++) {
      const a = Math.PI * (1.08 + i * 0.21);
      line(ctx, fx, 340, fx + Math.cos(a) * 26, 340 + Math.sin(a) * 26, 'rgba(90,50,60,.5)', 1.6);
    }
  }
  // Ground, rugs, stools, a sleeping dog by the left stall.
  R(ctx, 0, 448, 600, 52, '#3a2a44');
  const cob = rng(67);
  for (let i = 0; i < 80; i++) E(ctx, cob() * 600, 454 + cob() * 42, 10 + cob() * 14, 3.4, `rgba(255,210,170,${0.05 + cob() * 0.08})`);
  RR(ctx, 180, 462, 150, 26, 6, '#8c3a5e');
  RR(ctx, 190, 467, 130, 16, 4, '#a84a6e');
  RR(ctx, 408, 466, 120, 22, 6, '#3a6e7a');
  E(ctx, 84, 472, 26, 12, '#c9a06a');
  C(ctx, 108, 464, 11, '#c9a06a');
  E(ctx, 104, 456, 5, 9, '#a87e4e', 0.5);
  C(ctx, 112, 462, 1.8, '#2b2135');
  ctx.strokeStyle = '#a87e4e'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(56, 466, 12, 2.6, 5.4); ctx.stroke();
  text(ctx, 'z', 124, 446, 15, 'rgba(246,234,210,.8)', 'center', 700, 'Georgia, serif');
}

// --- Scene III: Observatory Garden -------------------------------------------

function tree(ctx, x, y, s, greens, apples) {
  poly(ctx, [[x - 9 * s, y], [x + 9 * s, y], [x + 4 * s, y - 74 * s], [x - 4 * s, y - 74 * s]], '#6e4a34');
  line(ctx, x, y - 60 * s, x - 34 * s, y - 96 * s, '#6e4a34', 7 * s);
  line(ctx, x, y - 66 * s, x + 36 * s, y - 102 * s, '#6e4a34', 7 * s);
  const blobs = [[0, -128, 52], [-42, -104, 38], [44, -106, 40], [-18, -148, 36], [24, -146, 34]];
  blobs.forEach(([dx, dy, r], i) => C(ctx, x + dx * s, y + dy * s, r * s, greens[i % greens.length]));
  if (apples) {
    const fr = rng(71);
    for (let i = 0; i < 16; i++) {
      const a = fr() * Math.PI * 2, d = 18 + fr() * 46;
      C(ctx, x + Math.cos(a) * d * s, y - 122 * s + Math.sin(a) * d * 0.72 * s, 6 * s, '#e84a4a');
      E(ctx, x + Math.cos(a) * d * s + 3, y - 128 * s + Math.sin(a) * d * 0.72 * s, 3.6 * s, 2 * s, '#3e7a4a', -0.6);
    }
  }
}

function drawGarden(ctx, v, t) {
  R(ctx, 0, 0, 600, 500, grad(ctx, 0, 500, [[0, '#8ec8e8'], [0.45, '#c8e6dd'], [0.66, '#f6e3b8'], [1, '#7ab87a']]));
  // Dawn sun and clouds.
  const halo = ctx.createRadialGradient(84, 76, 6, 84, 76, 92);
  halo.addColorStop(0, 'rgba(255,224,150,.8)'); halo.addColorStop(1, 'rgba(255,224,150,0)');
  C(ctx, 84, 76, 92, halo);
  C(ctx, 84, 76, 30, '#ffd98a');
  cloud(ctx, 300, 62, 0.9, 'rgba(255,252,244,.92)');
  cloud(ctx, 492, 104, 0.7, 'rgba(255,252,244,.85)');
  cloud(ctx, 150, 140, 0.6, 'rgba(255,248,232,.8)');
  // Birds — difference 1: the twin has one extra.
  bird(ctx, 150, 84, 0.9, '#3a5a6e');
  bird(ctx, 238, 66, 0.75, '#3a5a6e');
  if (v === 1) bird(ctx, 196, 92, 1.05, '#2e4a5e');
  bird(ctx, 356, 118, 0.65, '#4a6e7e');

  // Rolling hills and the observatory on its knoll.
  E(ctx, 90, 356, 260, 92, '#8ec98a');
  E(ctx, 520, 366, 280, 100, '#7ab87a');
  E(ctx, 430, 330, 190, 76, '#94cf8e');
  // Observatory tower.
  R(ctx, 386, 214, 92, 122, '#f2e8d8');
  R(ctx, 386, 214, 92, 12, '#d8c8b0');
  for (let y = 240; y < 330; y += 22) line(ctx, 386, y, 478, y, 'rgba(160,140,110,.35)', 2);
  ctx.beginPath(); ctx.arc(432, 214, 58, Math.PI, 0); ctx.closePath();
  ctx.fillStyle = '#4a6e8c'; ctx.fill();
  ctx.strokeStyle = 'rgba(30,50,70,.45)'; ctx.lineWidth = 2;
  for (const dx of [-38, -19, 0, 19, 38]) {
    ctx.beginPath(); ctx.arc(432, 214, 58, Math.PI, 0); ctx.stroke();
    line(ctx, 432 + dx, 214 - Math.sqrt(Math.max(0, 58 * 58 - dx * dx)), 432 + dx, 214, 'rgba(30,50,70,.35)', 2);
  }
  R(ctx, 424, 146, 16, 22, '#3a5a78');
  C(ctx, 432, 142, 7, '#e8b13c');
  // Dome window — difference 3: lit amber, then dark.
  C(ctx, 428, 176, 14, v === 1 ? '#2e3a4a' : '#ffd98a');
  ctx.strokeStyle = '#2e4a63'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(428, 176, 14, 0, Math.PI * 2); ctx.stroke();
  line(ctx, 414, 176, 442, 176, '#2e4a63', 2.5);
  // Tower door and windows.
  RR(ctx, 416, 282, 32, 54, 14, '#7a4a3a');
  C(ctx, 440, 310, 3, '#e8b13c');
  RR(ctx, 396, 244, 18, 26, 8, '#bfe0ea');
  RR(ctx, 450, 244, 18, 26, 8, '#ffe0a0');
  // Telescope — difference 4: it swings from skyward to level.
  const pivot = [486, 282];
  line(ctx, pivot[0], pivot[1], pivot[0] - 20, 336, '#5e4a3a', 6);
  line(ctx, pivot[0], pivot[1], pivot[0] + 22, 336, '#5e4a3a', 6);
  line(ctx, pivot[0], pivot[1], pivot[0] + 2, 336, '#5e4a3a', 5);
  ctx.save();
  ctx.translate(pivot[0], pivot[1] - 8);
  ctx.rotate(v === 1 ? -0.12 : -0.72);
  RR(ctx, -16, -13, 92, 26, 12, '#b84a3a');
  RR(ctx, 58, -16, 22, 32, 8, '#8c3a2e');
  E(ctx, 80, 0, 6, 13, '#bfe8f2');
  RR(ctx, -30, -8, 16, 16, 5, '#3a3a4a');
  R(ctx, 6, -13, 9, 26, '#e8b13c');
  ctx.restore();

  // Apple tree — difference 2: picked bare in the twin.
  tree(ctx, 108, 372, 1, ['#4a9e5a', '#5ab86e', '#3e8c4e', '#6ec97e'], v === 0);
  tree(ctx, 268, 344, 0.72, ['#5ab86e', '#4a9e5a', '#7ad88e'], false);
  tree(ctx, 566, 380, 0.8, ['#3e8c4e', '#5ab86e', '#4a9e5a'], false);
  // Beehive and fence.
  for (let i = 0; i < 4; i++) RR(ctx, 196 - i * 2, 330 + i * 13, 44 + i * 4, 14, 7, i % 2 ? '#e8b13c' : '#f2c84b');
  C(ctx, 218, 372, 5, '#5e4a2e');
  for (let x = 300; x <= 396; x += 24) {
    poly(ctx, [[x, 368], [x + 12, 368], [x + 12, 338], [x + 6, 330], [x, 338]], '#f6f0e0');
  }
  line(ctx, 298, 348, 410, 348, '#e0d4bc', 5);
  line(ctx, 298, 362, 410, 362, '#e0d4bc', 5);

  // Path, pond, bridge.
  poly(ctx, [[404, 500], [452, 500], [440, 336], [420, 336]], '#e8d8b8');
  const peb = rng(83);
  for (let i = 0; i < 26; i++) E(ctx, 410 + peb() * 38, 348 + peb() * 146, 5 + peb() * 6, 3, 'rgba(160,140,110,.5)');
  E(ctx, 172, 442, 132, 46, '#7ac8d8');
  E(ctx, 172, 438, 118, 38, '#94d8e8');
  for (let i = 0; i < 14; i++) {
    const x = 76 + ((i * 53) % 200), y = 420 + ((i * 29) % 40);
    line(ctx, x, y, x + 20 + Math.sin(t * 1.8 + i) * 4, y, 'rgba(255,255,255,.55)', 2.4);
  }
  for (const [lx, ly] of [[96, 452], [248, 424], [210, 462]]) {
    E(ctx, lx, ly, 17, 8, '#4a9e6e');
    C(ctx, lx, ly - 6, 6, '#e58ab5');
    C(ctx, lx, ly - 6, 2.6, '#ffd98a');
  }
  // Duck — difference 5: paddling, then gone (ripples remain).
  if (v === 0) {
    E(ctx, 172, 434, 24, 13, '#f6f0e0');
    poly(ctx, [[150, 428], [134, 416], [148, 440]], '#e0d4bc');
    C(ctx, 194, 420, 11, '#3e8c6e');
    poly(ctx, [[203, 418], [218, 422], [203, 427]], '#f2a83c');
    C(ctx, 197, 417, 2.2, '#20303a');
    E(ctx, 170, 432, 13, 7, '#d8cbb2', -0.25);
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2.5;
    for (const r of [16, 28, 40]) { ctx.beginPath(); ctx.ellipse(172, 436, r, r * 0.34, 0, 0, Math.PI * 2); ctx.stroke(); }
  }
  // Reeds and grass tufts.
  const grass = rng(89);
  ctx.lineCap = 'round';
  for (let i = 0; i < 90; i++) {
    const x = grass() * 600, y = 356 + grass() * 140;
    if (Math.abs(x - 172) < 120 && y > 404 && y < 486) continue;
    ctx.strokeStyle = `rgba(46,120,70,${0.5 + grass() * 0.4})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 3, y - 10, x + 7, y - 15 - grass() * 8); ctx.stroke();
  }
  // Flower beds — difference 6: red tulips become violet.
  const bed = (x, y, cols, seed) => {
    E(ctx, x, y + 16, 74, 20, '#6e5238');
    const fr = rng(seed);
    for (let i = 0; i < 22; i++) {
      const fx = x - 62 + fr() * 124, fy = y - 6 + fr() * 26;
      line(ctx, fx, fy + 16, fx, fy + 4, '#3e8c4e', 2.4);
      poly(ctx, [[fx - 6, fy + 6], [fx - 6, fy - 6], [fx - 2, fy], [fx, fy - 8], [fx + 2, fy], [fx + 6, fy - 6], [fx + 6, fy + 6]], cols[i % cols.length]);
    }
  };
  bed(324, 452, v === 1 ? ['#9e6ee8', '#b58af2', '#8c5ad8'] : ['#e84a5a', '#f26a7a', '#d83a4a'], 97);
  bed(88, 486, ['#f2b84b', '#f6d88a', '#e89ec9'], 101);
  // Gate sign — difference 7: STAR GATE becomes MOON GATE.
  line(ctx, 516, 496, 516, 462, '#5e4a3a', 6);
  RR(ctx, 452, 424, 128, 38, 8, '#f6ead2');
  ctx.strokeStyle = '#7a5a3a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(452, 424, 128, 38, 8); ctx.stroke();
  text(ctx, v === 1 ? 'MOON GATE' : 'STAR GATE', 516, 444, 18, '#5e4a2e');
  // Butterflies.
  for (const [bx, by, col] of [[300, 300, '#e58ab5'], [140, 316, '#7ab8e8']]) {
    const flap = 0.55 + 0.45 * Math.sin(t * 7 + bx);
    E(ctx, bx - 8 * flap, by, 9, 6, col, -0.5);
    E(ctx, bx + 8 * flap, by, 9, 6, col, 0.5);
    E(ctx, bx, by + 2, 2.6, 7, '#3a3a4a');
  }
  cat(ctx, 352, 404, 0.8, '#e8e0d0', '#c9bda6');
}

const PAINTERS = [drawQuay, drawMarket, drawGarden];

export function drawScene(ctx, levelIndex, variant, t) {
  PAINTERS[levelIndex](ctx, variant, t);
}
