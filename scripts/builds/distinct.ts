/** Two builds that equip the same things are one build, in whatever order the slots were filled. The first one stays. */
export function distinct<T extends Record<string, unknown>>(builds: T[]): T[] {
  const seen = new Set<string>()
  return builds.filter((b) => {
    const config = b.config as { slots: Record<string, unknown>; inputs: unknown }
    // `ring-1` and `ring-2` are the same kind of place.
    const worn = Object.entries(config.slots).map(([slot, item]) => `${slot.replace(/-\d+$/, '')}=${String(item)}`).sort()
    const key = JSON.stringify([worn, config.inputs])
    return !seen.has(key) && !!seen.add(key)
  })
}
