/** Name without a trailing variety in full-width brackets: "梨（鸭梨）" -> "梨". */
const baseName = (name: string) => name.replace(/（[^（）]*）$/, '');

/**
 * Pure ranking for search hits: exact name, then same base food (a variety such as "梨（鸭梨）",
 * the table's average "（代表值）" row first), then exact alias, then prefix ("梨干"), then
 * name contains, then other alias hits; own foods first; shorter names break ties.
 */
export function rankScore(name: string, aliases: string, source: string, text: string): number {
  let score = 0;
  if (name === text) score += 100;
  else if (baseName(name) === text) score += name.endsWith('（代表值）') ? 92 : 90;
  else if (aliases.split(' ').some((a) => a === text)) score += 70;
  else if (name.startsWith(text)) score += 60;
  else if (name.includes(text)) score += 40;
  else score += 10;
  if (source === 'mine') score += 5;
  return score - Math.min(name.length, 20) * 0.1;
}
