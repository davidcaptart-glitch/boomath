// Generadores de preguntas. Cada uno recibe franja (0-5), dificultad (0-1) y azar,
// y devuelve texto, respuesta entera y errores plausibles ordenados por interés.

export const OPS = {
  suma: { name: 'Sumas', sym: '+', color: '#2f9e6e', from: 0 },
  resta: { name: 'Restas', sym: '−', color: '#e4572e', from: 0 },
  multi: { name: 'Multiplicaciones', sym: '×', color: '#2f6fd0', from: 0 },
  doble: { name: 'Doble y mitad', sym: '2×', color: '#b8570b', from: 0 },
  secuencia: { name: 'Secuencias', sym: '…', color: '#7a5bd0', from: 1 },
  divi: { name: 'Divisiones', sym: '÷', color: '#c2307a', from: 2 },
  fraccion: { name: 'Fracciones', sym: '½', color: '#14808c', from: 2 },
  area: { name: 'Área y perímetro', sym: '▭', color: '#6b7d1c', from: 2 },
  conversion: { name: 'Conversiones', sym: '⇄', color: '#5b6b86', from: 2 },
  porcentaje: { name: 'Porcentajes', sym: '%', color: '#a83a3a', from: 3 },
  potencia: { name: 'Potencias', sym: 'x²', color: '#8a3fb0', from: 3 },
  raiz: { name: 'Raíces', sym: '√', color: '#0f7a55', from: 4 },
  ecuacion: { name: 'Despejar x', sym: 'x', color: '#3949ab', from: 4 },
  combinada: { name: 'Combinadas', sym: '( )', color: '#8d5a2b', from: 4 },
};

export const opsForBand = (b) => Object.keys(OPS).filter((op) => OPS[op].from <= b);

/** Dificultad matemática de un nivel: sube rápido al principio y nunca deja de subir. */
export const difficultyForLevel = (level) => 1 - Math.exp(-(level - 1) / 10);

const lerp = (a, b, t) => Math.round(a + (b - a) * t);
const SUP = ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹', '¹⁰'];
const gcd = (a, b) => (b ? gcd(b, a % b) : a);

// Restar en cada columna el menor del mayor: el error clásico al olvidar la llevada.
function columnError(a, b) {
  let out = 0;
  for (let p = 1; p <= a; p *= 10) out += Math.abs((Math.floor(a / p) % 10) - (Math.floor(b / p) % 10)) * p;
  return out;
}

