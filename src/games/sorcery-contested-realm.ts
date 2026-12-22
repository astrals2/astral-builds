import { numbered, statGame } from './shared/stat-game'

export const sorceryContestedRealm = statGame({
  slug: 'sorcery-contested-realm', adapterVersion: '1.0.0', sourceUrl: 'https://sorcerytcg.com/community-use',
  stats: [
    { id: 'minions', label: 'Minions', group: 'utility', digits: 0 },
    { id: 'cost', label: 'Total mana cost', group: 'utility', digits: 0 },
    { id: 'attack', label: 'Total attack', group: 'utility', digits: 0 },
  ],
  slots: [{ id: 'class', label: 'Tribe', kinds: ['tribe'], group: 'Tribe', required: true }, ...numbered('card', 'Spellbook card', 20, ['card'], 'Spellbook')],
  kinds: { tribe: 'Tribes', card: 'Spellbook cards' },
  categories: [{ id: 'core', label: 'Tribe core' }],
  limitations: ['This is an unofficial core, not a full deck: add an Avatar, Sites and more spells.', 'Each card takes one slot: further copies cannot be entered here, and rarity copy limits are not checked.', 'Card text and keywords are not read, so cards that support a tribe without belonging to it are not listed.', 'A large tribe is split by element and keeps only its single-element cards.', 'Card effects are not simulated and these cores are not proven by players.'],
})
