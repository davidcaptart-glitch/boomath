// Lógica de un nivel de arena. No conoce el dibujo ni el DOM: avisa con emit().
import { ALIENS, ALIEN_STUN, MONSTERS, ANGRY_TOP_SPEED, BOMB, FREEZE_TIME, HURRY_FACTOR, PLAYER, POINTS, ENDLESS, aggression, endless } from '../config.js';
import { generateArena, DIRS, FLOOR, WALL, CHEST } from './arena.js';
import { NumberField } from './numbers.js';

const cell = (e) => ({ x: Math.round(e.x), y: Math.round(e.y) });
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Monstruos del nivel: siempre par, con tope según el tamaño de la arena. */
export function monsterCount(level, difficulty, cells) {
  const pairs = Math.max(1, Math.round((2 + 5 * (1 - Math.exp(-(level - 1) / 35))) * difficulty.count));
  return 2 * Math.min(pairs, Math.floor(cells / 16));
}

export function alienRoster(level, n, rng) {
  const known = Object.entries(ALIENS).filter(([, a]) => level >= a.from);
  const debut = known.find(([, a]) => a.from === level);
  // Los tipos nuevos pesan más; el verde va quedando atrás.
  const weights = known.map(([k, a]) => [k, k === 'verde' ? Math.max(0.6, 4 - level * 0.25) : k === 'morado' ? 1 : 1.2 + a.from * 0.06]);
  return Array.from({ length: n }, (_, i) => (i === 0 && debut ? debut[0] : rng.weighted(weights)));
}

export const monsterRoster = (level, n, rng) => {
  const known = Object.entries(MONSTERS).filter(([, m]) => level >= m.from).map(([k, m]) => [k, m.weight]);
  return Array.from({ length: n }, () => rng.weighted(known));
};

export class ArenaLevel {
  kind = 'arena';

  constructor(run, { portrait = false } = {}) {
    this.run = run;
    const { rng, band, level, difficulty } = run;
    const { arena, spawns } = generateArena({ level, portrait, rng, aliens: (cells) => monsterCount(level, difficulty, cells) });
    const n = spawns.length;
    this.arena = arena;
    this.state = 'ready';
    this.stateT = 1.1;
    this.time = this.timeMax = Math.round((80 + n * 10) * band.time * difficulty.time * (1 - ENDLESS.time * endless(level)));
    this.hurry = false;
    this.clock = 0;
    this.bombs = [];
    this.flames = [];
    this.items = [];
    this.aliens = [];
    this.freeze = 0;
    this.player = { ...arena.entry, dir: [1, 0], moving: false, invuln: 2, stun: 0, nums: [], sel: -1 };

    const speedUp = 0.85 + 0.45 * (1 - Math.exp(-(level - 1) / 12)) + ENDLESS.speed * endless(level);
    const roster = [...alienRoster(level, n / 2, rng), ...monsterRoster(level, n / 2, rng)];
    roster.forEach((type, i) => {
      const plain = type in MONSTERS, kind = plain ? MONSTERS[type] : ALIENS[type];
      const a = {
        id: i, type, ...spawns[i], from: spawns[i], to: spawns[i], dir: rng.pick(DIRS),
        speed: kind.speed * band.speed * difficulty.speed * speedUp, hp: kind.hp ?? 1,
        stun: 0, shieldT: 0, angry: 0, q: null,
      };
      this.aliens.push(a);
      if (plain) return;
      const other = i > 0 && rng.chance(0.3) ? this.aliens[rng.int(0, i - 1)] : null;
      this.assign(a, other?.q.answer);
    });
    this.numbers = new NumberField(this);
    this.numbers.scatter();
  }

  get emit() { return this.run.emit; }
  get stats() { return this.run.stats; }

  assign(alien, sameAs) {
    const avoid = this.aliens.filter((a) => a.q).map((a) => a.q.text);
    const src = this.run.source;
    alien.q = sameAs === undefined ? src.next(avoid) : src.sameAnswer(sameAs, avoid);
  }

  /** Número que llevará la próxima bomba, o null. */
  get loaded() { const { nums, sel } = this.player; return nums[sel] ?? null; }

  /** Carga el número i; si ya estaba cargado lo guarda, para poner una bomba sin número. */
  select(i) {
    const p = this.player;
    if (this.state !== 'play') return;
    if (i >= 0 && p.nums[i] === undefined) return;
    p.sel = i < 0 || i === p.sel ? -1 : i;
    this.emit('select');
  }

  // ---------- Bombas ----------

  bombAt(x, y) { return this.bombs.find((b) => Math.round(b.x) === x && Math.round(b.y) === y); }

