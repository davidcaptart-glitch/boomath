// Textos y tablas de los diálogos. Los apodos siempre pasan por esc().
import { BANDS, ITEMS } from '../config.js';
import { OPS } from '../math/operations.js';
import { icon } from './icons.js';
import { clock, fmt } from './hud.js';

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const opsLabel = (ops) => (ops.length === 1 ? OPS[ops[0]].name : 'Mezcla');

const NEW_ALIEN = {
  2: 'Rojo: te persigue sin descanso.', 4: 'Amarillo: muy rápido y cambia de dirección.', 6: 'Azul: atraviesa los bloques de madera.',
  8: 'Morado: aguanta dos bombas y cambia de operación tras la primera.', 11: 'Naranja: patea las bombas hacia ti.',
};

export const help = (first) => `
  <h2 id="dialogTitle">${first ? 'Tu primera misión' : 'Cómo jugar'}</h2>
  <ul class="help">
    <li>${icon('diana', 30)}<span><b>Toca un alienígena</b> y resuelve su operación. El tiempo irá más lento.</span></li>
    <li>${icon('bomba', 30)}<span>Si aciertas, tu bomba se carga con ese número. <b>Ponla cerca de él</b> y aléjate de las casillas rojas.</span></li>
    <li>${icon('alcance', 30)}<span>Los que tienen ese resultado tiemblan y van despacio: ¡cázalos! Los demás <b>irán a por ti</b>.</span></li>
    <li>${icon('escudo', 30)}<span>Rompe bloques y cofres para encontrar mejoras. Sin cargar, la bomba solo rompe y aturde.</span></li>
    <li>${icon('corazon', 30)}<span>Cada 5 niveles hay un jefe: lánzale la bomba correcta antes de que acabe el tiempo.</span></li>
  </ul>
  ${first ? '' : `<p class="note">Ordenador: flechas o WASD para moverte, Espacio para la bomba, Tab para apuntar, números e Intro para responder, E para detonar, P para pausar. Móvil y tableta: joystick, botón de bomba y toques.</p>
  <p class="note">Mejoras: ${Object.keys(ITEMS).map((k) => `${icon(k, 18)} ${{ bomba: 'bomba extra', alcance: 'más alcance', botas: 'velocidad', congelar: 'congelar', guante: 'empujar bombas', detonador: 'detonar a distancia', escudo: 'escudo', corazon: 'vida' }[k]}`).join(' · ')}</p>`}
  <button class="btn go" data-do="${first ? 'resume' : 'close'}">${first ? '¡A por ellos!' : 'Entendido'}</button>`;

export const pause = (mute) => `<h2 id="dialogTitle">Pausa</h2>
  <button class="btn go" data-do="resume">Seguir jugando</button>
  <button class="btn" data-do="mute">${mute ? 'Activar sonido' : 'Silenciar'}</button>
  <button class="btn" data-do="quit">Terminar partida</button>`;

export function levelDone(run, d) {
  const next = d.level + 1, line = (t, n) => (n ? `<li><span>${t}</span><b>+${fmt(n)}</b></li>` : '');
  const coming = next % 5 === 0
    ? `<b>Siguiente: ¡jefe ${next / 5}!</b><br>Esquiva sus ataques y lánzale la bomba con el resultado correcto. Si se acaba el tiempo, se acaba la partida.`
    : `<b>Siguiente: nivel ${next}</b>${NEW_ALIEN[next] ? `<br>Alienígena nuevo. ${NEW_ALIEN[next]}` : ''}`;
  return `<h2 id="dialogTitle">${d.boss ? '¡Jefe derrotado!' : `¡Nivel ${d.level} superado!`}</h2>
    <ul>${line('Nivel completado', d.parts.level)}${line(`Tiempo: ${d.seconds} s`, d.parts.time)}${line('Premio del jefe', d.parts.boss)}
      ${d.lifeUp ? '<li><span>Vida extra</span><b>+1</b></li>' : line('Vidas al máximo', d.parts.life)}</ul>
    <p class="big">${fmt(run.score.points)}</p>
    <p class="next">${d.boss ? `Viajas a otro planeta: <b>${esc(d.planet)}</b>.<br>` : ''}${coming}</p>
    <button class="btn go" data-do="next">Continuar</button>`;
}

