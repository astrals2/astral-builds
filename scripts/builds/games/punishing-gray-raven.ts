import type { GameBuilds, Quick } from '.'
import type { PgrBuild } from '../../ingest/sources/punishing-gray-raven'

export const punishingGrayRaven: GameBuilds = {
  origin: 'Recommended on the GRAY RAVENS wiki, not play-tested.',
  // The wiki names every piece: there is nothing to search for.
  plan: {
    search: (_w, start) => ({ config: start, feasible: true, exhaustive: false, evaluations: 0 }),
    together: (w, config) => ({ config, reasons: Object.fromEntries(Object.keys(w.spec.equip).map((slot) => [slot, slot === 'frame' ? 'The frame of this build' : 'Recommended on the frame’s wiki page'])) }),
  },
  // A frame whose page names no CUB would publish an incomplete build.
  specs: (d) => d.items.filter((i) => i.kind === 'frame' && (i.data!.gear as Record<string, string>).cub).flatMap((frame) => (frame.data!.builds as PgrBuild[]).map((b): Quick => {
    const count = new Map<string, number>()
    for (const id of b.memories) { const name = d.items.find((i) => i.id === id)!.name; count.set(name, (count.get(name) ?? 0) + 1) }
    const set = [...count].sort((a, c) => c[1] - a[1]).map(([name, n]) => `${name} x${n}`).join(' / ')
    return {
      title: `${frame.name}: ${b.label}`, category: frame.type!.toLowerCase(), objective: 'memories',
      equip: { frame: frame.id, ...(frame.data!.gear as Record<string, string>), ...Object.fromEntries(b.memories.map((id, i) => [`memory-${i + 1}`, id])) }, pool: () => false,
      summary: `${frame.name} with ${set}.${b.details.length ? ` The wiki notes: ${b.details.join(' ').slice(0, 400)}` : ''}`,
      when: b.usage.length ? `The wiki lists this set for: ${b.usage.join(', ')}.` : `You use ${frame.name} and want the set the wiki recommends.`,
      avoid: `You do not own ${frame.name} or these memories.`,
      adapt: 'Read the frame page for resonances, alternative sets and how to play.',
    }
  })),
}
