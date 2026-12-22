import type { GameBuilds } from '.'
import { themeBuilds } from '../theme'

export const diablo3: GameBuilds = themeBuilds({ objective: 'multiplier', summary: (skill, cls) => `Sets, legendary powers, Kanai's Cube and legendary gems whose texts add the most damage to ${skill}, for the ${cls}.`, avoid: 'Expecting it to stand alone: attributes, passives and paragon points are not counted.' })
