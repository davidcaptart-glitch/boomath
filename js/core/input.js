// Teclado y joystick virtual. Expone una dirección (dx, dy) y llama a las acciones.
const DIR_KEYS = { ArrowRight: [1, 0], KeyD: [1, 0], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowDown: [0, 1], KeyS: [0, 1], ArrowUp: [0, -1], KeyW: [0, -1] };
export const CHOICE_KEYS = ['Z', 'X', 'C', 'V', 'B'];

export class Input {
  /** actions: bomb, detonate, aimNext, digit(n), erase, submit, option(i), pause. active(): si se está jugando. */
  constructor({ joystick, knob, actions, active }) {
    this.keys = [];
    this.stick = null;
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || !active()) return;
      if (DIR_KEYS[e.code]) { if (!this.keys.includes(e.code)) this.keys.push(e.code); e.preventDefault(); return; }
      const digit = /^(?:Digit|Numpad)(\d)$/.exec(e.code);
      const choice = CHOICE_KEYS.findIndex((k) => e.code === `Key${k}`);
      let run = null;
      if (e.code === 'Space') run = actions.bomb;
      else if (digit) run = () => actions.digit(Number(digit[1]));
      else if (choice >= 0) run = () => actions.option(choice);
      else if (e.code === 'Backspace' || e.code === 'Delete') run = actions.erase;
      else if (e.code === 'Enter' || e.code === 'NumpadEnter') run = actions.submit;
      else if (e.code === 'Tab' || e.code === 'KeyQ') run = actions.aimNext;
      else if (e.code === 'KeyE') run = actions.detonate;
      else if (e.code === 'Escape' || e.code === 'KeyP') run = actions.pause;
      if (!run) return;
      e.preventDefault();
      if (!e.repeat || e.code === 'Backspace') run();
    });
    addEventListener('keyup', (e) => { this.keys = this.keys.filter((k) => k !== e.code); });
    addEventListener('blur', () => this.reset());

    let id = null, center = null;
    const move = (e) => {
      const dx = e.clientX - center.x, dy = e.clientY - center.y, d = Math.hypot(dx, dy), max = center.r * 0.62;
      const k = d > max ? max / d : 1;
      knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
      if (d < center.r * 0.22) { this.stick = null; return; }
      // Se conserva el eje actual salvo que el otro domine con claridad: evita temblores.
      const wasX = this.stick && this.stick[0] !== 0, bias = this.stick ? 1.25 : 1;
      const horizontal = wasX ? Math.abs(dx) * bias > Math.abs(dy) : Math.abs(dx) > Math.abs(dy) * bias;
      this.stick = horizontal ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
    };
    joystick.addEventListener('pointerdown', (e) => {
      if (id !== null) return;
      id = e.pointerId;
      try { joystick.setPointerCapture(id); } catch { /* puntero ya liberado */ }
      const r = joystick.getBoundingClientRect();
      center = { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 };
      move(e);
      e.preventDefault();
    });
    joystick.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); });
    this.release = () => { id = null; this.stick = null; knob.style.transform = ''; };
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) joystick.addEventListener(t, (e) => { if (e.pointerId === id) this.release(); });
  }

  reset() { this.keys = []; this.release(); }

  get direction() {
    const [dx, dy] = this.stick || DIR_KEYS[this.keys[this.keys.length - 1]] || [0, 0];
    return { dx, dy };
  }
}
