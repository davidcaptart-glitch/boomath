import { BOSS, LIVES, PLAYER } from '../config.js';
import { icon } from './icons.js';

export const fmt = (n) => n.toLocaleString('es-ES', { useGrouping: 'always' });
export const clock = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.ceil(Math.max(0, s)) % 60).padStart(2, '0')}`;

export class Hud {
  constructor(root) { this.el = Object.fromEntries([...root.querySelectorAll('[id]')].map((e) => [e.id, e])); this.last = {}; }
  set(id, value, html = false) { if (this.last[id] === value) return; this.last[id] = value; this.el[id][html ? 'innerHTML' : 'textContent'] = value; }

  render(run) {
    const { stage: s, stats: k, score } = run, boss = s.kind === 'boss';
    const n = Math.max(LIVES.start, run.hearts);
    this.set('hearts', Array.from({ length: n }, (_, i) => icon(i < run.hearts ? 'corazon' : 'vacio', 24)).join(''), true);
    this.el.hearts.setAttribute('aria-label', `${run.hearts} vidas`);
    this.set('level', boss ? `Jefe ${s.number} · ${'■'.repeat(s.hp)}${'□'.repeat(s.maxHp - s.hp)}` : `Nivel ${run.level}`);
    this.set('streak', `Racha ×${score.multiplier}`);
    this.el.streak.classList.toggle('zero', score.streak < 2);
    this.set('score', fmt(score.points));
    const t = Math.ceil(Math.max(0, s.time));
    this.set('time', !boss && s.hurry ? '¡Rápido!' : clock(t));
    this.el.time.classList.toggle('low', boss ? t <= BOSS.warning : s.hurry || t <= 10);
    const g = [];
    if (k.shield) g.push(icon('escudo', 22, 'Escudo'));
    if (!boss) {
      g.push(`${icon('bomba', 20, 'Bombas')}${k.bombs}`, `${icon('alcance', 20, 'Alcance')}${k.range}`);
      if (k.glove) g.push(icon('guante', 20, 'Guante'));
      if (k.detonator) g.push(icon('detonador', 20, 'Detonador'));
    }
    if (k.boots > PLAYER.base.boots) g.push(`${icon('botas', 20, 'Botas')}${k.boots}`);
    this.set('gear', g.map((x) => `<span>${x}</span>`).join(''), true);
  }
}
