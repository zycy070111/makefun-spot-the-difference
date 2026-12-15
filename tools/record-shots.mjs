// Record one staged frame of the game as a list of canvas draw commands.
//
//   node tools/record-shots.mjs '?shot=1&level=0&found=3' > frame.json
//
// The build environment has no usable headless browser, so this runs the
// game's own modules in Node against a recording 2D context: every path,
// fill, stroke, gradient and text the game draws is captured with its
// transform and clip, and tools/rasterize-shots.py paints the commands to
// screenshots/*.jpg. In a browser the identical staged URL
// (game/index.html?shot=1&level=0&found=3) draws the same frame on canvas.

const query = process.argv[2] ?? '?shot=1&level=0&found=3';

const mul = (m, n) => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
];

class Gradient {
  constructor(type, coords) { this.__grad = { type, coords, stops: [] }; }
  addColorStop(at, col) { this.__grad.stops.push([at, col]); }
}

class RecordingContext {
  constructor() {
    this.ops = [];
    this.matrix = [1, 0, 0, 1, 0, 0];
    this.stack = [];
    this.path = [];
    this.clipPath = null;
    this.fillStyle = '#000'; this.strokeStyle = '#000';
    this.lineWidth = 1; this.lineCap = 'butt'; this.lineJoin = 'miter';
    this.font = '10px sans-serif'; this.textAlign = 'left'; this.textBaseline = 'alphabetic';
    this.globalAlpha = 1; this.dash = [];
  }
  styleOf(v) { return v instanceof Gradient ? v.__grad : v; }
  snapshot() {
    return {
      matrix: [...this.matrix], clipPath: this.clipPath,
      fillStyle: this.fillStyle, strokeStyle: this.strokeStyle,
      lineWidth: this.lineWidth, lineCap: this.lineCap, font: this.font,
      textAlign: this.textAlign, textBaseline: this.textBaseline,
      globalAlpha: this.globalAlpha, dash: [...this.dash],
    };
  }
  save() { this.stack.push(this.snapshot()); }
  restore() { Object.assign(this, this.stack.pop()); }
  translate(x, y) { this.matrix = mul(this.matrix, [1, 0, 0, 1, x, y]); }
  rotate(a) { const c = Math.cos(a), s = Math.sin(a); this.matrix = mul(this.matrix, [c, s, -s, c, 0, 0]); }
  scale(x, y) { this.matrix = mul(this.matrix, [x, 0, 0, y, 0, 0]); }
  pt(x, y) {
    const [a, b, c, d, e, f] = this.matrix;
    return [a * x + c * y + e, b * x + d * y + f];
  }
  createLinearGradient(x0, y0, x1, y1) {
    const [ax, ay] = this.pt(x0, y0); const [bx, by] = this.pt(x1, y1);
    return new Gradient('linear', [ax, ay, bx, by]);
  }
  createRadialGradient(x0, y0, r0, x1, y1, r1) {
    const [ax, ay] = this.pt(x0, y0); const [bx, by] = this.pt(x1, y1);
    return new Gradient('radial', [ax, ay, r0, bx, by, r1]);
  }
  beginPath() { this.path = []; }
  moveTo(x, y) { this.path.push([this.pt(x, y)]); }
  lineTo(x, y) {
    if (!this.path.length) this.moveTo(x, y);
    else this.path[this.path.length - 1].push(this.pt(x, y));
  }
  closePath() {
    const sub = this.path[this.path.length - 1];
    if (sub?.length > 1) sub.push([...sub[0]]);
  }
  rect(x, y, w, h) {
    this.path.push([this.pt(x, y), this.pt(x + w, y), this.pt(x + w, y + h), this.pt(x, y + h), this.pt(x, y)]);
  }
  roundRect(x, y, w, h, r) {
    const rad = Math.min(typeof r === 'number' ? r : r?.[0] ?? 0, w / 2, h / 2);
    const corners = [
      [x + w - rad, y + rad, -Math.PI / 2], [x + w - rad, y + h - rad, 0],
      [x + rad, y + h - rad, Math.PI / 2], [x + rad, y + rad, Math.PI],
    ];
    const pts = [];
    for (const [cx, cy, start] of corners) {
      for (let i = 0; i <= 6; i++) {
        const a = start + (i / 6) * (Math.PI / 2);
        pts.push(this.pt(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad));
      }
    }
    pts.push([...pts[0]]);
    this.path.push(pts);
  }
  arc(x, y, r, start, end, ccw = false) {
    let sweep = end - start;
    if (!ccw && sweep < 0) sweep += Math.PI * 2;
    if (ccw && sweep > 0) sweep -= Math.PI * 2;
    const steps = Math.max(10, Math.ceil(Math.abs(sweep) / 0.1));
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const a = start + (sweep * i) / steps;
      pts.push(this.pt(x + Math.cos(a) * r, y + Math.sin(a) * r));
    }
    if (this.path.length && this.path[this.path.length - 1].length) this.path[this.path.length - 1].push(...pts);
    else this.path.push(pts);
  }
  ellipse(x, y, rx, ry, rot, start, end) {
    const steps = 44, pts = [];
    for (let i = 0; i <= steps; i++) {
      const a = start + ((end - start) * i) / steps;
      const lx = Math.cos(a) * rx, ly = Math.sin(a) * ry;
      pts.push(this.pt(x + lx * Math.cos(rot) - ly * Math.sin(rot), y + lx * Math.sin(rot) + ly * Math.cos(rot)));
    }
    if (this.path.length && this.path[this.path.length - 1].length) this.path[this.path.length - 1].push(...pts);
    else this.path.push(pts);
  }
  quadraticCurveTo(cx, cy, x, y) {
    const sub = this.path[this.path.length - 1];
    const from = sub[sub.length - 1];
    const [cpx, cpy] = this.pt(cx, cy);
    const [ex, ey] = this.pt(x, y);
    for (let i = 1; i <= 20; i++) {
      const u = i / 20, w0 = (1 - u) ** 2, w1 = 2 * u * (1 - u), w2 = u ** 2;
      sub.push([w0 * from[0] + w1 * cpx + w2 * ex, w0 * from[1] + w1 * cpy + w2 * ey]);
    }
  }
  clip() { this.clipPath = JSON.parse(JSON.stringify(this.path)); }
  setLineDash(dash) { this.dash = [...dash]; }
  fill() {
    this.ops.push({ op: 'fill', path: this.path, style: this.styleOf(this.fillStyle), alpha: this.globalAlpha, clip: this.clipPath });
  }
  stroke() {
    const scale = Math.hypot(this.matrix[0], this.matrix[1]) || 1;
    this.ops.push({
      op: 'stroke', path: this.path, style: this.styleOf(this.strokeStyle),
      width: this.lineWidth * scale, alpha: this.globalAlpha, clip: this.clipPath, dash: this.dash,
    });
  }
  fillRect(x, y, w, h) {
    const path = [[this.pt(x, y), this.pt(x + w, y), this.pt(x + w, y + h), this.pt(x, y + h), this.pt(x, y)]];
    this.ops.push({ op: 'fill', path, style: this.styleOf(this.fillStyle), alpha: this.globalAlpha, clip: this.clipPath });
  }
  strokeRect(x, y, w, h) {
    const keep = this.path;
    this.path = [];
    this.rect(x, y, w, h);
    this.stroke();
    this.path = keep;
  }
  fillText(str, x, y) {
    const [px, py] = this.pt(x, y);
    this.ops.push({
      op: 'text', text: String(str), x: px, y: py, font: this.font,
      align: this.textAlign, baseline: this.textBaseline,
      style: this.styleOf(this.fillStyle), alpha: this.globalAlpha, clip: this.clipPath,
    });
  }
  measureText(str) { return { width: String(str).length * 8 }; }
}

const recording = new RecordingContext();
const canvasStub = {
  width: 1280, height: 800,
  getContext: () => recording,
  addEventListener() {},
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 800 }),
};
globalThis.document = {
  getElementById: (id) => (id === 'game' ? canvasStub : { textContent: '' }),
};
globalThis.window = globalThis;
globalThis.location = { search: query };
globalThis.addEventListener = () => {};
globalThis.requestAnimationFrame = () => {};

await import('../game/src/game.js');
process.stdout.write(JSON.stringify({ width: 1280, height: 800, ops: recording.ops }));
