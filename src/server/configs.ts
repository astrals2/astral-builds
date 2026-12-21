import 'server-only'
import type { Choice } from '@/components/compare'
import { pub } from './db'
export const configs = (ids: string[]): Promise<Choice[]> => ids.length ? pub((q) => q<Choice>(`select slug, title, config from builds where id::text in (select jsonb_array_elements_text($1::text::jsonb)) order by title`, [JSON.stringify(ids)])) : Promise.resolve([])
