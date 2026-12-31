// Generación de la arena. Coordenadas en casillas; índice = y * cols + x.
import { ITEMS, CHEST_SHIELD_CHANCE } from '../config.js';

export const FLOOR = 0, WALL = 1, BRICK = 2, CHEST = 3;
export const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export class Arena {
  constructor(cols, rows) {
    this.cols = cols;
    this.rows = rows;
    this.cells = new Uint8Array(cols * rows);
    this.hidden = new Map();
    this.entry = { x: 0, y: rows - 1 };
  }
  idx(x, y) { return y * this.cols + x; }
  inside(x, y) { return x >= 0 && y >= 0 && x < this.cols && y < this.rows; }
  get(x, y) { return this.inside(x, y) ? this.cells[this.idx(x, y)] : WALL; }
  set(x, y, v) { this.cells[this.idx(x, y)] = v; }
  isBreakable(x, y) { const c = this.get(x, y); return c === BRICK || c === CHEST; }

  /** Distancias desde una casilla. passBricks: contar los bloques como paso. */
  distances(from, { passBricks = false, blocked = () => false } = {}) {
    const dist = new Int16Array(this.cells.length).fill(-1);
    const queue = [from];
    dist[this.idx(from.x, from.y)] = 0;
    for (let i = 0; i < queue.length; i++) {
      const { x, y } = queue[i];
      for (const [dx, dy] of DIRS) {
        const nx = x + dx, ny = y + dy, c = this.get(nx, ny);
        if (c === WALL || (!passBricks && c !== FLOOR) || dist[this.idx(nx, ny)] !== -1 || blocked(nx, ny)) continue;
        dist[this.idx(nx, ny)] = dist[this.idx(x, y)] + 1;
        queue.push({ x: nx, y: ny });
      }
    }
    return dist;
  }
}

export function generateArena({ level, portrait, rng, aliens }) {
  const big = level >= 8;
  const arena = portrait ? new Arena(big ? 11 : 9, 11) : new Arena(11, big ? 11 : 9);
  const { cols, rows, entry } = arena;
  const wanted = aliens(cols * rows);

  // Trazados: se sortean en cada nivel; los dos últimos aparecen más adelante.
  const style = level === 1 ? 'clasica' : rng.pick(['clasica', 'claros', 'barreras', ...(level >= 6 ? ['patio', 'laberinto'] : [])]);
  const mid = [(cols - 1) / 2, (rows - 1) / 2];
  for (let y = 1; y < rows; y += 2) for (let x = 1; x < cols; x += 2) {
    if (style === 'claros' && !rng.chance(0.72)) continue;
    if (style === 'patio' && Math.abs(x - mid[0]) <= 2 && Math.abs(y - mid[1]) <= 2) continue;
    arena.set(x, y, WALL);
  }
  if (style === 'barreras' || style === 'laberinto') {
    for (let i = 0; i < (style === 'laberinto' ? 11 : 4); i++) {
      const x = 1 + 2 * rng.int(0, (cols - 3) / 2), y = 1 + 2 * rng.int(0, (rows - 5) / 2);
      if (arena.get(x, y + 1) !== FLOOR) continue;
      arena.set(x, y + 1, WALL);
      if (!connected(arena)) arena.set(x, y + 1, FLOOR);
    }
  }

  // Entrada despejada en L para poder esconderse de la primera bomba.
  const safe = new Set();
  for (let k = 0; k <= 3; k++) { safe.add(arena.idx(entry.x + k, entry.y)); safe.add(arena.idx(entry.x, entry.y - k)); }

  // Alienígenas lejos de la entrada, con sitio para moverse.
  const dist = arena.distances(entry, { passBricks: true });
  const far = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (dist[arena.idx(x, y)] >= 7) far.push({ x, y });
  const spawns = [];
  for (const c of rng.shuffle(far)) {
    if (spawns.length === wanted) break;
    if (spawns.every((s) => Math.abs(s.x - c.x) + Math.abs(s.y - c.y) >= 3)) spawns.push(c);
  }
  for (const c of rng.shuffle(far)) if (spawns.length < wanted && !spawns.includes(c)) spawns.push(c);
  for (const s of spawns) {
    safe.add(arena.idx(s.x, s.y));
    const near = rng.shuffle(DIRS).filter(([dx, dy]) => arena.get(s.x + dx, s.y + dy) === FLOOR);
    for (const [dx, dy] of near.slice(0, 2)) safe.add(arena.idx(s.x + dx, s.y + dy));
  }

  const density = Math.min(0.55, 0.36 + level * 0.012);
  const bricks = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const i = arena.idx(x, y);
    if (arena.cells[i] === FLOOR && !safe.has(i) && rng.chance(density)) { arena.cells[i] = BRICK; bricks.push(i); }
  }

  // Cantidad garantizada de mejoras por nivel; la rareza depende del nivel.
  const pool = Object.entries(ITEMS).filter(([, v]) => level >= v.from).map(([k, v]) => [k, v.weight]);
  const count = 3 + Math.min(3, Math.floor(level / 4));
  const spots = rng.shuffle(bricks);
  for (let i = 0; i < count && spots.length; i++) {
    arena.hidden.set(spots.pop(), i === 0 && level <= 3 ? rng.pick(['bomba', 'alcance']) : rng.weighted(pool));
  }
  const chests = level < 2 ? 0 : 1 + (rng.chance(0.35) ? 1 : 0);
  for (let i = 0; i < chests && spots.length; i++) {
    const c = spots.pop();
    arena.cells[c] = CHEST;
    arena.hidden.set(c, rng.chance(CHEST_SHIELD_CHANCE) ? 'escudo' : rng.weighted(pool));
  }
  return { arena, spawns };
}

function connected(arena) {
  const d = arena.distances(arena.entry, { passBricks: true });
  return arena.cells.every((c, i) => c === WALL || d[i] >= 0);
}
