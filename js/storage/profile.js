import { safeStorage } from './ranking.js';
import { OPS } from '../math/operations.js';
import { HEROES } from '../config.js';

const store = safeStorage();
const read = (k) => { try { return JSON.parse(store.getItem(k)); } catch { return null; } };
const write = (k, v) => { try { store.setItem(k, JSON.stringify(v)); } catch { /* sin espacio: se juega igual */ } };

export const temporaryStorage = !!store.temporary;
export function loadProfile() {
  const p = read('boomath.jugador.v1');
  if (!p || typeof p.name !== 'string' || !Number.isInteger(p.age) || !Array.isArray(p.ops)) return null;
  return { name: p.name, hero: Object.hasOwn(HEROES, p.hero) ? p.hero : 'nova', age: Math.min(16, Math.max(5, p.age)), ops: p.ops.filter((o) => Object.hasOwn(OPS, o)) };
}
export const saveProfile = (p) => write('boomath.jugador.v1', p);
export const forgetProfile = () => store.removeItem('boomath.jugador.v1');
export const loadSettings = () => ({ mute: false, tutorial: false, ...read('boomath.ajustes.v1') });
export const saveSettings = (s) => write('boomath.ajustes.v1', s);
