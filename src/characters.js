export const CHARACTERS = [
  { id: 'scout', team: 'B', name: 'Counter-Terrorist', detail: 'Operator with lightweight field gear.', accent: '#63c9ad', suit: '#435047', gear: '#313b36', cloth: '#748176' },
  { id: 'terrorist', team: 'A', name: 'Terrorist', detail: 'Crimson hood, amber goggles and a charcoal sling bag.', accent: '#ff5963', suit: '#992737', gear: '#292b36', cloth: '#877566' },
];

export function getCharacter(id) {
  return CHARACTERS.find(character => character.id === id) || CHARACTERS[0];
}
