export const CHARACTERS = [
  { id: 'scout', name: 'Scout', detail: 'Scout-HD operator model with lightweight field gear.', accent: '#63c9ad', suit: '#435047', gear: '#313b36', cloth: '#748176' },
  { id: 'terrorist', name: 'Terrorist', detail: 'Crimson hood, amber goggles and a charcoal sling bag.', accent: '#ff5963', suit: '#992737', gear: '#292b36', cloth: '#877566' },
];

export function getCharacter(id) {
  return CHARACTERS.find(character => character.id === id) || CHARACTERS[0];
}
