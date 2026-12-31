// Lógica de un nivel de arena. No conoce el dibujo ni el DOM: avisa con emit().
import { ALIENS, ALIEN_STUN, BOMB, chaseWhenLoaded, SCARED_SPEED, aggression, FREEZE_TIME, HURRY_FACTOR, PLAYER, POINTS } from '../config.js';
import { generateArena, DIRS, FLOOR, WALL, CHEST } from './arena.js';
import { makeOptions } from '../math/operations.js';

const cell = (e) => ({ x: Math.round(e.x), y: Math.round(e.y) });
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function alienCount(band, level) {
  const [min, max] = band.aliens;
  return Math.min(max, min + Math.floor((level - 1) * 0.34));
}

export function alienRoster(level, n, rng) {
  const known = Object.entries(ALIENS).filter(([, a]) => level >= a.from);
  const debut = known.find(([, a]) => a.from === level);
  // Los tipos nuevos pesan más; el verde va quedando atrás.
  const weights = known.map(([k, a]) => [k, k === 'verde' ? Math.max(0.6, 4 - level * 0.25) : k === 'morado' ? 1 : 1.2 + a.from * 0.06]);
  return Array.from({ length: n }, (_, i) => (i === 0 && debut ? debut[0] : rng.weighted(weights)));
}

export class ArenaLevel {
  kind = 'arena';

  constructor(run, { portrait = false } = {}) {
    this.run = run;
    const { rng, band, level } = run;
    const n = alienCount(band, level);
    const { arena, spawns } = generateArena({ level, portrait, rng, aliens: n });
    this.arena = arena;
    this.state = 'ready';
    this.stateT = 1.1;
    this.time = this.timeMax = Math.round((70 + n * 14) * band.time);
    this.hurry = false;
    this.clock = 0;
    this.bombs = [];
    this.flames = [];
    this.items = [];
    this.aliens = [];
    this.freeze = 0;
    this.slow = 0;
    this.slowBudget = band.slow.seconds;
    this.target = null;
    this.lock = 0;
    this.player = { ...arena.entry, dir: [1, 0], moving: false, invuln: 2, stun: 0, loaded: null };

    const speedUp = 0.85 + 0.45 * (1 - Math.exp(-(level - 1) / 12));
    alienRoster(level, n, rng).forEach((type, i) => {
      const a = {
        id: i, type, ...spawns[i], from: spawns[i], to: spawns[i], dir: rng.pick(DIRS),
        speed: ALIENS[type].speed * band.speed * speedUp, hp: ALIENS[type].hp,
        stun: 0, scored: false, shieldT: 0,
      };
      this.aliens.push(a);
      const other = i > 0 && rng.chance(0.3) ? this.aliens[rng.int(0, i - 1)] : null;
      this.assign(a, other?.q.answer);
    });
  }

  get emit() { return this.run.emit; }
  get stats() { return this.run.stats; }

  assign(alien, sameAs) {
    const avoid = this.aliens.filter((a) => a.q).map((a) => a.q.text);
    const src = this.run.source;
    const q = sameAs === undefined ? src.next(avoid) : src.sameAnswer(sameAs, avoid);
    alien.q = { ...q, seen: 0, options: this.run.band.answer === 'choice' ? makeOptions(q, this.run.band.options, this.run.rng) : null };
  }

  // ---------- Puntería y respuestas ----------

  aim(alien) {
    if (this.state !== 'play' || !alien || this.lock > 0 || !this.aliens.includes(alien)) return;
    if (this.target !== alien) this.emit('aim', alien);
    this.target = alien;
    this.slow = this.slowBudget;
  }

  /** Apunta al más cercano o, si ya hay objetivo, al siguiente. */
  aimNext() {
    const list = [...this.aliens].sort((a, b) => dist(a, this.player) - dist(b, this.player));
    if (!list.length) return;
    this.aim(list[(list.indexOf(this.target) + 1) % list.length]);
  }

  clearAim() { this.target = null; this.slow = 0; }

