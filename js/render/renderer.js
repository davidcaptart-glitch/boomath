// Compone la escena 3D y una capa 2D encima con burbujas y números, siempre nítidos.
import { Scene3D, MAT, ROOT, lookAt, mul4, node, perspective, transform } from './gl.js';
import * as models from './models.js';
import { themeFor, THEMES } from './themes.js';
import { OPS } from '../math/operations.js';
import { BOMB, BOSS } from '../config.js';
import { makeRng } from '../core/rng.js';

const FOV = 0.6;
export const FONT = '"Segoe UI Black", "Arial Black", Roboto, "SF Pro Display", system-ui, sans-serif';
const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const LETTERS = {
  B: ['1111.', '1...1', '1111.', '1...1', '1111.'], O: ['.111.', '1...1', '1...1', '1...1', '.111.'],
  M: ['1...1', '11.11', '1.1.1', '1...1', '1...1'], A: ['.111.', '1...1', '11111', '1...1', '1...1'],
  T: ['11111', '..1..', '..1..', '..1..', '..1..'], H: ['1...1', '1...1', '11111', '1...1', '1...1'],
};

// Huecos para las burbujas, en anchos y altos de burbuja.
const LABEL_SLOTS = [0, -0.6, 0.6, -1.1, 1.1, -1.7, 1.7].flatMap((y) => [0, -0.35, 0.35, -0.7, 0.7, -1.1, 1.1, -1.6, 1.6].map((x) => [x, y])).concat([-2.4, 2.4, 3.1, -3.1].flatMap((y) => [0, -0.6, 0.6, -1.2, 1.2].map((x) => [x, y])));

export class Renderer {
  constructor(canvas3d, canvas2d) {
    this.g = new Scene3D(canvas3d);
    this.c3 = canvas3d;
    this.c2 = canvas2d;
    this.ctx = canvas2d.getContext('2d');
    this.t = 0;
    this.particles = [];
    this.floats = [];
    this.shake = 0;
    this.quality = 1;
    this.slowFrames = 0;
    this.facing = new WeakMap();
    this.resize();
  }

  resize() {
    this.w = innerWidth;
    this.h = innerHeight;
    this.dpr = Math.min(2, devicePixelRatio || 1);
    const q = Math.min(1.75, this.dpr) * this.quality;
    this.c3.width = Math.round(this.w * q); this.c3.height = Math.round(this.h * q);
    this.c2.width = Math.round(this.w * this.dpr); this.c2.height = Math.round(this.h * this.dpr);
    this.fitKey = null;
  }

