export const CHARACTERS = [
  { id: 'scout', team: 'B', name: 'Counter-Terrorist', detail: 'SWAT operator with gold-rimmed goggles.', accent: '#3ec1ff', suit: '#343655', gear: '#23242d', cloth: '#464766' },
  { id: 'terrorist', team: 'A', name: 'Terrorist', detail: 'Cinder Pro with a red scarf and amber visor.', accent: '#ff5963', suit: '#992737', gear: '#292b36', cloth: '#877566' },
];

export function getCharacter(id) {
  return CHARACTERS.find(character => character.id === id) || CHARACTERS[0];
}