  answer(value) {
    const a = this.target;
    if (!a || this.state !== 'play') return;
    const ok = value === a.q.answer, { score, band } = this.run;
    this.run.source.report(a.q.op, ok, a.q.seen);
    if (ok) {
      this.player.loaded = { value, op: a.q.op };
      // Cada operación puntúa una sola vez, aunque la bomba falle y haya que repetirla.
      const pts = a.scored ? 0 : score.correct({ op: a.q.op, seconds: a.q.seen, typed: band.answer === 'typed' });
      a.scored = true;
      this.emit('correct', { q: a.q, points: pts, x: this.player.x, y: this.player.y });
    } else {
      score.fail();
      const old = a.q;
      this.assign(a);
      this.lock = 0.7;
      this.emit('wrong', { q: old, x: a.x, y: a.y });
    }
    this.clearAim();
  }

  // ---------- Bombas ----------

  bombAt(x, y) { return this.bombs.find((b) => Math.round(b.x) === x && Math.round(b.y) === y); }

  placeBomb() {
    const p = this.player;
    if (this.state !== 'play' || p.stun > 0) return false;
    const c = cell(p);
    if (this.bombs.length >= this.stats.bombs || this.bombAt(c.x, c.y)) { this.emit('denied'); return false; }
    const remote = this.stats.detonator;
    this.bombs.push({ ...c, fuse: remote ? BOMB.remoteFuse : BOMB.fuse, remote, range: this.stats.range, value: p.loaded?.value ?? null, op: p.loaded?.op, slide: null });
    p.loaded = null;
    this.emit('place', c);
    return true;
  }

  detonate() {
    const b = this.bombs.find((b) => b.remote);
    if (b && this.state === 'play') b.fuse = 0;
  }

  /** Casillas que alcanzará una bomba tal como está la arena ahora. */
  blastCells(bomb) {
    const { x, y } = cell(bomb), out = [{ x, y }];
    for (const [dx, dy] of DIRS) for (let k = 1; k <= bomb.range; k++) {
      const c = { x: x + dx * k, y: y + dy * k };
      if (this.arena.get(c.x, c.y) === WALL) break;
      out.push(c);
      if (this.arena.isBreakable(c.x, c.y)) break;
    }
    return out;
  }

  explode(bomb) {
    this.bombs.splice(this.bombs.indexOf(bomb), 1);
    const cells = this.blastCells(bomb), { arena, run } = this;
    this.items = this.items.filter((it) => {
      const burnt = cells.some((c) => c.x === it.x && c.y === it.y);
      if (burnt) this.emit('itemLost', it);
      return !burnt;
    });
    this.flames.push({ cells, set: new Set(cells.map((c) => arena.idx(c.x, c.y))), t: BOMB.flame, value: bomb.value, hit: new Set(), kills: 0 });
    this.emit('explode', { cells, value: bomb.value, x: Math.round(bomb.x), y: Math.round(bomb.y) });
    for (const c of cells) if (arena.isBreakable(c.x, c.y)) {
      const i = arena.idx(c.x, c.y), chest = arena.cells[i] === CHEST;
      arena.cells[i] = FLOOR;
      run.score.add(POINTS.brick);
      this.emit('brick', { ...c, chest });
      if (arena.hidden.has(i)) { this.items.push({ ...c, type: arena.hidden.get(i), age: 0 }); arena.hidden.delete(i); }
    }
  }

  kick(bomb, [dx, dy]) {
    const c = cell(bomb);
    if (bomb.slide || !this.bombCanEnter(c.x + dx, c.y + dy)) return false;
    bomb.slide = [dx, dy];
    this.emit('kick', c);
    return true;
  }
  bombCanEnter(x, y) {
    return this.arena.get(x, y) === FLOOR && !this.bombAt(x, y)
      && !this.aliens.some((a) => Math.round(a.x) === x && Math.round(a.y) === y);
  }

  // ---------- Bucle ----------

