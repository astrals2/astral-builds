import { monsterHunter } from './monster-hunter'
import type { Source } from '../lib'

/** The in-game type icons (5thGen set) for weapons; armour slots and talismans from the same set. */
export default monsterHunter({
  weapon: '5thGen Item Icon-',
  armour: { head: '5thGen Item Icon-Helmet', gloves: '5thGen Item Icon-Armguard', waist: '5thGen Item Icon-Waist', legs: '5thGen Item Icon-Leggings' },
  charm: '5thGen Item Icon-Talisman',
}) satisfies Source
