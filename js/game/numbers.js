// Losetas con resultados: el jugador las recoge al pisarlas y las usa en sus bombas.
// Garantiza que el resultado de cada alienígena vivo esté siempre en juego.
import { NUMBERS } from '../config.js';
import { FLOOR } from './arena.js';
import { pickWrong } from '../math/operations.js';

export class NumberField {
  constructor(stage) {
    this.stage = stage;
    this.tiles = [];
    this.max = Math.floor(stage.arena.cells.length / 8);
    this.checkT = 0;
    this.linger = 0;
    this.last = null; // casilla ya resuelta: hay que salir de ella para volver a coger
  }

  get answers() { return this.stage.aliens.filter((a) => a.q).map((a) => a.q.answer); }
  get inPlay() {
    const { player, bombs } = this.stage;
    return [...this.tiles.map((t) => t.value), ...player.nums, ...bombs.filter((b) => b.value !== null).map((b) => b.value)];
  }
  at(x, y) { return this.tiles.find((t) => t.x === x && t.y === y); }

  /** Casilla libre; prefiere las que se alcanzan andando y separadas de otros números. */
  freeCell(reachable) {
    const { arena, items, bombs, player, run } = this.stage, me = { x: Math.round(player.x), y: Math.round(player.y) };
    const dist = arena.distances(me), all = [];
    arena.cells.forEach((c, i) => {
      const x = i % arena.cols, y = Math.floor(i / arena.cols);
      if (c !== FLOOR || this.at(x, y) || items.some((t) => t.x === x && t.y === y) || bombs.some((b) => Math.round(b.x) === x && Math.round(b.y) === y)) return;
      if (Math.abs(x - me.x) + Math.abs(y - me.y) < 2) return;
      const gap = this.tiles.every((t) => Math.abs(t.x - x) + Math.abs(t.y - y) >= 2);
      all.push({ x, y, score: (gap ? 2 : 0) + (reachable && dist[i] >= 0 ? 4 : 0) + run.rng.next() });
    });
    return all.sort((a, b) => b.score - a.score)[0];
  }

  spawn(value, reachable) {
    if (this.tiles.length >= this.max) {
      const answers = this.answers, i = this.tiles.findIndex((t) => !answers.includes(t.value));
      if (i >= 0) this.tiles.splice(i, 1);
    }
    const c = this.freeCell(reachable);
    if (c) this.tiles.push({ x: c.x, y: c.y, value, age: 0 });
    return c;
  }

  /** Reparto inicial: todos los correctos más falsos nacidos de errores reales. */
  scatter() {
    const { run } = this.stage;
    [...new Set(this.answers)].forEach((v, i) => this.spawn(v, i === 0));
    for (const a of this.stage.aliens) if (a.q) this.decoys(a.q, run.difficulty.decoys);
    for (const t of this.tiles) t.age = 1; // ya visibles durante la cuenta atrás
  }

  decoys(q, n) {
    const { run } = this.stage;
    for (const v of pickWrong(q, 4, run.difficulty.spread, run.rng)) {
      if (n <= 0 || this.tiles.length >= this.max) return;
      if (!this.inPlay.includes(v)) { this.spawn(v, false); n--; }
    }
  }

  ensure() {
    const inPlay = this.inPlay;
    for (const v of new Set(this.answers)) if (!inPlay.includes(v)) { const c = this.spawn(v, true); if (c) this.stage.emit('numberBack', c); }
  }

  /** Al romper un bloque a veces aparece un número, cierto o falso. */
  fromBrick(x, y) {
    const { run, aliens } = this.stage, ops = aliens.filter((a) => a.q);
    if (!ops.length || this.tiles.length >= this.max || !run.rng.chance(NUMBERS.brickChance)) return;
    const { q } = run.rng.pick(ops);
    this.tiles.push({ x, y, value: run.rng.chance(0.5) ? q.answer : pickWrong(q, 1, run.difficulty.spread, run.rng)[0], age: 0 });
  }

  update(real) {
    const { stage } = this, p = stage.player, x = Math.round(p.x), y = Math.round(p.y), key = `${x},${y}`;
    for (const t of this.tiles) t.age += real;
    if ((this.checkT -= real) <= 0) { this.checkT = 0.25; this.ensure(); }
    if (this.last && this.last !== key) this.last = null;
    const tile = this.at(x, y);
    if (!tile || this.last || p.stun > 0 || Math.hypot(p.x - x, p.y - y) > 0.4) { this.linger = 0; return; }
    if (p.nums.length < stage.run.band.carry) {
      this.tiles.splice(this.tiles.indexOf(tile), 1);
      p.nums.push(tile.value);
      if (p.sel < 0) p.sel = p.nums.length - 1;
      stage.emit('grab', { x, y, value: tile.value });
      return;
    }
    // Lleno: pasar de largo no cambia nada; pararse encima intercambia el número.
    if (p.moving) { this.linger = 0; return; }
    if ((this.linger += real) < NUMBERS.swapTime) return;
    const i = Math.max(0, p.sel), old = p.nums[i];
    p.nums[i] = tile.value;
    tile.value = old;
    p.sel = i;
    this.last = key;
    this.linger = 0;
    stage.emit('grab', { x, y, value: p.nums[i], swap: true });
  }
}
