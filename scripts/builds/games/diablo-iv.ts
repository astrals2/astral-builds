import type { GameBuilds } from '.'
import { themeBuilds } from '../theme'

export const diablo4: GameBuilds = themeBuilds({ objective: 'matches', numbers: false, summary: (skill, cls) => `Unique items and aspects that name ${skill}, then others that raise damage, then others that protect you, for the ${cls}.`, avoid: 'Taking it as a ranking of strength: the source does not say how large each power is.' })