  update(real, input) {
    if (this.state === 'ready') { if ((this.stateT -= real) <= 0) this.state = 'play'; this.clock += real; return; }
    if (this.state === 'dying') { if ((this.stateT -= real) <= 0) this.respawn(); return; }
    if (this.state === 'cleared') { if ((this.stateT -= real) <= 0) { this.state = 'done'; this.run.completeLevel({ seconds: Math.ceil(Math.max(0, this.time)) }); } return; }
    if (this.state !== 'play') return;

    const { slow } = this.run.band;
    this.lock = Math.max(0, this.lock - real);
    let dt = real;
    if (this.target) {
      this.target.q.seen += real;
      if (this.slow > 0) { this.slow -= real; this.slowBudget = Math.max(0, this.slow); dt = real * slow.factor; }
    } else this.slowBudget = Math.min(slow.seconds, this.slowBudget + real * 0.8);
    this.slowed = dt < real;

    this.clock += dt;
    this.time -= dt;
    if (this.time <= 0 && !this.hurry) { this.hurry = true; this.emit('hurry'); }
    this.freeze = Math.max(0, this.freeze - dt);

    this.updatePlayer(dt, real, input);
    this.updateBombs(dt);
    this.updateAliens(dt);
    this.updateFlames(dt);
    if (this.state === 'play') this.collide();
    if (!this.aliens.length && this.state === 'play') { this.state = 'cleared'; this.stateT = 1.1; this.clearAim(); this.emit('cleared'); }
  }

  updatePlayer(dt, real, input) {
    const p = this.player;
    p.invuln = Math.max(0, p.invuln - real);
    p.stun = Math.max(0, p.stun - real);
    const [dx, dy] = p.stun > 0 ? [0, 0] : [input.dx, input.dy];
    p.moving = !!(dx || dy);
    if (p.moving) {
      p.dir = [dx, dy];
      const c = cell(p), ahead = this.bombAt(c.x + dx, c.y + dy);
      if (ahead && this.stats.glove && dist(p, ahead) < 1.1) this.kick(ahead, [dx, dy]);
      moveOnGrid(p, dx, dy, (PLAYER.speed + PLAYER.bootSpeed * this.stats.boots) * dt,
        (x, y) => this.arena.get(x, y) !== FLOOR || (!!this.bombAt(x, y) && !(x === c.x && y === c.y)));
    }
    const c = cell(p);
    const it = this.items.find((i) => i.x === c.x && i.y === c.y && dist(i, p) < 0.55);
    if (it) { this.items.splice(this.items.indexOf(it), 1); this.collect(it); }
  }

  collect(it) {
    const s = this.stats, { run } = this;
    let pts = POINTS.item, note = null;
    const up = (key) => { if (s[key] < PLAYER.max[key]) s[key]++; else note = 'max'; };
    switch (it.type) {
      case 'bomba': up('bombs'); break;
      case 'alcance': up('range'); break;
      case 'botas': up('boots'); break;
      case 'guante': s.glove = true; break;
      case 'detonador': s.detonator = true; break;
      case 'congelar': this.freeze = FREEZE_TIME; break;
      case 'escudo': if (s.shield) { pts += POINTS.spareShield; note = 'puntos'; } else s.shield = true; break;
      case 'corazon': if (!run.gainHeart()) { pts += POINTS.spareHeart; note = 'puntos'; } break;
    }
    run.score.add(pts);
    this.emit('pickup', { ...it, points: pts, note });
  }

  updateBombs(dt) {
    for (const b of [...this.bombs]) {
      if (!this.bombs.includes(b)) continue;
      if (b.slide) {
        const [dx, dy] = b.slide;
        let left = BOMB.slide * dt;
        while (left > 0 && b.slide) {
          const along = dx ? (Math.round(b.x) - b.x) * dx : (Math.round(b.y) - b.y) * dy;
          const c = cell(b);
          if (along > 1e-6) { const m = Math.min(left, along); b.x += dx * m; b.y += dy * m; left -= m; continue; }
          if (!this.bombCanEnter(c.x + dx, c.y + dy)) { b.x = c.x; b.y = c.y; b.slide = null; break; }
          const m = Math.min(left, 1 + along);
          b.x += dx * m; b.y += dy * m; left -= m;
        }
      }
      b.fuse -= dt;
      if (b.fuse <= 0) this.explode(b);
    }
  }

