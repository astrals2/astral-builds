/** Pictures of games and items. A missing picture is normal: draw a placeholder, never a substitute picture. */
export interface GameArt { capsule: string; hero: string }

export const gameArt = (_slug: string): GameArt | null => null

/** Item id to image URL. */
export const itemImages = async (_slug: string): Promise<Record<string, string>> => ({})
