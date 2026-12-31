import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../js/core/rng.js';
import { OPS, opsForBand, makeQuestion, makeOptions, multiplicationErrors } from '../js/math/operations.js';
import { BANDS, bandForAge } from '../js/config.js';
import { Score } from '../js/game/score.js';

// Recalcula la respuesta a partir del texto, sin usar el generador.
function solve({ op, text, answer }) {
  const nums = (text.match(/\d+/g) || []).map(Number);
  const js = (s) => Function(`return ${s.replaceAll('−', '-').replaceAll('×', '*').replaceAll('÷', '/')}`)();
  switch (op) {
    case 'raiz': return Math.sqrt(nums[0]);
    case 'potencia': {
      const m = text.match(/^(\d+)(.+)$/), e = Number([...m[2]].map((c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)).join(''));
      return Number(m[1]) ** e;
    }
    case 'porcentaje': return (nums[0] * nums[1]) / 100;
    case 'fraccion': return (nums[0] * nums[2]) / nums[1];
    case 'doble': return nums[0] * { Doble: 2, Triple: 3, Mitad: 0.5, Cuarto: 0.25 }[text.split(' ')[0]];
    case 'area': return text.startsWith('Área') ? nums[0] * nums[1] : 2 * (nums[0] + nums[1]);
    case 'secuencia': {
      const [a, b, c] = nums, k = b - a;
      const valid = [];
      if (c - b === k) valid.push(c + k);
      if (b * b === a * c) valid.push((c * b) / a);
      if (c - b === 2 * k) valid.push(c + 3 * k);
      return valid.includes(answer) ? answer : NaN;
    }
    case 'conversion': {
      const m = text.match(/(\d+) (\S+) = \? (\S+)/);
      const u = { mm: 1, cm: 10, m: 1000, km: 1e6, g: 1, kg: 1000, mL: 1, L: 1000, s: 1, min: 60, h: 3600, días: 86400, semanas: 604800 };
      return (Number(m[1]) * u[m[2]]) / u[m[3]];
    }
    case 'ecuacion': {
      const [l, r] = text.split(' = ');
      return js(l.replace(/(\d+)x/, '$1*x').replace('x', `(${answer})`)) === Number(r) ? answer : NaN;
    }
    default:
      if (text.includes('?')) return nums[1] / nums[0];
      return js(text);
  }
}

test('todas las operaciones son exactas en todas las franjas y dificultades', () => {
  const rng = makeRng(7);
  BANDS.forEach((_, b) => {
    for (const op of opsForBand(b)) for (const d of [0, 0.3, 0.6, 1]) for (let i = 0; i < 400; i++) {
      const q = makeQuestion(op, b, d, rng);
      const info = `${op} franja ${b}: ${q.text} = ${q.answer}`;
      assert.ok(Number.isInteger(q.answer) && q.answer >= 0, info);
      assert.equal(solve(q), q.answer, info);
      for (const n of [3, 4, 5]) {
        const o = makeOptions(q, n, rng);
        assert.equal(new Set(o).size, n, info);
        assert.equal(o.filter((v) => v === q.answer).length, 1, info);
        assert.ok(o.every((v) => Number.isInteger(v) && v >= 0), info);
      }
    }
  });
});

test('7×8 ofrece los errores reales 54, 63 y 48', () => {
  assert.deepEqual(multiplicationErrors(7, 8).slice(0, 3), [54, 63, 48]);
});

test('las franjas cubren las edades y acaban en 16+', () => {
  assert.deepEqual([5, 6, 7, 10, 12, 13, 15, 16, 70].map((a) => bandForAge(a).id), ['5-6', '5-6', '7-8', '9-10', '11-12', '13-15', '13-15', '16+', '16+']);
  assert.ok(!opsForBand(0).includes('raiz') && opsForBand(5).length === Object.keys(OPS).length);
});

test('racha ×1 a ×5, cabreo, varios de golpe y cambio de operación', () => {
  const s = new Score({ mixed: true }), hit = (o) => s.alien({ op: 'suma', angry: false, combo: 1, ...o });
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(() => hit()), [100, 200, 300, 400, 500, 500]);
  assert.equal(hit({ angry: true, combo: 2 }), 650);
  assert.equal(hit({ op: 'multi' }), 525);
  s.fail(); assert.equal(s.multiplier, 1); assert.equal(s.bestStreak, 8);
});

test('falsos: distintos del correcto y más pegados cuanto más difícil', async () => {
  const { pickWrong } = await import('../js/math/operations.js');
  const rng = makeRng(5), mean = { cerca: 0, normal: 0, lejos: 0 };
  for (let i = 0; i < 600; i++) {
    const q = makeQuestion('multi', 2, 0.5, rng);
    for (const k of Object.keys(mean)) for (const v of pickWrong(q, 2, k, rng)) { assert.notEqual(v, q.answer); mean[k] += Math.abs(v - q.answer); }
  }
  assert.ok(mean.cerca < mean.normal && mean.normal < mean.lejos, JSON.stringify(mean));
});
