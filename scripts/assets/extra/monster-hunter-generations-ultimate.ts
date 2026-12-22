import { monsterHunter } from './monster-hunter'
import type { Source } from '../lib'

/** Weapons only: the plain type icons of the earlier games. The wiki has no armour-slot icons for Generations Ultimate. */
export default monsterHunter({ weapon: '', suffix: ' Icon' }) satisfies Source
