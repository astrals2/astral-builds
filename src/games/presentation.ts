import type { Archetype } from '@/core/presentation'

const ARCHETYPE: Record<string, Archetype> = {}

export const archetypeOf = (slug: string): Archetype => ARCHETYPE[slug] ?? 'generic'
