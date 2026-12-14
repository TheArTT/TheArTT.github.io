export const CHARACTERS = [
  { id: 'hopper', name: 'Hopper', detail: 'Light plate carrier, radio pack and blue team accents.', accent: '#3ec1ff', suit: '#333a43', gear: '#252d36', cloth: '#777d80' },
  { id: 'rivet', name: 'Rivet', detail: 'Heavy helmet, reinforced armor and sand colored webbing.', accent: '#ff9c55', suit: '#514239', gear: '#37302b', cloth: '#97866e' },
  { id: 'glitch', name: 'Glitch', detail: 'Recon optics, twin comms fins and violet trim.', accent: '#c097ff', suit: '#37384a', gear: '#282b3a', cloth: '#78788c' },
  { id: 'moss', name: 'Moss', detail: 'Field hood, utility pouches and olive armor.', accent: '#a2de79', suit: '#46503d', gear: '#30392d', cloth: '#78805c' },
  { id: 'scout', name: 'Scout', detail: 'Scout-HD operator model with lightweight field gear.', accent: '#63c9ad', suit: '#435047', gear: '#313b36', cloth: '#748176' },
  { id: 'soldier', name: 'Soldier', detail: 'Soldier-HD operator model with modern combat kit.', accent: '#e5b05a', suit: '#514d3c', gear: '#37382f', cloth: '#898064' },
  { id: 'terrorist', name: 'Terrorist', detail: 'Crimson hood, amber goggles and a charcoal sling bag.', accent: '#ff5963', suit: '#992737', gear: '#292b36', cloth: '#877566' },
];

export function getCharacter(id) {
  return CHARACTERS.find(character => character.id === id) || CHARACTERS[0];
}
