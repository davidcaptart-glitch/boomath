// Panel inferior o lateral: números que lleva el jugador o, contra el jefe, las bombas.
// Vive fuera de la zona de juego, así nada tapa los números de la arena.
import { OPS } from '../math/operations.js';
import { CHOICE_KEYS } from '../core/input.js';
import { icon } from './icons.js';

export const solved = (q) => (q.op === 'ecuacion' ? `${q.text} → x = ${q.answer}` : q.text.includes('?') ? q.text.replace('?', q.answer) : `${q.text} = ${q.answer}`);

export class Panel {
  constructor(root) { this.root = root; this.key = ''; this.note = null; }

  reset() { this.key = ''; this.note = null; }

  /** Tras fallar contra el jefe se enseña un momento la solución. */
  showSolution(q) { this.note = { q, until: performance.now() + 2200 }; }

  render(run) {
    if (this.note && performance.now() > this.note.until) this.note = null;
    const s = run.stage, boss = s.kind === 'boss';
    const key = boss ? [run.level, s.q.text, !!this.note, s.canThrow].join('|') : [run.level, s.player.nums, s.player.sel].join('|');
    if (key === this.key) return;
    this.key = key;
    this.root.innerHTML = boss ? this.top(s.q) + this.bombs(s) : this.slots(run, s);
    this.fitText();
  }

  slots(run, s) {
    const { nums, sel } = s.player, n = run.band.carry;
    const tip = !nums.length ? 'Pisa un número azul para llevártelo.' : sel < 0 ? 'Toca un número para cargarlo en la bomba.' : 'Tócalo otra vez para poner una bomba sin número.';
    return `<div class="slots" style="--n:${n}">${Array.from({ length: n }, (_, i) => (nums[i] === undefined
      ? '<span class="slot empty" aria-hidden="true"></span>'
      : `<button type="button" tabindex="-1" class="btn slot" data-slot="${i}" data-fit aria-pressed="${i === sel}" aria-label="Número ${nums[i]}">${n > 1 ? `<kbd>${i + 1}</kbd>` : ''}${nums[i]}</button>`)).join('')}</div>
      <p class="tip">${tip}</p>
      <p class="hint">Flechas o WASD: moverte · Espacio: bomba · ${n > 1 ? '1, 2 y 3' : '1'}: cargar número · 0: sin número</p>`;
  }

  top(q) {
    if (this.note) return `<div class="q bad" data-fit><small>La respuesta era</small><span>${solved(this.note.q)}</span></div>`;
    return `<div class="q" data-fit style="--op:${OPS[q.op].color}">${q.text}${q.text.includes('?') || q.op === 'ecuacion' ? '' : ' = ?'}</div>`;
  }

  bombs(s) {
    const off = s.canThrow || s.state === 'ready' ? '' : 'disabled';
    return `<div class="bombs">${s.q.options.map((v, i) => `<button type="button" tabindex="-1" class="btn" data-option="${i}" ${off} aria-label="Lanzar bomba ${v}"><kbd>${CHOICE_KEYS[i]}</kbd>${icon('bomba', 26)}${v}</button>`).join('')}</div>
      <p class="hint">Esquiva con ← → y lanza la bomba correcta con el ratón o con Z X C V B.</p>`;
  }

  /** Encoge el texto largo hasta que quepa entero. */
  fitText() {
    for (const el of this.root.querySelectorAll('[data-fit]')) {
      el.style.fontSize = '';
      let size = parseFloat(getComputedStyle(el).fontSize);
      while (el.scrollWidth > el.clientWidth && size > 12) el.style.fontSize = `${--size}px`;
    }
  }
}
