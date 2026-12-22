import { exile } from '../exile'

const WEAPONS = ['axe', 'bow', 'claw', 'dagger', 'mace', 'staff', 'sword', 'wand'], WORN = ['amulet', 'belt', 'body', 'boots', 'gloves', 'helmet', 'quiver', 'ring', 'shield']
export const pathOfExile = () => exile({ game: 'path-of-exile', repo: 'PathOfBuildingCommunity/PathOfBuilding', uniques: [...WEAPONS, ...WORN], bases: [...WEAPONS, ...WORN] })
