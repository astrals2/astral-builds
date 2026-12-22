/** Large art of a champion or character, worked out from its icon address. Safe to import in the browser. */
export function subjectArt(icon: string | undefined): string | null {
  const league = icon?.match(/^(https:\/\/ddragon\.leagueoflegends\.com\/cdn)\/[^/]+\/img\/champion\/(\w+)\.png$/)
  if (league) return `${league[1]}/img/champion/loading/${league[2]}_0.jpg`
  const genshin = icon?.match(/^(https:\/\/enka\.network\/ui)\/UI_AvatarIcon_(\w+)\.png$/)
  return genshin ? `${genshin[1]}/UI_Gacha_AvatarImg_${genshin[2]}.png` : null
}
