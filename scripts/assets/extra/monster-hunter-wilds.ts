import { monsterHunter } from './monster-hunter'
import type { Source } from '../lib'

/** Weapons only: the wiki has no Wilds type-icon set, so the plain type icons from earlier games are used. */
export default monsterHunter({ weapon: '', suffix: ' Icon' }) satisfies Source