const GEN = {
  suma(b, d, r) {
    const lo = [1, 3, 10, 20, 30, 40][b];
    const hi = [lerp(4, 10, d), lerp(12, 70, d), lerp(50, 350, d), lerp(80, 700, d), lerp(140, 900, d), lerp(200, 999, d)][b];
    const x = r.int(lo, hi), y = r.int(lo, hi), s = x + y;
    return { text: `${x} + ${y}`, answer: s, wrong: b === 0 ? [s + 1, s - 1, s + 2, s - 2] : [s - 10, s + 10, s + 1, s - 1, s + 2] };
  },
  resta(b, d, r) {
    const hi = [lerp(6, 18, d), lerp(18, 95, d), lerp(60, 400, d), lerp(90, 800, d), lerp(150, 950, d), lerp(250, 1500, d)][b];
    const x = r.int([3, 8, 20, 40, 60, 80][b], hi);
    const y = r.int(b === 0 ? 1 : Math.max(1, Math.floor(x * 0.15)), b === 0 ? x : Math.floor(x * 0.9));
    const s = x - y;
    return { text: `${x} − ${y}`, answer: s, wrong: b === 0 ? [s + 1, s - 1, s + 2, s - 2] : [columnError(x, y), s + 10, s - 10, s + 1, s - 1, s + 2] };
  },
  multi(b, d, r) {
    let x, y;
    if (b === 0) { x = r.pick(d < 0.15 ? [2, 10] : [2, 5, 10]); y = r.int(1, lerp(5, 10, d)); }
    else if (b === 1) { x = r.pick(d < 0.1 ? [2, 5, 10] : d < 0.3 ? [2, 3, 4, 5, 10] : d < 0.5 ? [3, 4, 5, 6, 7] : [3, 4, 6, 7, 8, 9]); y = r.int(2, d < 0.1 ? 8 : 10); }
    else if (b === 2) { x = r.int(d > 0.4 ? 3 : 2, 10); y = r.int(d > 0.4 ? 4 : 2, 10); }
    else if (b < 5 && d < 0.55) { x = r.int(11, lerp(b === 3 ? 14 : 22, b === 3 ? 60 : 110, d)); y = r.int(3, 9); }
    else if (b === 3) { x = r.int(12, 49); y = r.int(3, 9); }
    else if (d > 0.45) { x = r.int(11, lerp(12, b === 4 ? 25 : 38, d)); y = r.int(11, b === 4 ? 15 : 19); }
    else { x = r.int(13, lerp(40, 150, d)); y = r.int(4, 9); }
    if (b < 4 && r.chance(0.5)) [x, y] = [y, x];
    const p = x * y;
    if (b === 2 && r.chance(0.3)) return { text: `${x} × ? = ${p}`, answer: y, wrong: [y + 1, y - 1, y + 2, y - 2] };
    return { text: `${x} × ${y}`, answer: p, wrong: multiplicationErrors(x, y) };
  },
  divi(b, d, r) {
    const v = r.int(2, [0, 0, 10, 12, 15, 19][b]);
    const q = r.int(2, [0, 0, 10, lerp(12, 25, d), lerp(16, 60, d), lerp(20, 90, d)][b]);
    return { text: `${v * q} ÷ ${v}`, answer: q, wrong: [q + 1, q - 1, q + 2, v, q + 10, q - 2] };
  },
  raiz(b, d, r) {
    const n = r.int(2 + Math.round(d * 4), b === 4 ? lerp(10, 20, d) : lerp(15, 40, d));
    return { text: `√${n * n}`, answer: n, wrong: [n + 1, n - 1, n + 2, n + 10, n - 2] };
  },
  potencia(b, d, r) {
    const kind = r.next();
    let n, e;
    if (kind < 0.55) { e = 2; n = r.int(2, [0, 0, 0, lerp(8, 15, d), lerp(12, 20, d), lerp(15, 32, d)][b]); }
    else if (kind < 0.8) { e = 3; n = r.int(2, [0, 0, 0, lerp(3, 5, d), lerp(4, 8, d), lerp(5, 11, d)][b]); }
    else if (kind < 0.92 || b < 4) { n = b < 4 && r.chance(0.5) ? 10 : 2; e = n === 10 ? r.int(2, 4) : r.int(3, [0, 0, 0, 5, 8, 10][b]); }
    else { n = 3; e = r.int(3, b === 4 ? 4 : 5); }
    const p = n ** e;
    return { text: `${n}${SUP[e]}`, answer: p, wrong: [n * e, (n + 1) ** e, (n - 1) ** e, p + n, p - n, n ** (e - 1)] };
  },
  porcentaje(b, d, r) {
    const p = r.pick(b === 3 ? (d < 0.25 ? [10, 50] : [10, 20, 25, 50]) : b === 4 ? [5, 10, 15, 20, 25, 30, 50, 75] : [5, 15, 20, 25, 30, 35, 40, 45, 60, 75, 80, 90]);
    const unit = 100 / gcd(p, 100);
    const n = unit * r.int(2, Math.max(4, Math.floor(lerp(120, b === 3 ? 300 : 700, d) / unit)));
    const a = (n * p) / 100;
    return { text: `${p}% de ${n}`, answer: a, wrong: [a * 2, a / 2, n - a, a + 10, a - 10, p, a + 5] };
  },
  fraccion(b, d, r) {
    const v = r.int(2, [0, 0, lerp(4, 6, d), 8, 9, 12][b]);
    const u = b === 2 && d < 0.5 ? 1 : r.int(1, v - 1);
    const k = r.int(2, [0, 0, 10, lerp(10, 20, d), lerp(12, 30, d), lerp(15, 45, d)][b]);
    const a = u * k;
    return { text: `${u}/${v} de ${v * k}`, answer: a, wrong: [k, v * k - a, a + k, a - k, a + 1, a - 1] };
  },
  doble(b, d, r) {
    const hi = [lerp(5, 10, d), lerp(15, 60, d), lerp(50, 200, d), lerp(90, 500, d), lerp(150, 900, d), lerp(250, 1500, d)][b];
    const n = r.int(b ? Math.ceil(hi / 6) : 1, hi);
    const kind = b === 0 && d < 0.15 ? 'Doble' : r.pick(b >= 4 ? ['Doble', 'Mitad', 'Triple', 'Cuarto'] : ['Doble', 'Mitad']);
    const [shown, a] = { Doble: [n, 2 * n], Mitad: [2 * n, n], Triple: [n, 3 * n], Cuarto: [4 * n, n] }[kind];
    return { text: `${kind} de ${shown}`, answer: a, wrong: b === 0 ? [a + 1, a - 1, a + 2] : [a + 10, a - 10, a + 1, a - 1, a + 2, shown] };
  },
  secuencia(b, d, r) {
    if (b >= 3 && r.chance(0.3)) {
      const m = b === 3 ? 2 : r.pick([2, 3]), s = r.int(1, b === 5 ? 9 : 5);
      const t = [s, s * m, s * m * m], a = s * m ** 3;
      return { text: `${t.join(', ')}, ?`, answer: a, wrong: [t[2] + (t[2] - t[1]), a + m, a - m, a + s] };
    }
    if (b >= 4 && r.chance(0.35)) {
      const s = r.int(1, 20), k = r.int(2, lerp(4, 9, d)); // la diferencia crece
      const t = [s, s + k, s + 3 * k], a = s + 6 * k;
      return { text: `${t.join(', ')}, ?`, answer: a, wrong: [t[2] + 2 * k, a + k, a - 1, a + 1] };
    }
    const k = b === 1 ? r.pick(d < 0.3 ? [2, 5, 10] : [2, 3, 4, 5, 10]) : r.int(3, [0, 0, lerp(8, 12, d), lerp(12, 25, d), 40, 60][b]);
    const s = r.int(1, [0, 20, 40, 80, 120, 200][b]);
    let t = [s, s + k, s + 2 * k, s + 3 * k];
    if (b >= 2 && r.chance(0.35)) t = t.reverse();
    return { text: `${t.slice(0, 3).join(', ')}, ?`, answer: t[3], wrong: [t[3] + 1, t[3] - 1, t[3] + k, t[3] - k, t[2] + 1] };
  },
  area(b, d, r) {
    const hi = [0, 0, lerp(6, 10, d), lerp(10, 15, d), lerp(12, 22, d), lerp(14, 32, d)][b];
    const x = r.int(2, hi), y = r.int(2, Math.min(hi, 12));
    const area = x * y, per = 2 * (x + y);
    return r.chance(0.5)
      ? { text: `Área ${x}×${y}`, answer: area, wrong: [per, x * (y + 1), x * (y - 1), area + 10, x + y] }
      : { text: `Perímetro ${x}×${y}`, answer: per, wrong: [x + y, area, per + 2, per - 2] };
  },
  conversion(b, d, r) {
    const units = [['m', 'cm', 100], ['cm', 'mm', 10], ['kg', 'g', 1000], ['km', 'm', 1000], ['h', 'min', 60], ['min', 's', 60]];
    if (b >= 3) units.push(['días', 'h', 24], ['L', 'mL', 1000], ['semanas', 'días', 7]);
    const [big, small, k] = r.pick(units);
    const n = r.int(2, k === 60 || k === 24 ? lerp(4, b < 4 ? 8 : 12, d) : [0, 0, 9, 15, 30, 60][b]);
    return b >= 3 && r.chance(0.5)
      ? { text: `${n * k} ${small} = ? ${big}`, answer: n, wrong: [n + 1, n - 1, n * 10, n + 2] }
      : { text: `${n} ${big} = ? ${small}`, answer: n * k, wrong: [n * k * 10, (n * k) / 10, n * 100, (n + 1) * k, (n - 1) * k] };
  },
  ecuacion(b, d, r) {
    const x = r.int(2, b === 4 ? lerp(9, 15, d) : lerp(12, 30, d));
    const k = r.int(2, b === 4 ? 7 : 12), c = r.int(1, lerp(10, 40, d));
    const kind = d < 0.12 && b === 4 ? r.int(0, 1) : r.int(1, 4);
    const text = [
      `x + ${c} = ${x + c}`, `${k}x = ${k * x}`, `${k}x + ${c} = ${k * x + c}`,
      `${k}x − ${c} = ${k * x - c}`, `x − ${c} = ${x - c}`,
    ][kind];
    if ((kind === 3 && k * x < c) || (kind === 4 && x < c)) return { text: `x + ${c} = ${x + c}`, answer: x, wrong: [x + 2 * c, x + 1, x - 1, c] };
    return { text, answer: x, wrong: [x + 1, x - 1, x + 2, x + k, x + c, x - 2] };
  },
  combinada(b, d, r) {
    const hi = b === 4 ? lerp(6, 10, d) : lerp(9, 15, d);
    const x = r.int(2, hi * 2), y = r.int(2, hi), z = r.int(2, 9);
    switch (r.int(0, d < 0.2 ? 1 : 3)) {
      case 0: return { text: `${x} + ${y} × ${z}`, answer: x + y * z, wrong: [(x + y) * z, x + y + z, x + y * (z + 1), x + y * z + 10] };
      case 1: return { text: `(${x} + ${y}) × ${z}`, answer: (x + y) * z, wrong: [x + y * z, (x + y) * (z + 1), (x + y) * (z - 1), x * z + y] };
      case 2: { const t = y * z + x; return { text: `${t} − ${y} × ${z}`, answer: x, wrong: [x + y, x + z, x + 10, x + 1, x - 1] }; }
      default: return { text: `${x} + ${y * z} ÷ ${z}`, answer: x + y, wrong: [x + y + 1, x + y - 1, x + z, x + y + 10] };
    }
  },
};

