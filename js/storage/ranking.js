// Ranking. El juego solo usa save(), list() y standing(); todas son asíncronas para
// que un ranking online pueda sustituir a LocalRanking sin tocar nada más.
//
// Entrada: { name, points, level, date }. Tablero: franja de edad + dificultad + operación (o mezcla).

export const boardKey = (band, difficulty, ops) => `${band}|${difficulty}|${ops.length === 1 ? ops[0] : 'mezcla'}`;

const KEY = 'boomath.ranking.v2', LIMIT = 100;
const same = (a, b) => a.toLocaleLowerCase('es') === b.toLocaleLowerCase('es');

export function safeStorage() {
  try {
    localStorage.setItem('boomath.test', '1');
    localStorage.removeItem('boomath.test');
    return localStorage;
  } catch {
    const m = new Map(); // navegación privada estricta: solo dura esta sesión
    return { temporary: true, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
  }
}

export class LocalRanking {
  constructor(storage = safeStorage()) { this.storage = storage; }

  read() {
    try { const d = JSON.parse(this.storage.getItem(KEY)); return d && typeof d === 'object' && !Array.isArray(d) ? d : {}; } catch { return {}; }
  }

  async list(board) {
    const rows = this.read()[board];
    return Array.isArray(rows) ? rows.filter((r) => r && typeof r.name === 'string' && Number.isFinite(r.points)) : [];
  }

  /** Guarda la mejor marca de cada apodo en su tablero. */
  async save(board, entry) {
    const rows = await this.list(board), old = rows.find((r) => same(r.name, entry.name));
    const improved = !old || entry.points > old.points;
    if (improved) {
      const next = rows.filter((r) => r !== old).concat({ ...entry, date: new Date().toISOString() });
      next.sort((a, b) => b.points - a.points);
      this.storage.setItem(KEY, JSON.stringify({ ...this.read(), [board]: next.slice(0, LIMIT) }));
    }
    return { improved, best: improved ? entry.points : old.points };
  }

  /** Puesto que ocuparía una puntuación y rival inmediatamente superior. */
  async standing(board, name, points) {
    const above = (await this.list(board)).filter((r) => !same(r.name, name) && r.points >= points);
    const rival = above[above.length - 1] || null;
    return { position: above.length + 1, rival, gap: rival ? rival.points - points + 1 : 0 };
  }
}
