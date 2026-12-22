import type { GameBuilds } from '.'
import { yuGiOhMasterDuel } from './yu-gi-oh-master-duel'

// Same data shape as Master Duel, so the same cores, worded for Duel Links.
const duel = (text: string) => text.replace('Master Duel', 'Duel Links')

export const yugiohDuelLinks: GameBuilds = {
  specs: (d) => yuGiOhMasterDuel.specs(d).map((b) => ({ ...b, summary: duel(b.summary), adapt: 'Raise the copies of the cards you want to draw, then add support cards and a Skill.' })),
  plan: {
    ...yuGiOhMasterDuel.plan,
    together: (w, config) => {
      const r = yuGiOhMasterDuel.plan!.together!(w, config)
      return { ...r, reasons: Object.fromEntries(Object.entries(r.reasons).map(([slot, why]) => [slot, duel(why)])) }
    },
  },
}
