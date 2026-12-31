// Panel de respuesta. Vive fuera de la zona de juego, así nada tapa las respuestas.
import { OPS } from '../math/operations.js';
import { CHOICE_KEYS } from '../core/input.js';
import { icon } from './icons.js';

const kbd = (i) => `<kbd>${CHOICE_KEYS[i]}</kbd>`;
export const asked = (q) => q.text + (q.op === 'ecuacion' ? ' · x =' : q.text.includes('?') ? ' →' : ' =');
export const solved = (q) => (q.op === 'ecuacion' ? `${q.text} → x = ${q.answer}` : q.text.includes('?') ? q.text.replace('?', q.answer) : `${q.text} = ${q.answer}`);

export class Panel {
  constructor(root) { this.root = root; this.key = ''; this.buffer = ''; this.note = null; }

  reset() { this.key = ''; this.buffer = ''; this.note = null; }

  /** Tras un fallo se enseña un momento la solución. */
  showSolution(q) { this.note = { q, until: performance.now() + 2200 }; this.buffer = ''; }

  render(run) {
    if (this.note && performance.now() > this.note.until) this.note = null;
    const s = run.stage, q = s.kind === 'boss' ? s.q : s.target?.q;
    if (this.lastQ !== q) { this.lastQ = q; this.buffer = ''; if (q && s.kind === 'arena') this.note = null; }
    const loaded = s.player.loaded?.value;
    const key = [s.kind, run.level, q?.text, this.buffer, loaded, !!this.note, s.kind === 'boss' && s.canThrow].join('|');
    if (key !== this.key) {
      this.key = key;
      this.root.innerHTML = this.top(run, s, q, loaded) + (s.kind === 'boss' ? this.bombs(s) : run.band.answer === 'choice' ? this.options(q) : this.keypad());
      this.fitText();
    }
    const bar = this.root.querySelector('.slow');
    if (bar) bar.style.transform = `scaleX(${Math.max(0, s.slow / run.band.slow.seconds)})`;
  }

  top(run, s, q, loaded) {
    if (this.note) return `<div class="q bad" data-fit><small>La respuesta era</small><span>${solved(this.note.q)}</span></div>`;
    if (s.kind === 'boss') return `<div class="q" data-fit style="--op:${OPS[q.op].color}">${q.text}${q.text.includes('?') ? '' : q.op === 'ecuacion' ? '' : ' = ?'}</div>`;
    if (q) return `<div class="q" data-fit style="--op:${OPS[q.op].color}"><span>${asked(q)}</span><span class="in">${run.band.answer === 'typed' ? this.buffer || '&nbsp;' : '?'}</span><i class="slow"></i></div>`;
    if (loaded !== undefined) return `<div class="q loaded" data-fit>Bomba con ${loaded}</div>`;
    return `<div class="q msg">Toca un alienígena para resolver su operación</div>`;
  }

  keypad() {
    const key = (n, cls = '') => `<button type="button" tabindex="-1" class="btn ${cls}" data-digit="${n}">${n}</button>`;
    return `<div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => key(n)).join('')}<button type="button" tabindex="-1" class="btn del" data-act="erase" aria-label="Borrar">⌫</button>${key(0, 'zero')}<button type="button" tabindex="-1" class="btn ok" data-act="submit">OK</button></div>
      <p class="hint">Flechas o WASD: moverte · Espacio: bomba · Tab: cambiar de objetivo · Números e Intro: responder</p>`;
  }

  options(q) {
    if (!q) return `<div class="opts"><button type="button" tabindex="-1" class="btn aim" data-act="aimNext">${icon('diana', 30)} Apuntar al más cercano</button></div><p class="hint">Flechas o WASD: moverte · Espacio: bomba · Tab: apuntar</p>`;
    return `<div class="opts">${q.options.map((v, i) => `<button type="button" tabindex="-1" class="btn n" data-option="${i}">${kbd(i)}${v}</button>`).join('')}</div>`;
  }

  bombs(s) {
    const off = s.canThrow || s.state === 'ready' ? '' : 'disabled';
    return `<div class="bombs">${s.q.options.map((v, i) => `<button type="button" tabindex="-1" class="btn" data-option="${i}" ${off} aria-label="Lanzar bomba ${v}">${kbd(i)}${icon('bomba', 26)}${v}</button>`).join('')}</div>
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