  /** Coloca la cámara para que los puntos quepan justos en un rectángulo de pantalla. */
  fit(points, rect, pitch, focus) {
    const key = [this.w, this.h, rect.left, rect.top, rect.width, rect.height, pitch, focus, points.length, points[0]].join();
    if (key === this.fitKey) return;
    this.fitKey = key;
    const proj = perspective(FOV, this.w / this.h, 0.5, 220), dir = [0, Math.sin(pitch), Math.cos(pitch)];
    const at = (d) => {
      const eye = focus.map((v, i) => v + dir[i] * d), m = mul4(proj, lookAt(eye, focus));
      const box = [Infinity, -Infinity, Infinity, -Infinity];
      for (const p of points) { const [x, y] = transform(m, ...p); box[0] = Math.min(box[0], x); box[1] = Math.max(box[1], x); box[2] = Math.min(box[2], y); box[3] = Math.max(box[3], y); }
      return { eye, m, box, d };
    };
    const W = (rect.width / this.w) * 2, H = (rect.height / this.h) * 2;
    let lo = 4, hi = 180;
    for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2, { box } = at(mid); if (box[1] - box[0] > W || box[3] - box[2] > H) lo = mid; else hi = mid; }
    const cam = at(hi), { box } = cam;
    const ox = ((rect.left + rect.width / 2) / this.w) * 2 - 1 - (box[0] + box[1]) / 2;
    const oy = 1 - ((rect.top + rect.height / 2) / this.h) * 2 - (box[2] + box[3]) / 2;
    const shift = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, ox, oy, 0, 1]);
    // Desplazar en pantalla = sumar ox·w: columna de traslación tras la proyección.
    this.cam = { vp: mulShift(shift, cam.m), eye: cam.eye, dist: cam.d, focus };
  }

  project(x, y, z) {
    const [nx, ny, w] = transform(this.cam.vp, x, y, z);
    return { x: ((nx + 1) / 2) * this.w, y: ((1 - ny) / 2) * this.h, scale: (this.h / 2) / (Math.tan(FOV / 2) * w) };
  }

  // ---------- Efectos ----------
  burst(x, y, z, color, n = 10, power = 3, size = 0.14) {
    for (let i = 0; i < (reduced ? n / 3 : n); i++) {
      const a = Math.random() * 6.28, r = Math.random() * power;
      this.particles.push({ x, y, z, vx: Math.cos(a) * r, vz: Math.sin(a) * r, vy: 2 + Math.random() * power, s: size * (0.6 + Math.random() * 0.8), color, t: 0.9 + Math.random() * 0.4 });
    }
    if (this.particles.length > 400) this.particles.splice(0, this.particles.length - 400);
  }
  float(text, x, y, z, color = '#ffffff', size = 24) { this.floats.push({ text, x, y, z, color, size, t: 0 }); }
  bump(n) { if (!reduced) this.shake = Math.max(this.shake, n); }
  clearFx() { this.particles = []; this.floats = []; this.shake = 0; }

  /** Reacciona a los sucesos del juego. */
  onEvent(type, d, run) {
    const th = this.theme || THEMES[0], bossY = run?.stage.kind === 'boss';
    switch (type) {
      case 'grab': this.float(String(d.value), d.x, 1.2, d.y, '#9fd0ff', 22); this.burst(d.x, 0.3, d.y, '#9fd0ff', 6, 1.5); break;
      case 'angry': this.float('¡GRRR!', d.x, 1.5, d.y, '#ff6a5c', 26); this.burst(d.x, 0.8, d.y, '#ff2a1f', 12, 3); this.bump(0.1); break;
      case 'numberBack': this.burst(d.x, 0.2, d.y, '#2f8fff', 8, 2); break;
      case 'explode': for (const c of d.cells) this.burst(c.x, 0.4, c.y, Math.random() < 0.5 ? '#ff8a26' : '#ffe14d', 3, 2.5); this.bump(0.16); break;
      case 'brick': this.burst(d.x, 0.4, d.y, d.chest ? '#ffd23f' : th.brick, 9); break;
      case 'kill': this.burst(d.x, 0.5, d.y, models.ALIEN_COLOR[d.type], 22, 4); this.float(d.combo > 1 ? `¡×${d.combo} DE GOLPE! +${d.points}` : `${d.angry ? '¡En caliente! ' : ''}+${d.points}`, d.x, 1.2, d.y, d.combo > 1 ? '#7dffb0' : '#ffe14d', d.combo > 1 ? 30 : 22); break;
      case 'crack': this.burst(d.x, 0.8, d.y, '#a9b4c6', 14); this.float('¡Uno más!', d.x, 1.4, d.y, '#ffffff', 22); break;
      case 'pickup': this.float(d.note === 'max' ? '¡Al máximo! +25' : `+${d.points}`, d.x, 1.2, d.y, '#7dffb0', 22); this.burst(d.x, 0.5, d.y, '#fff3b0', 8); break;
      case 'itemLost': this.burst(d.x, 0.4, d.y, '#7d8798', 6); break;
      case 'shieldBreak': this.burst(d.x, 0.7, bossY ? 6.2 : d.y, '#5fd8ff', 22, 4); this.float('¡Escudo roto!', d.x, 1.5, bossY ? 6.2 : d.y, '#9fe6ff', 24); this.bump(0.12); break;
      case 'stunned': this.float(d.left === 1 ? '¡Cuidado! Uno más y pierdes un corazón' : '¡Aturdido!', d.x, 1.6, bossY ? 6.2 : d.y, '#ffe14d', 22); this.bump(0.12); break;
      case 'heartLost': this.burst(d.x, 0.7, bossY ? 6.2 : d.y, '#ff3d5a', 24, 4); this.bump(0.25); break;
      case 'bossHit': this.burst(4, 3.4, -1.5, '#ff8a26', 40, 6, 0.3); this.float(`+${d.points}`, 4, 5.2, 0, '#ffe14d', 34); this.bump(0.35); break;
      case 'bossDown': for (let i = 0; i < 6; i++) this.burst(2 + Math.random() * 4, 1 + Math.random() * 4, -2, ['#ffe14d', '#ff8a26', '#8e4fe0'][i % 3], 24, 7, 0.36); this.bump(0.5); break;
      case 'strike': for (const l of d.lanes) this.burst(l, 0.2, 6, '#ff8a26', 5, 3); this.bump(0.14); break;
    }
  }

  // ---------- Fotograma ----------
  frame(dt, view) {
    this.t += dt;
    if (dt > 0.03) { if (++this.slowFrames > 90 && this.quality > 0.6) { this.quality -= 0.2; this.slowFrames = 0; this.resize(); } } else this.slowFrames = Math.max(0, this.slowFrames - 1);
    const { g, ctx } = this;
    g.begin();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    this.bubbles = [];
    if (view.run?.stage.kind === 'arena') this.drawArena(view.run, view.rect);
    else if (view.run) this.drawBoss(view.run, view.rect);
    else this.drawHome(view.rect, view.hero);

    for (const p of this.particles) {
      p.t -= dt; p.vy -= 13 * dt;
      p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt;
      if (p.y < 0.06) { p.y = 0.06; p.vy *= -0.35; p.vx *= 0.7; p.vz *= 0.7; }
      const s = p.s * Math.min(1, p.t * 2.5);
      g.box(node(ROOT, p.x, p.y, p.z, { rx: p.t * 6, ry: p.t * 5 }), 0, 0, 0, s, s, s, p.color, 0, { glow: 0.35 });
    }
    this.particles = this.particles.filter((p) => p.t > 0);

    const { vp, eye, focus, dist } = this.cam;
    let m = vp;
    if (this.shake > 0.003) {
      m = mulShift(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, (Math.random() - 0.5) * this.shake * 0.08, (Math.random() - 0.5) * this.shake * 0.08, 0, 1]), vp);
      this.shake *= Math.exp(-dt * 7);
    }
    g.render({ vp: m, eye, focus, radius: this.radius, sky: this.theme.sky, soil: this.theme.soil, fog: [dist + 14, dist + 46] });

    for (const f of this.floats) {
      f.t += dt;
      const p = this.project(f.x, f.y + f.t * 0.7, f.z);
      ctx.globalAlpha = Math.min(1, (1.3 - f.t) * 3);
      const half = this.outlined(f.text, p.x, p.y, f.size * (1 + Math.max(0, 0.15 - f.t) * 3), f.color, true);
      f.w = half;
    }
    ctx.globalAlpha = 1;
    this.floats = this.floats.filter((f) => f.t < 1.25);
  }

  outlined(text, x, y, size, color, clampX = false) {
    const { ctx } = this;
    ctx.font = `900 ${size}px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    let half = ctx.measureText(text).width / 2;
    if (clampX && half * 2 > this.w - 16) { size *= (this.w - 16) / (half * 2); ctx.font = `900 ${size}px ${FONT}`; half = ctx.measureText(text).width / 2; }
    if (clampX) x = Math.min(this.w - half - 8, Math.max(half + 8, x));
    ctx.lineWidth = Math.max(3, size * 0.2);
    ctx.strokeStyle = '#1d2030'; ctx.strokeText(text, x, y);
    ctx.fillStyle = color; ctx.fillText(text, x, y);
  }

  turn(e, dir) { // giro suave hacia la dirección de marcha
    const want = Math.atan2(dir[0], dir[1]), now = this.facing.get(e) ?? want;
    const diff = Math.atan2(Math.sin(want - now), Math.cos(want - now));
    const v = now + diff * 0.25;
    this.facing.set(e, v);
    return v;
  }

  island(cols, rows, th, seed) {
    if (this.decoFor !== seed) {
      this.decoFor = seed;
      const r = makeRng(seed);
      this.deco = [];
      for (let z = -9; z < rows + 7; z++) for (let x = -14; x < cols + 14; x++) {
        const out = Math.max(-x, x - cols + 1, -z, z - rows + 1);
        if (out < 1) continue;
        const front = z >= rows;
        this.deco.push({ x, z, h: out === 1 ? 0 : r.chance(0.18) && !front ? r.int(1, 2) : 0, out,
          plant: out >= 2 && !front && r.chance(0.11) ? 0.8 + r.next() * 0.7 : 0, seed: r.int(0, 90) });
      }
    }
    const { g } = this;
    for (const d of this.deco) {
      const top = (d.x + d.z) & 1 ? th.ground : th.ground2;
      if (d.out === 1) { g.box(ROOT, d.x, -0.3, d.z, 1, 1, 1, th.wall, MAT.stone, { seed: d.seed }); continue; } // valla baja
      g.box(ROOT, d.x, -0.65 + d.h * 0.5, d.z, 1, 1, 1, top, MAT.grass, { seed: d.seed });
      if (d.plant) models.decoration(g, th.deco, d.x, d.z, th, d.plant, d.seed);
    }
  }

  drawArena(run, rect) {
    const { stage } = run, { arena, player: p } = stage, { cols, rows } = arena, { g, t } = this;
    const th = (this.theme = themeFor(run.bossesBeaten)), cx = (cols - 1) / 2, cz = (rows - 1) / 2;
    const pts = [];
    for (const x of [-0.75, cols - 0.25]) for (const [y, z] of [[0, -0.75], [1.5, -0.3], [0, rows - 0.25]]) pts.push([x, y, z]);
    this.fit(pts, rect, 1.04, [cx, 0, cz]);
    this.radius = Math.max(cols, rows) * 0.86;
    this.island(cols, rows, th, run.level * 7 + 1);

    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const i = arena.idx(x, y);
      g.box(ROOT, x, -0.5, y, 1, 1, 1, (x + y) & 1 ? th.ground : th.ground2, MAT.grass, { seed: (i * 7) % 90 });
      if (arena.cells[i]) models.block(g, x, y, arena.cells[i], th, (i * 13) % 90);
    }

    // Casillas peligrosas: rojas desde que se pone la bomba, parpadean al final.
    const danger = new Map();
    for (const b of stage.bombs) { const hot = 1 - b.fuse / (b.remote ? BOMB.remoteFuse : BOMB.fuse); for (const c of stage.blastCells(b)) { const i = arena.idx(c.x, c.y); danger.set(i, Math.max(danger.get(i) || 0, hot)); } }
    for (const [i, hot] of danger) {
      const x = i % cols, z = Math.floor(i / cols), top = arena.cells[i] ? 0.72 : 0.02;
      const a = 0.42 + 0.22 * Math.sin(t * (5 + hot * 18));
      g.box(ROOT, x, top, z, 0.92, 0.03, 0.92, '#ff2f2f', MAT.glow, { alpha: a });
    }

    for (const n of stage.numbers.tiles) {
      const h = 0.09 + Math.sin(t * 3 + n.x + n.y) * 0.02, pop = Math.min(1, n.age * 4);
      g.box(ROOT, n.x, h, n.y, 0.84 * pop, 0.18, 0.84 * pop, '#1f5fd6', MAT.stone);
      g.box(ROOT, n.x, h + 0.1, n.y, 0.72 * pop, 0.08, 0.72 * pop, '#ffffff', 0, { glow: 0.55 });
    }
    for (const it of stage.items) models.item(g, node(ROOT, it.x, 0, it.y), it.type, t);
    for (const b of stage.bombs) models.bomb(g, node(ROOT, b.x, 0, b.y), t, { hot: 1 - b.fuse / BOMB.fuse, remote: b.remote });
    for (const f of stage.flames) {
      const k = Math.sin(Math.min(1, (1 - f.t / BOMB.flame) * 1.6 + 0.2) * Math.PI);
      for (const c of f.cells) {
        const n = node(ROOT, c.x, 0, c.y, { ry: t * 6 + c.x });
        g.box(n, 0, 0.35 * k, 0, 0.72 * k, 0.8 * k, 0.72 * k, '#ff7a1f', MAT.glow);
        g.box(n, 0, 0.5 * k, 0, 0.42 * k, 1 * k, 0.42 * k, '#ffe14d', MAT.glow);
      }
    }

    for (const a of stage.aliens) {
      const still = stage.freeze > 0 || a.stun > 0;
      const mad = !still && a.angry > 0;
      const n = node(ROOT, a.x + (mad ? Math.sin(t * 50 + a.id) * 0.03 : 0), 0, a.y, { s: mad ? 1.12 : 1, ry: still ? this.facing.get(a) ?? 0 : this.turn(a, a.dir) * 0.75, rz: a.stun > 0 ? 0.16 : 0 });
      models.alien(g, n, a, still ? 0 : stage.clock);
      const flat = node(ROOT, a.x, 0, a.y);
      if (a.stun > 0) models.stars(g, flat, 1.1, t);
      if (stage.freeze > 0) g.box(flat, 0, 0.5, 0, 0.95, 1, 0.95, '#a9ecff', MAT.glow, { alpha: stage.freeze < 1.2 && Math.sin(t * 20) > 0 ? 0.2 : 0.5 });
      if (mad) { // rojo, con humo y cejas de enfado
        g.box(flat, 0, 0.5, 0, 0.98, 1.02, 0.98, '#ff2a1f', MAT.glow, { alpha: 0.26 + 0.12 * Math.sin(t * 14) });
        for (const s of [-1, 1]) { const k = (t * 1.6 + s * 0.25 + 1) % 1; g.box(flat, s * (0.3 + k * 0.2), 1 + k * 0.6, 0, 0.18 * (1 - k), 0.18 * (1 - k), 0.18 * (1 - k), '#f1f3fa', MAT.glow); }
      }
      if (a.shieldT > 0) g.box(flat, 0, 0.5, 0, 1.05, 1.1, 1.05, '#6f8cff', MAT.glow, { alpha: a.shieldT * 0.7 });
    }

    const dying = stage.state === 'dying';
    if (!(p.invuln > 0 && !dying && stage.state === 'play' && p.stun <= 0 && Math.sin(t * 24) > 0.6)) {
      const k = dying ? Math.max(0.01, stage.stateT / 1.2) : 1;
      const n = node(ROOT, p.x, dying ? (1 - k) * 1.5 : 0, p.y, { ry: this.turn(p, p.dir) + (dying ? (1 - k) * 14 : 0), s: k });
      models.character(g, n, run.profile.hero, { t, walking: p.moving, stunned: p.stun > 0, shield: run.stats.shield });
    }
    this.drawLabels(stage, rect);
  }

  /** Números del suelo y burbujas. Las burbujas se apartan entre sí y de los números. */
  drawLabels(stage, rect) {
    const { ctx } = this, px = this.project((stage.arena.cols - 1) / 2, 0, (stage.arena.rows - 1) / 2).scale, size = Math.max(13, Math.min(26, px * 0.36));
    const width = (text, s) => { ctx.font = `900 ${s}px ${FONT}`; return ctx.measureText(text).width; };
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const tiles = stage.numbers.tiles.map((n) => {
      const c = this.project(n.x, 0.24, n.y), text = String(n.value);
      let s = px * 0.5;
      const w = width(text, s);
      if (w > px * 0.98) s = Math.max(12, (s * px * 0.98) / w);
      return { x: c.x, y: c.y, w: Math.max(px * 0.7, width(text, s) + 4), h: Math.max(px * 0.55, s * 1.1), s, text, fixed: true };
    });
    const list = stage.aliens.filter((a) => a.q).map((a) => {
      const c = this.project(a.x, 1.25, a.y), foot = this.project(a.x, 0.9, a.y), h = size * 1.5;
      return { a, x: c.x, y: c.y - h * 0.35, w: width(a.q.text, size) + size, h, tx: foot.x, ty: foot.y };
    });
    // Cada burbuja prueba huecos alrededor de su alienígena y se queda con el mejor.
    // El hueco del fotograma anterior tiene ventaja, para que no salte de un lado a otro.
    const overlap = (A, x, y, B) => Math.max(0, (A.w + B.w) / 2 + 3 - Math.abs(x - B.x)) * Math.max(0, (A.h + B.h) / 2 + 3 - Math.abs(y - B.y));
    this.slots ??= new WeakMap();
    const placed = [...tiles];
    for (const b of list) {
      const last = this.slots.get(b.a) ?? 0;
      let best = null;
      LABEL_SLOTS.forEach(([ox, oy], i) => {
        const x = Math.min(rect.right - b.w / 2 - 3, Math.max(rect.left + b.w / 2 + 3, b.x + ox * b.w)), y = Math.min(rect.bottom - b.h / 2 - 3, Math.max(rect.top + b.h / 2 + 3, b.y + oy * b.h));
        let cost = Math.hypot(x - b.x, y - b.y) - (i === last ? size : 0);
        for (const o of placed) cost += overlap(b, x, y, o) * 20;
        if (!best || cost < best.cost) best = { cost, x, y, i };
      });
      this.slots.set(b.a, best.i);
      b.x = best.x; b.y = best.y;
      placed.push(b);
    }
    for (const b of list) {
      const mad = b.a.angry > 0;
      ctx.fillStyle = mad ? '#ffd0c9' : '#ffffff';
      ctx.strokeStyle = mad ? '#d8261b' : OPS[b.a.q.op].color;
      ctx.lineWidth = mad ? 4 : 3;
      ctx.beginPath(); ctx.moveTo(b.x - 5, b.y + b.h / 2 - 2); ctx.lineTo(b.tx, b.ty); ctx.lineTo(b.x + 5, b.y + b.h / 2 - 2); ctx.closePath(); ctx.stroke(); ctx.fill();
      ctx.beginPath(); ctx.rect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1d2030';
      width(b.a.q.text, size);
      ctx.fillText(b.a.q.text, b.x, b.y + size * 0.05);
    }
    // Los números van encima de todo: nada los tapa.
    for (const n of tiles) {
      width(n.text, n.s);
      ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(3, n.s * 0.22);
      ctx.strokeStyle = '#ffffff'; ctx.strokeText(n.text, n.x, n.y);
      ctx.fillStyle = '#123a8f'; ctx.fillText(n.text, n.x, n.y);
    }
    this.bubbles = list;
    this.tileLabels = tiles;
    for (const b of stage.bombs) if (b.value !== null) { const c = this.project(b.x, 0.45, b.y + 0.3); this.outlined(String(b.value), c.x, c.y, Math.max(14, px * 0.38), '#ffe14d'); }
    if (stage.loaded !== null && stage.state !== 'dying') { const c = this.project(stage.player.x, 1.62, stage.player.y); this.outlined(String(stage.loaded), c.x, c.y, Math.max(19, px * 0.5), '#ffe14d'); }
  }

  drawBoss(run, rect) {
    const { stage } = run, { g, t } = this, th = (this.theme = themeFor(run.bossesBeaten)), L = BOSS.lanes, mid = (L - 1) / 2, P = 6;
    this.fit([[-0.7, 0, P + 0.9], [L - 0.3, 0, P + 0.9], [-0.7, 0, 0], [L - 0.3, 0, 0], [mid, 7.9, -1.5]], rect, 0.42, [mid, 1.8, 2]);
    this.radius = 11;
    this.island(L, 8, th, run.level * 7 + 1);
    for (let z = 0; z < 8; z++) for (let x = 0; x < L; x++) g.box(ROOT, x, -0.5, z, 1, 1, 1, (x + z) & 1 ? th.ground : th.ground2, MAT.grass, { seed: (x * 11 + z * 5) % 90 });

    for (const a of stage.attacks) for (const l of a.lanes) {
      const k = Math.min(1, a.t / a.warn);
      if (!a.fired) {
        g.box(ROOT, l, 0.03, 4, 0.9, 0.04, 8, k > 0.65 ? '#ff2f2f' : '#ffb02e', MAT.glow, { alpha: 0.35 + 0.3 * Math.abs(Math.sin(t * (6 + k * 16))) });
        g.box(node(ROOT, l, 7 - k * 5.2, P, { rx: t * 5, ry: t * 4 }), 0, 0, 0, 0.6, 0.6, 0.6, '#ff7a1f', MAT.noise, { glow: 0.5 });
      } else {
        g.box(ROOT, l, 1.2, P, 0.85, 2.6, 0.85, '#ff7a1f', MAT.glow, { alpha: 0.75 });
        g.box(ROOT, l, 0.4, P, 1, 0.8, 1, '#ffe14d', MAT.glow);
      }
    }

    const laugh = stage.state === 'laugh', win = stage.state === 'win', lost = stage.state === 'dying';
    // Al fallar, el jefe salta hacia la cámara y se ríe.
    const e = laugh ? Math.min(1, (1.9 - stage.stateT) * 4, stage.stateT * 4) : lost ? 1 : 0;
    this.lean = (this.lean || 0) + (e - (this.lean || 0)) * 0.3;
    const down = win ? Math.max(0, 1 - stage.stateT / 2) : 0;
    const bn = node(ROOT, mid + (win ? Math.sin(t * 40) * 0.1 : 0), this.lean * 0.4 - down * 5, -1.6 + this.lean * 5, { rx: 0.08 + this.lean * 0.12, rz: down * 0.5, s: 1 + this.lean * 0.15 });
    const mouth = laugh || lost ? 0.5 + 0.5 * Math.abs(Math.sin(t * 11)) : stage.anger > 0 ? 0.6 : 0.15 + 0.15 * Math.max(0, Math.sin(t * 3));
    models.boss(g, bn, { t, number: stage.number, mouth, anger: stage.anger, laugh: laugh || lost, hurt: stage.anger > 0.9 || win });

    const p = stage.player;
    if (!(p.invuln > 0 && p.stun <= 0 && stage.state === 'play' && Math.sin(t * 24) > 0.6)) {
      const face = p.moving ? this.turn(p, [p.dir[0], -0.4]) : this.turn(p, [0.35, -1]);
      models.character(g, node(ROOT, p.x, 0, P, { ry: face, s: 1.15 }), run.profile.hero, { t, walking: p.moving, stunned: p.stun > 0, shield: run.stats.shield });
    }
    if (stage.shot) {
      const k = stage.shot.t, x = stage.shot.x + (mid - stage.shot.x) * k, y = 1 + Math.sin(k * Math.PI) * 2.6 + k * 1.6, z = P - k * 6.6;
      models.bomb(g, node(ROOT, x, y, z, { rx: k * 9, s: 1.2 }), t);
      const c = this.project(x, y + 0.4, z); this.outlined(String(stage.shot.value), c.x, c.y, 24, '#ffe14d');
    }

    // Pregunta o burla, arriba y dentro de la zona de juego.
    const { ctx } = this, text = laugh ? stage.taunt : win ? '¡NOOO!' : lost ? '¡JA, JA, JA!' : stage.q.text + (stage.q.text.includes('?') || stage.q.op === 'ecuacion' ? '' : ' = ?');
    let size = Math.min(laugh ? 30 : 44, rect.width / 9, rect.height / 8);
    ctx.font = `900 ${size}px ${FONT}`;
    let w = ctx.measureText(text).width;
    if (w > rect.width - 50) { size *= (rect.width - 50) / w; ctx.font = `900 ${size}px ${FONT}`; w = ctx.measureText(text).width; }
    const x = rect.left + rect.width / 2, h = size * 1.6, y = rect.top + h / 2 + 4;
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = laugh || lost ? '#e8413c' : OPS[stage.q.op].color; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.rect(x - w / 2 - 18, y - h / 2, w + 36, h); ctx.stroke(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - 10, y + h / 2 - 1); ctx.lineTo(x, y + h / 2 + 14); ctx.lineTo(x + 10, y + h / 2 - 1); ctx.fill();
    ctx.fillStyle = '#1d2030'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, y + size * 0.05);
  }

  drawHome(rect, hero) {
    const { g, t } = this, th = (this.theme = THEMES[0]);
    const lines = rect.width > rect.height * 1.7 ? ['BOOMATH'] : ['BOO', 'MATH'];
    const wide = Math.max(...lines.map((l) => l.length * 6 - 1)), tall = lines.length * 6 + 2;
    this.fit([[-wide / 2 - 1, 0, 3], [wide / 2 + 1, 0, 3], [-wide / 2 - 1, tall, 0], [wide / 2 + 1, tall, 0], [0, -0.5, 6]], rect, 0.24, [0, tall / 2, 0]);
    this.radius = Math.max(26, wide * 0.7);
    for (let x = -56; x <= 56; x += 2) for (let z = -16; z <= 14; z += 2) g.box(ROOT, x, -1 + (z < -8 ? ((x * 7 + z * 13) & 3) : 0), z, 2, 2, 2, ((x + z) / 2) & 1 ? th.ground : th.ground2, MAT.grass, { seed: Math.abs(x * 3 + z) % 90 });
    const colors = ['#ff7a2f', '#ffd23f', '#ffd23f', '#58d054', '#35c6e8', '#8e6bff', '#ff5f8f'];
    let k = 0;
    lines.forEach((line, row) => {
      const x0 = -(line.length * 6 - 1) / 2 + 0.5, y0 = (lines.length - 1 - row) * 6 + 5;
      [...line].forEach((ch, i) => {
        const c = colors[k++], bob = reduced ? 0 : Math.sin(t * 2 + k * 0.7) * 0.25;
        LETTERS[ch].forEach((r, y) => [...r].forEach((v, x) => { if (v === '1') g.box(ROOT, x0 + i * 6 + x, y0 - y + bob + 0.4, 0, 1, 1, 1.6, c, MAT.stone, { seed: x + y * 5 }); }));
      });
    });
    const edge = wide / 2;
    if (hero !== this.homeHero) { this.homeHero = hero; this.heroT = 0; } // salto al elegirlo
    this.heroT = Math.min(1, (this.heroT ?? 1) + 0.035);
    models.character(g, node(ROOT, -edge * 0.55, reduced ? 0 : Math.sin(this.heroT * Math.PI) * 2.2, 4.4, { s: 4, ry: 0.3 + this.heroT * Math.PI * 2 }), hero, { t, walking: false });
    models.bomb(g, node(ROOT, -edge * 0.55 + 3.4, 0, 4.4, { s: 2.2 }), t);
    models.alien(g, node(ROOT, edge * 0.3, 0, 4, { s: 2.8, ry: -0.3 }), { type: 'rojo', id: 1 }, t * 0.5);
    models.alien(g, node(ROOT, edge * 0.75, 0, 3.4, { s: 2.8, ry: -0.4 }), { type: 'verde', id: 2 }, t);
    [[-26, -7], [-20, -9], [22, -8], [28, -6], [-32, -4], [33, -3]].forEach(([x, z], i) => { const n = 3 + (i % 2); g.box(ROOT, x, n, z, 1.2, n * 2, 1.2, th.trunk, MAT.noise); g.box(ROOT, x, n * 2 + 1.5, z, 5, 4, 5, th.leaf, MAT.noise, { seed: i }); });
  }
}

// Traslada en coordenadas de pantalla: x' = x + ox·w.
function mulShift(s, m) {
  const o = new Float32Array(m);
  for (let c = 0; c < 4; c++) { o[c * 4] += s[12] * m[c * 4 + 3]; o[c * 4 + 1] += s[13] * m[c * 4 + 3]; }
  return o;
}
