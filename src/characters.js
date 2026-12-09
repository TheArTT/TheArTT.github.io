export const CHARACTERS = [
  { id: 'hopper', name: 'Hopper', detail: 'Classic helmet and antenna.', accent: '#3ec1ff', suit: '#2a2f3a' },
  { id: 'rivet', name: 'Rivet', detail: 'Industrial shell and reinforced shoulders.', accent: '#ff9c55', suit: '#4d3025' },
  { id: 'glitch', name: 'Glitch', detail: 'Split visor and twin signal fins.', accent: '#c097ff', suit: '#302749' },
  { id: 'moss', name: 'Moss', detail: 'Field hood and layered chest armor.', accent: '#a2de79', suit: '#344634' },
];

export function getCharacter(id) {
  return CHARACTERS.find(character => character.id === id) || CHARACTERS[0];
}
