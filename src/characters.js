export const CHARACTERS = [
  { id: 'scout', team: 'B', name: 'Counter-Terrorist', detail: 'SWAT operator with gold-rimmed goggles.', accent: '#3ec1ff', suit: '#343655', gear: '#23242d', cloth: '#464766' },
  { id: 'terrorist', team: 'A', name: 'Terrorist', detail: 'Strike with a black mask and camo pants.', accent: '#ff5963', suit: '#2a2f46', gear: '#242322', cloth: '#a49b88' },
];

export function getCharacter(id) {
  return CHARACTERS.find(character => character.id === id) || CHARACTERS[0];
}