  placeBomb() {
    const p = this.player;
    if (this.state !== 'play' || p.stun > 0) return false;
    const c = cell(p);
    if (this.bombs.length >= this.stats.bombs || this.bombAt(c.x, c.y)) { this.emit('denied'); return false; }
    const remote = this.stats.detonator;
    this.bombs.push({ ...c, fuse: remote ? BOMB.remoteFuse : BOMB.fuse, remote, range: this.stats.range, value: this.loaded, slide: null });
    if (this.loaded !== null) { p.nums.splice(p.sel, 1); p.sel = -1; }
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
    this.flames.push({ cells, set: new Set(cells.map((c) => arena.idx(c.x, c.y))), t: BOMB.flame, value: bomb.value, hit: new Set(), kills: 0, right: 0, missed: 0 });
    this.emit('explode', { cells, value: bomb.value, x: Math.round(bomb.x), y: Math.round(bomb.y) });
    for (const c of cells) if (arena.isBreakable(c.x, c.y)) {
      const i = arena.idx(c.x, c.y), chest = arena.cells[i] === CHEST;
      arena.cells[i] = FLOOR;
      run.score.add(POINTS.brick);
      this.emit('brick', { ...c, chest });
      if (arena.hidden.has(i)) { this.items.push({ ...c, type: arena.hidden.get(i), age: 0 }); arena.hidden.delete(i); } else this.numbers.fromBrick(c.x, c.y);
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

    const dt = real;
    this.clock += dt;
    this.time -= dt;
    if (this.time <= 0 && !this.hurry) { this.hurry = true; this.emit('hurry'); }
    this.freeze = Math.max(0, this.freeze - dt);

    this.updatePlayer(dt, real, input);
    this.numbers.update(real);
    this.updateBombs(dt);
    this.updateAliens(dt);
    this.updateFlames(dt);
    if (this.state === 'play') this.collide();
    if (!this.aliens.length && this.state === 'play') { this.state = 'cleared'; this.stateT = 1.1; this.emit('cleared'); }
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
    for (const f of this.flames) if (f.t <= 0 && f.missed && !f.right) this.run.score.fail(); // el número no era de nadie
    this.flames = this.flames.filter((f) => f.t > 0);
  }

  blastAlien(a, flame) {
    const { run } = this;
    if (!a.q) {
      this.remove(a);
      this.emit('kill', { x: a.x, y: a.y, type: a.type, points: run.score.add(POINTS.monster), combo: 1 });
    } else if (flame.value === null) {
      a.stun = ALIEN_STUN;
      this.emit('stunAlien', a);
    } else if (flame.value !== a.q.answer) {
      flame.missed++;
      a.shieldT = 0.8;
      a.stun = 0;
      a.angry = 0;
      a.angry = run.difficulty.angry;
      run.source.report(a.q.op, false);
      this.emit('angry', a);
    } else {
      flame.right++;
      run.source.report(a.q.op, true, 4);
      if (--a.hp > 0) {
        run.score.hit(a.q.op);
        this.assign(a);
        this.numbers.ensure();
        this.numbers.decoys(a.q, 1);
        this.emit('crack', a);
        return;
      }
      this.remove(a);
      const points = run.score.alien({ op: a.q.op, angry: a.angry > 0, combo: ++flame.kills });
      this.emit('kill', { x: a.x, y: a.y, type: a.type, points, combo: flame.kills, angry: a.angry > 0 });
    }
  }
  remove(a) { this.aliens.splice(this.aliens.indexOf(a), 1); }

  // ---------- Alienígenas ----------

  updateAliens(dt) {
    for (const a of this.aliens) {
      a.shieldT = Math.max(0, a.shieldT - dt);
      if (this.freeze > 0) continue;
      if (a.angry > 0 && (a.angry -= dt) <= 0) { a.angry = 0; this.emit('calm', a); }
      if (a.stun > 0) { a.stun -= dt; continue; }
      const boost = (this.hurry ? HURRY_FACTOR : 1) * (a.angry > 0 ? this.run.difficulty.angrySpeed : 1);
      let left = (boost > 1 ? Math.max(a.speed, Math.min(a.speed * boost, ANGRY_TOP_SPEED)) : a.speed) * dt;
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

  /** Cabreado va siempre a por ti; en calma patrulla, salvo el rojo. Muy arriba, todos se animan un poco. */
  chaseChance(a) {
    const { level } = this.run;
    return a.angry > 0 ? 1 : Math.max((ALIENS[a.type]?.chase ?? 0) * aggression(level), a.q ? ENDLESS.chase * endless(level) : 0);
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
    if (this.aliens.some((a) => a.stun <= 0 && dist(a, this.player) < 0.48)) this.hurt('toque');
  }

  hurt(cause) {
    if (this.state !== 'play' || this.player.invuln > 0) return;
    const result = this.run.takeHit(this.player, cause);
    if (result === 'heart' || result === 'over') { this.state = 'dying'; this.stateT = 1.2; }
  }

  respawn() {
    if (this.run.hearts <= 0) { this.state = 'done'; this.run.finish('vidas'); return; }
    const { arena, run } = this, p = this.player;
    Object.assign(p, arena.entry, { nums: [], sel: -1, stun: 0, invuln: PLAYER.invulnerable, moving: false });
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
