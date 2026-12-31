import { safeStorage } from './ranking.js';
import { OPS } from '../math/operations.js';
import { DIFFICULTIES, HEROES } from '../config.js';

const store = safeStorage();
const read = (k) => { try { return JSON.parse(store.getItem(k)); } catch { return null; } };
const write = (k, v) => { try { store.setItem(k, JSON.stringify(v)); } catch { /* sin espacio: se juega igual */ } };

export const temporaryStorage = !!store.temporary;
export function loadProfile() {
  const p = read('boomath.jugador.v1');
  if (!p || typeof p.name !== 'string' || !Number.isInteger(p.age) || !Array.isArray(p.ops)) return null;
  return { name: p.name, hero: Object.hasOwn(HEROES, p.hero) ? p.hero : 'nova', age: Math.min(16, Math.max(5, p.age)), difficulty: Object.hasOwn(DIFFICULTIES, p.difficulty) ? p.difficulty : 'medio', ops: p.ops.filter((o) => Object.hasOwn(OPS, o)) };
}
export const saveProfile = (p) => write('boomath.jugador.v1', p);
export const forgetProfile = () => store.removeItem('boomath.jugador.v1');
// mute: efectos. musicOn y music (0 a 10): música. Quien ya jugaba en silencio sigue en silencio.
export function loadSettings() {
  const s = { mute: false, tutorial: false, ...read('boomath.ajustes.v1') };
  s.musicOn = typeof s.musicOn === 'boolean' ? s.musicOn : !s.mute;
  s.music = Number.isInteger(s.music) ? Math.min(10, Math.max(0, s.music)) : 5;
  return s;
}
export const saveSettings = (s) => write('boomath.ajustes.v1', s);

// Última partida de cada apodo, para sugerir dificultad.
const LAST = 'boomath.progreso.v1', who = (name) => `@${name.trim().toLocaleLowerCase('es')}`;
const allLast = () => { const d = read(LAST); return d && typeof d === 'object' && !Array.isArray(d) ? d : {}; };
export const saveLast = (name, { band, difficulty, level }) => write(LAST, { ...allLast(), [who(name)]: { band, difficulty, level } });
export const loadLast = (name) => { const d = allLast(), k = who(name); return Object.hasOwn(d, k) ? d[k] : null; };

/** Sube si llegó al primer jefe, baja si cayó antes del nivel 3. Sin datos de esa edad, medio. */
export function suggestDifficulty(last, band) {
  const order = Object.keys(DIFFICULTIES), i = order.indexOf(last?.difficulty);
  if (i < 0 || last.band !== band) return 'medio';
  return order[Math.min(order.length - 1, Math.max(0, i + (last.level >= 5 ? 1 : last.level < 3 ? -1 : 0)))];
}