  updateFlames(dt) {
    for (const f of this.flames) {
      f.t -= dt;
      for (const b of this.bombs) if (f.set.has(this.arena.idx(Math.round(b.x), Math.round(b.y)))) b.fuse = Math.min(b.fuse, 0.08);
      for (const a of [...this.aliens]) {
        const c = cell(a);
        if (f.hit.has(a.id) || !f.set.has(this.arena.idx(c.x, c.y))) continue;
        f.hit.add(a.id);
        this.blastAlien(a, f);
      }
      const c = cell(this.player);
      if (f.set.has(this.arena.idx(c.x, c.y))) this.hurt('bomba');
    }
    this.flames = this.flames.filter((f) => f.t > 0);
  }

  blastAlien(a, flame) {
    if (flame.value === null) {
      a.stun = ALIEN_STUN;
      this.emit('stunAlien', a);
    } else if (flame.value !== a.q.answer) {
      a.shieldT = 0.8;
      this.emit('numberShield', a);
    } else if (--a.hp > 0) {
      a.scored = false;
      if (this.target === a) this.clearAim();
      this.assign(a);
      this.emit('crack', a);
    } else {
      this.aliens.splice(this.aliens.indexOf(a), 1);
      if (this.target === a) this.clearAim();
      this.run.score.add(POINTS.alien);
      this.emit('kill', { x: a.x, y: a.y, type: a.type, combo: ++flame.kills });
    }
  }

  // ---------- Alienígenas ----------

  updateAliens(dt) {
    for (const a of this.aliens) {
      a.shieldT = Math.max(0, a.shieldT - dt);
      if (this.freeze > 0) continue;
      if (a.stun > 0) { a.stun -= dt; continue; }
      let left = a.speed * dt * (this.hurry ? HURRY_FACTOR : 1) * (this.isScared(a) ? SCARED_SPEED : 1);
      for (let guard = 0; left > 1e-6 && guard < 4; guard++) {
        const d = Math.abs(a.to.x - a.x) + Math.abs(a.to.y - a.y);
        if (d < 1e-6) {
          a.x = a.to.x; a.y = a.to.y; a.from = a.to;
          if (!this.think(a)) break;
          continue;
        }
        // Una bomba puesta en su camino le hace dar la vuelta.
        if (a.from !== a.to && this.bombAt(a.to.x, a.to.y) && Math.abs(a.x - a.from.x) + Math.abs(a.y - a.from.y) < 0.45) a.to = a.from;
        const m = Math.min(left, d);
        a.x += Math.sign(a.to.x - a.x) * Math.min(m, Math.abs(a.to.x - a.x));
        a.y += Math.sign(a.to.y - a.y) * Math.min(m, Math.abs(a.to.y - a.y));
        left -= m;
      }
    }
  }

  canWalk(a, x, y) {
    const c = this.arena.get(x, y);
    return (c === FLOOR || (a.type === 'azul' && c !== WALL)) && !this.bombAt(x, y);
  }

  /** Números en juego: el de la bomba que llevas y los de las que has puesto. */
  get liveValues() {
    const out = this.bombs.filter((b) => b.value !== null).map((b) => b.value);
    if (this.player.loaded) out.push(this.player.loaded.value);
    return out;
  }

  isScared(a) { return this.liveValues.includes(a.q.answer); }

  /** Quien no tiene el resultado de tu bomba va a por ti; quien lo tiene, deambula. */
  chaseChance(a) {
    const live = this.liveValues;
    const base = !live.length ? ALIENS[a.type].chase * aggression(this.run.level) : live.includes(a.q.answer) ? 0 : chaseWhenLoaded(this.run.level);
    return base * this.run.band.chase;
  }

