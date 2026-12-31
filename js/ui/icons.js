// Iconos pixelados propios, dibujados como SVG a partir de mapas de 9×9.
const P = { r: '#ff3d5a', R: '#b81d3c', w: '#fff', k: '#1d2030', g: '#59617a', o: '#ff7a1f', y: '#ffd23f', b: '#2fb5ff', B: '#1673b5', c: '#5fd8ff', n: '#6a7496', G: '#6dff8a', s: '#e9edf6', S: '#1e4f78', m: '#a9bccf', t: '#6dffd2', f: '#f08a3c', p: '#ff9fb2', d: '#4fbf6a', h: '#c98556', H: '#8a5535', q: '#2a1a20', e: '#fff1dc' };
export const MAPS = {
  corazon: '.rr...rr./rwrr.rrrR/rwrrrrrrR/rrrrrrrrR/.rrrrrrR./..rrrrR../...rrR.../....R..../.........',
  vacio: '.gg...gg./g..g.g..g/g...g...g/g.......g/.g.....g./..g...g../...g.g.../....g..../.........',
  bomba: '......yy./.....g.y./...gg..../..nnnnn../.nwnnnnn./.nnnnnnn./.nnnnnnn./.nnnnnnn./..nnnnn..',
  alcance: '....o..../...oo..../..ooo.o../..ooooo../.ooyoooo./.ooyyooo./.oyyyyoo./..yyyyo../...yyy...',
  botas: '.bbb...../.bbb...../.bbb...../.bbb...../.bbbbb.../.bbbbbbb./.bbbbbbb./.wwwwwww./.........',
  escudo: '.ccccccc./.ccwwwcc./.ccwwwcc./.cwwwwwc./.cwwwwwc./.ccwwwcc./..cwwwc../...ccc.../....c....',
  guante: '..r.r.r../..r.r.r../..rrrrr../r.rrrrr../rrrrrrr../.rrrrrr../..rrrrr../..wwwww../..wwwww..',
  detonador: '......g../......g../..rr..g../.nrrnnn../.nnnnnnn./.nyynnnn./.nyynnnn./.nnnnnnn./.........',
  congelar: '....c..../.c..c..c./..c.c.c../...ccc.../ccccwcccc/...ccc.../..c.c.c../.c..c..c./....c....',
  pausa: '........./.ww...ww./.ww...ww./.ww...ww./.ww...ww./.ww...ww./.ww...ww./.ww...ww./.........',
  sonido: '...w...../..ww..w../.www...w./wwww.w.w./wwww.w.w./wwww.w.w./.www...w./..ww..w../...w.....',
  mudo: '...w...../..ww...../.www.r.r./wwww.r.r./wwww..r../wwww.r.r./.www.r.r./..ww...../...w.....',
  nova: '.......o./.......s./.sssssss./sSSSSSSSs/sSccSSSSs/sSSSSSSSs/sSSSSSSSs/.sssssss./..sssss..',
  tuerca: '....r..../....g..../.mmmmmmm./.mkkkkkm./ymktktkmy/ymkkkkkmy/.mmmmmmm./.mmkkkmm./.mmmmmmm.',
  miska: 'ff.....ff/fpf...fpf/fffffffff/fffffffff/ffkfffkff/ffkfffkff/fffeeefff/.ffepeff./..feeef..',
  dino: '...o.o.../..ddddd../.ddddddd./.wkdddwk./.ddddddd./ddddddddd/ddkdddkdd/ddddddddd/.w.w.w.w.',
  kai: '..yyyyy../.yyyyyyy./yyyyyyyyy/.hhhhhhh./.hkhhhkh./.hkhhhkh./.hhhhhhh./.hhwwwhh./..hhhhh..',
  luma: 'qqq...qqq/qqqqqqqqq/rqqqqqqqr/.qHHHHHq./.HkHHHkH./.HkHHHkH./.HHHHHHH./.HHpppHH./..HHHHH..',
  diana: '..rrrrr../.r.....r./r..rrr..r/r.r...r.r/r.r.r.r.r/r.r...r.r/r..rrr..r/.r.....r./..rrrrr..',
};
export function icon(name, size = 24, label = '') {
  let rects = '';
  MAPS[name].split('/').forEach((row, y) => [...row].forEach((c, x) => { if (P[c]) rects += `<rect x="${x}" y="${y}" width="1.03" height="1.03" fill="${P[c]}"/>`; }));
  return `<svg width="${size}" height="${size}" viewBox="0 0 9 9" shape-rendering="crispEdges" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${rects}</svg>`;
}
