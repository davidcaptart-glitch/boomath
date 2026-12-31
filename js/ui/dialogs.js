// Textos y tablas de los diálogos. Los apodos siempre pasan por esc().
import { BANDS, DIFFICULTIES, ITEMS } from '../config.js';
import { OPS } from '../math/operations.js';
import { icon } from './icons.js';
import { clock, fmt } from './hud.js';

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const opsLabel = (ops) => (ops.length === 1 ? OPS[ops[0]].name : 'Mezcla');

const NEW_ALIEN = {
  3: 'Murciélago: rápido y sin operación. Cae con cualquier bomba.',
  2: 'Rojo: te persigue sin descanso.', 4: 'Amarillo: muy rápido y cambia de dirección.', 6: 'Azul: atraviesa los bloques de madera.',
  8: 'Morado: aguanta dos bombas y cambia de operación tras la primera.', 11: 'Naranja: patea las bombas hacia ti.',
};

export const help = (first) => `
  <h2 id="dialogTitle">${first ? 'Tu primera misión' : 'Cómo jugar'}</h2>
  <ul class="help">
    <li>${icon('diana', 30)}<span>Cada alienígena lleva una operación. <b>Busca su resultado</b> entre los números azules del suelo y písalo.</span></li>
    <li>${icon('bomba', 30)}<span><b>Pon la bomba con ese número</b> cerca de él y aléjate de las casillas rojas.</span></li>
    <li>${icon('alcance', 30)}<span>Si el número no es el suyo, <b>se cabrea y va a por ti</b> unos segundos. ¡Derrótalo en caliente y ganas más!</span></li>
    <li>${icon('escudo', 30)}<span>Rompe bloques y cofres para encontrar mejoras y más números. </span></li>
    <li>${icon('detonador', 30)}<span>Los monstruos <b>sin operación</b> caen con cualquier bomba. Sin número, la bomba solo aturde a los demás. ¡Derrótalos a todos!</span></li>
    <li>${icon('corazon', 30)}<span>Cada 5 niveles hay un jefe: lánzale la bomba correcta antes de que acabe el tiempo.</span></li>
  </ul>
  ${first ? '' : `<p class="note">Ordenador: flechas o WASD para moverte, Espacio para la bomba, 1 a 3 para cargar un número, 0 para guardarlo, E para detonar, P para pausar, M para la música. Móvil y tableta: joystick, botón de bomba y tocar tus números. Con las manos llenas, párate sobre un número para cambiarlo por el tuyo.</p>
  <p class="note">Mejoras: ${Object.keys(ITEMS).map((k) => `${icon(k, 18)} ${{ bomba: 'bomba extra', alcance: 'más alcance', botas: 'velocidad', congelar: 'congelar', guante: 'empujar bombas', detonador: 'detonar a distancia', escudo: 'escudo', corazon: 'vida' }[k]}`).join(' · ')}</p>`}
  <button class="btn go" data-do="${first ? 'resume' : 'close'}">${first ? '¡A por ellos!' : 'Entendido'}</button>`;

/** Controles de música y efectos: se usan en la pausa y en la portada. */
export const audioControls = ({ mute, musicOn, music }) => {
  const level = musicOn ? music : 0;
  return `<div id="audio"><p class="field">Música</p>
    <div class="volume"><button class="btn" data-do="musicDown" aria-label="Bajar la música" ${level ? '' : 'disabled'}>−</button>
      <span class="bars" role="img" aria-label="Volumen de la música: ${level} de 10">${Array.from({ length: 10 }, (_, i) => `<i class="${i < level ? 'on' : ''}"></i>`).join('')}</span>
      <button class="btn" data-do="musicUp" aria-label="Subir la música" ${level < 10 ? '' : 'disabled'}>+</button></div>
    <div class="row"><button class="btn" data-do="music">${level ? 'Quitar música' : 'Poner música'}</button>
      <button class="btn" data-do="mute">${mute ? 'Poner efectos' : 'Quitar efectos'}</button></div></div>`;
};
export const audio = (settings) => `<h2 id="dialogTitle">Música y sonido</h2>${audioControls(settings)}<button class="btn go" data-do="close">Listo</button>`;

export const pause = (settings) => `<h2 id="dialogTitle">Pausa</h2>
  <button class="btn go" data-do="resume">Seguir jugando</button>
  ${audioControls(settings)}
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
  <p>${run.difficulty.name} · ${opsLabel(run.profile.ops)}${result.improved ? ' · ¡Nueva marca guardada!' : ` · Tu mejor marca sigue siendo ${fmt(result.best)}.`}</p>
  ${temporary ? '<p class="note">Este navegador no deja guardar datos: el ranking se borrará al cerrar.</p>' : ''}
  ${rivalLine(standing)}${table(rows, name)}
  <button class="btn go" data-do="again">Jugar otra vez</button><button class="link" data-do="home">Volver al inicio</button>`;

export const ranking = (band, difficulty, op, rows, me) => `<h2 id="dialogTitle">Ranking de este dispositivo</h2>
  <div class="row"><select data-rank="band" aria-label="Edad">${BANDS.map((b) => `<option ${b.id === band ? 'selected' : ''} value="${b.id}">${b.id} años</option>`).join('')}</select>
  <select data-rank="difficulty" aria-label="Dificultad">${Object.values(DIFFICULTIES).map((d) => `<option ${d.id === difficulty ? 'selected' : ''} value="${d.id}">${d.name}</option>`).join('')}</select></div>
  <div class="row one"><select data-rank="op" aria-label="Operaciones"><option value="mezcla">Mezcla</option>${Object.entries(OPS).filter(([, o]) => o.from <= BANDS.findIndex((b) => b.id === band)).map(([k, o]) => `<option ${k === op ? 'selected' : ''} value="${k}">${o.name}</option>`).join('')}</select></div>
  ${table(rows, me)}<button class="btn go" data-do="close">Cerrar</button>`;
export { clock };