/** Errores reales de tablas: la fila o columna de al lado, o ambas (7×8 → 54, 63, 48). */
export const multiplicationErrors = (x, y) => [
  (x - 1) * (y + 1), x * (y + 1), (x - 1) * y, x * (y - 1), (x + 1) * y, x * y + 10, x * y - 10,
];

export function makeQuestion(op, bandIndex, difficulty, rng) {
  const q = GEN[op](bandIndex, difficulty, rng);
  return { op, text: q.text, answer: q.answer, wrong: cleanWrong(q.answer, q.wrong) };
}

function cleanWrong(answer, candidates) {
  const limit = Math.max(answer * 3, answer + 12);
  const ok = (n) => Number.isInteger(n) && n >= 0 && n !== answer && n <= limit;
  const out = [...new Set(candidates.filter(ok))];
  for (let k = 1; out.length < 6; k++) for (const n of [answer + k, answer - k]) if (ok(n) && !out.includes(n)) out.push(n);
  return out;
}

/** n errores plausibles. spread: 'cerca' (pegados al correcto), 'normal' o 'lejos'. */
export function pickWrong(question, n, spread, rng) {
  const { answer, wrong } = question, gap = (v) => Math.abs(v - answer);
  const list = spread === 'normal' ? wrong : [...wrong].sort((a, b) => (spread === 'cerca' ? gap(a) - gap(b) : gap(b) - gap(a)));
  return rng.shuffle(list.slice(0, Math.max(n, 4))).slice(0, n);
}

/** Opciones barajadas: la correcta y n-1 errores. */
export const makeOptions = (question, n, rng, spread = 'normal') => rng.shuffle([question.answer, ...pickWrong(question, n - 1, spread, rng)]);