  /** Decide la siguiente casilla. Devuelve false si está encerrado. */
  think(a) {
    const { rng } = this.run, p = cell(this.player);
    if (a.type === 'naranja') {
      for (const d of DIRS) {
        const b = this.bombAt(a.x + d[0], a.y + d[1]);
        // Solo la patea si no la aleja del jugador.
        if (b && (p.x - a.x) * d[0] + (p.y - a.y) * d[1] >= 0 && this.kick(b, d)) break;
      }
    }
    const open = DIRS.filter(([dx, dy]) => this.canWalk(a, a.x + dx, a.y + dy));
    if (!open.length) return false;
    const forward = open.find((d) => d[0] === a.dir[0] && d[1] === a.dir[1]);
    const noBack = open.filter((d) => !(d[0] === -a.dir[0] && d[1] === -a.dir[1]));
    let dir = null;
    if (rng.chance(this.chaseChance(a))) {
      // Por el camino más corto; si está tapado por bloques, se acerca lo que puede.
      const blocked = (x, y) => !!this.bombAt(x, y) && !(x === p.x && y === p.y);
      for (const passBricks of a.type === 'azul' ? [true] : [false, true]) {
        const dmap = this.arena.distances(p, { passBricks, blocked });
        const near = open.map((d) => [dmap[this.arena.idx(a.x + d[0], a.y + d[1])], d]).filter(([n]) => n >= 0).sort((x, y) => x[0] - y[0]);
        if (near.length) { dir = near[0][1]; break; }
      }
    }
    const turn = a.type === 'amarillo' ? 0.5 : 0.22;
    if (!dir) dir = forward && !rng.chance(turn) ? forward : rng.pick(noBack.length ? noBack : open);
    a.dir = dir;
    a.to = { x: a.x + dir[0], y: a.y + dir[1] };
    return true;
  }

  // ---------- Daño ----------

  collide() {
    if (this.freeze > 0) return;
    if (this.aliens.some((a) => a.stun <= 0 && dist(a, this.player) < 0.55)) this.hurt('toque');
  }

  hurt(cause) {
    if (this.state !== 'play' || this.player.invuln > 0) return;
    const result = this.run.takeHit(this.player, cause);
    if (result === 'heart' || result === 'over') { this.state = 'dying'; this.stateT = 1.2; this.clearAim(); }
  }

  respawn() {
    if (this.run.hearts <= 0) { this.state = 'done'; this.run.finish('vidas'); return; }
    const { arena, run } = this, p = this.player;
    Object.assign(p, arena.entry, { loaded: null, stun: 0, invuln: PLAYER.invulnerable, moving: false });
    this.bombs = [];
    this.flames = [];
    this.freeze = 0;
    // Los restantes se recolocan lejos de la entrada.
    const d = arena.distances(arena.entry, { passBricks: true });
    const free = [];
    arena.cells.forEach((c, i) => { if (c === FLOOR && d[i] >= 6) free.push({ x: i % arena.cols, y: Math.floor(i / arena.cols) }); });
    const spots = run.rng.shuffle(free);
    for (const a of this.aliens) {
      const s = spots.pop();
      if (s) Object.assign(a, s, { from: s, to: s });
      a.stun = 0;
    }
    this.state = 'ready';
    this.stateT = 0.8;
    this.emit('respawn', p);
  }
}

/** Movimiento libre sobre la cuadrícula, con ayuda para doblar esquinas. */
export function moveOnGrid(e, dx, dy, amount, blocked) {
  const [m, s, d] = dx ? ['x', 'y', dx] : ['y', 'x', dy];
  const at = (main, side) => (dx ? blocked(main, side) : blocked(side, main));
  const main = Math.round(e[m]), side = Math.round(e[s]);
  const off = e[s] - side, along = (e[m] - main) * d;
  const wall = at(main + d, side);
  if (wall && along >= -1e-6) {
    // Tapado: si va descentrado y al lado hay paso, se desliza hacia él.
    const s2 = side + Math.sign(off);
    if (Math.abs(off) > 0.12 && !at(main + d, s2) && !at(main, s2)) e[s] += Math.sign(off) * Math.min(amount, 1 - Math.abs(off));
    else if (Math.abs(off) > 1e-6) e[s] -= Math.sign(off) * Math.min(amount, Math.abs(off));
    return;
  }
  if (Math.abs(off) > 1e-6) {
    const k = Math.min(amount, Math.abs(off));
    e[s] -= Math.sign(off) * k;
    amount -= k;
  }
  e[m] += d * (wall ? Math.min(amount, -along) : amount);
}
