// Un planeta por cada jefe derrotado; después se repiten.
export const THEMES = [
  { name: 'Pradera Cúbica', ground: '#6cbf4b', ground2: '#62b244', soil: '#8a5a36', wall: '#8d95a3', brick: '#c98a4b', sky: '#8fd3ff', deco: 'arbol', leaf: '#3f9a3c', trunk: '#7a4d2b' },
  { name: 'Dunas de Marmita', ground: '#ecc873', ground2: '#e3bc63', soil: '#c08a45', wall: '#b5603c', brick: '#e0a04a', sky: '#ffcf9c', deco: 'cactus', leaf: '#4f9d4a', trunk: '#3f8a40' },
  { name: 'Glaciar Tintín', ground: '#e4f1fb', ground2: '#d4e7f6', soil: '#8db7d8', wall: '#5f93c9', brick: '#9c7a5c', sky: '#b7dcf5', deco: 'arbol', leaf: '#4c8f86', trunk: '#6b4a34' },
  { name: 'Volcán Tostado', ground: '#5b4a52', ground2: '#524149', soil: '#ff7a2e', wall: '#2f2a35', brick: '#a5533a', sky: '#f2946b', deco: 'cristal', leaf: '#ff9d3c', trunk: '#ffcf5a' },
  { name: 'Bosque de Setas', ground: '#6a9f86', ground2: '#5f937b', soil: '#5a4468', wall: '#7d6ba0', brick: '#d2a679', sky: '#c9b2ec', deco: 'seta', leaf: '#e2504c', trunk: '#f3e6cf' },
  { name: 'Mina Estelar', ground: '#54608f', ground2: '#4b5784', soil: '#2f3761', wall: '#8a99d6', brick: '#b98052', sky: '#28305c', deco: 'cristal', leaf: '#5fe3d6', trunk: '#c58bff' },
];
export const themeFor = (bosses) => THEMES[bosses % THEMES.length];
