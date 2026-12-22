import { exile } from '../exile'

const FILES = ['bow', 'crossbow', 'dagger', 'mace', 'sceptre', 'spear', 'staff', 'sword', 'talisman', 'wand', 'amulet', 'belt', 'body', 'boots', 'focus', 'gloves', 'helmet', 'quiver', 'ring', 'shield']
export const pathOfExile2 = () => exile({ game: 'path-of-exile-2', repo: 'PathOfBuildingCommunity/PathOfBuilding-PoE2', uniques: FILES, bases: FILES, second: true })