export function gameOver(run, standing) {
  const { score, profile } = run, total = score.right + score.wrong;
  const why = { tiempo: '¡Se acabó el tiempo contra el jefe!', vidas: 'Te has quedado sin vidas.', fin: 'Partida terminada.' }[run.over];
  return `<h2 id="dialogTitle">Fin de la partida</h2><p>${why}</p>
    <p class="big">${fmt(score.points)}</p>
    <ul><li><span>Nivel alcanzado</span><b>${run.level}</b></li><li><span>Aciertos</span><b>${score.right} de ${total}</b></li><li><span>Mejor racha</span><b>${score.bestStreak}</b></li></ul>
    ${run.training ? '<p class="note">Era un entrenamiento: no cuenta para el ranking.</p><button class="btn go" data-do="again">Otra vez</button>' : `
    ${rivalLine(standing)}
    <form data-form="save"><label class="field" for="saveName">Tu apodo para el ranking</label>
      <input id="saveName" type="text" maxlength="16" value="${esc(profile.name)}" autocomplete="off" spellcheck="false">
      <p class="error" role="alert"></p><button class="btn go" style="width:100%">Guardar puntuación</button></form>
    <button class="btn" data-do="again">Jugar otra vez sin guardar</button>`}
    <button class="link" data-do="home">Volver al inicio</button>`;
}

export const rivalLine = ({ position, rival, gap }) => `<p class="rival">Puesto <b>${position}.º</b> ${rival
  ? `· Te faltan <b>${fmt(gap)}</b> puntos para superar a <b>${esc(rival.name)}</b>.` : '· ¡Eres quien va en cabeza!'}</p>`;

export function table(rows, me) {
  if (!rows.length) return '<p class="note">Aún no hay puntuaciones aquí. ¡La primera puede ser la tuya!</p>';
  const mine = rows.findIndex((r) => me && r.name.toLocaleLowerCase('es') === me.toLocaleLowerCase('es'));
  const shown = rows.map((r, i) => ({ ...r, i })).filter(({ i }) => i < 10 || Math.abs(i - mine) <= 1 && mine >= 0);
  return `<table><tbody>${shown.map((r) => `<tr class="${r.i === mine ? 'me' : ''}"><td>${r.i + 1}.º</td><td>${esc(r.name)}</td><td>${fmt(r.points)}</td></tr>`).join('')}</tbody></table>`;
}

export const saved = (run, name, standing, rows, result, temporary) => `<h2 id="dialogTitle">Ranking ${run.band.id} años</h2>
  <p>${opsLabel(run.profile.ops)}${result.improved ? ' · ¡Nueva marca guardada!' : ` · Tu mejor marca sigue siendo ${fmt(result.best)}.`}</p>
  ${temporary ? '<p class="note">Este navegador no deja guardar datos: el ranking se borrará al cerrar.</p>' : ''}
  ${rivalLine(standing)}${table(rows, name)}
  <button class="btn go" data-do="again">Jugar otra vez</button><button class="link" data-do="home">Volver al inicio</button>`;

export const ranking = (band, op, rows, me) => `<h2 id="dialogTitle">Ranking de este dispositivo</h2>
  <div class="row"><select data-rank="band" aria-label="Edad">${BANDS.map((b) => `<option ${b.id === band ? 'selected' : ''} value="${b.id}">${b.id} años</option>`).join('')}</select>
  <select data-rank="op" aria-label="Operaciones"><option value="mezcla">Mezcla</option>${Object.entries(OPS).filter(([, o]) => o.from <= BANDS.findIndex((b) => b.id === band)).map(([k, o]) => `<option ${k === op ? 'selected' : ''} value="${k}">${o.name}</option>`).join('')}</select></div>
  ${table(rows, me)}<button class="btn go" data-do="close">Cerrar</button>`;
export { clock };
