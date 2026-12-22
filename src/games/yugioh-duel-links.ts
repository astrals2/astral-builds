import { numbered, statGame } from './shared/stat-game'

const URL = 'https://ygoprodeck.com/api-guide/'

export const yugiohDuelLinks = statGame({
  slug: 'yugioh-duel-links', adapterVersion: '1.0.0', sourceUrl: URL,
  stats: [
    { id: 'monsters', label: 'Monsters', group: 'utility', digits: 0 },
    { id: 'spells', label: 'Spells', group: 'utility', digits: 0 },
    { id: 'traps', label: 'Traps', group: 'utility', digits: 0 },
  ],
  slots: [{ id: 'class', label: 'Archetype', kinds: ['archetype'], group: 'Archetype', required: true }, ...numbered('main', 'Main Deck card', 20, ['main'], 'Main Deck'), ...numbered('extra', 'Extra Deck card', 5, ['extra'], 'Extra Deck')],
  kinds: { archetype: 'Archetypes', main: 'Main Deck cards', extra: 'Extra Deck cards' },
  categories: [{ id: 'core', label: 'Archetype core' }],
  limitations: ['This is a core, not a full deck. Add copies and support cards to reach the Main Deck minimum.', 'Each card takes one slot: second and third copies cannot be entered here.', 'The Duel Links Limit List is not in the data: a card here may be restricted.', 'Duel Links Skills are not in the data, and card availability by box or event is not listed.', 'Only five Extra Deck places are used, so archetypes with more Extra Deck cards are left out.', 'Card effects are not simulated and these cores are not proven by players.', 'Cards that support an archetype without belonging to it are not listed.'],
})
