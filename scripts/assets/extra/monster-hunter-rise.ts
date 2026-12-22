import { monsterHunter } from './monster-hunter'
import type { Source } from '../lib'

/** The in-game type icons (MHRise set) for weapons; armour slots and talismans from the same set. */
export default monsterHunter({
  weapon: 'MHRise Item Icon-',
  armour: { head: 'MHRise Item Icon-Helmet', gloves: 'MHRise Item Icon-Armguard', waist: 'MHRise Item Icon-Waist', legs: 'MHRise Item Icon-Leggings' },
  charm: 'MHRise Item Icon-Talisman',
}) satisfies Source
