import { z } from 'zod'

const text = (max: number) => z.string().max(max)
export const itemSchema = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/).max(120),
  kind: z.string().regex(/^[a-z-]+$/),
  name: text(200).min(1),
  type: text(80).optional(),
  rarity: text(40).optional(),
  description: text(1200).optional(),
  stats: z.record(z.string(), z.number().finite()),
  effects: z.array(text(1500)).max(60),
  tags: z.array(text(80)).max(40),
  acquisition: text(1200).optional(),
  sourceUrl: z.url({ protocol: /^https$/ }).optional(),
  data: z.record(z.string(), z.unknown()).optional(),
})
export const sourceSchema = z.object({
  id: z.string(), name: z.string(), url: z.url({ protocol: /^https$/ }),
  type: z.enum(['official_api', 'public_dataset', 'community_reference']),
  licence: z.string(), reliability: z.enum(['high', 'medium', 'low']),
  publishedAt: z.string().optional(), verifiedAt: z.string(), notes: z.string().optional(),
})
export const datasetSchema = z.object({
  game: z.string(), version: z.string().min(1), generatedAt: z.string(),
  sources: z.array(sourceSchema).min(1),
  items: z.array(itemSchema).min(1),
  aux: z.record(z.string(), z.unknown()),
})
