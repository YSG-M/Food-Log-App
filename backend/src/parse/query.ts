/** Result of parsing free search text such as "话梅30克" or "米饭 1碗". */
export interface ParsedQuery {
  name: string;
  amount: { qty: number; unit: string } | null;
}

/** Units that mean grams; ml is treated as grams (close enough for drinks, documented in the UI). */
const GRAM_UNITS: Record<string, string> = { 克: 'g', g: 'g', 公克: 'g', 毫升: 'ml', ml: 'ml' };
const PORTION_UNITS = ['碗', '个', '片', '勺', '份', '杯', '根', '块', '盒', '罐', '只', '条', '盘', '瓶'];
const UNIT_PATTERN = [...Object.keys(GRAM_UNITS), ...PORTION_UNITS].join('|');
const NUMBER = '(\\d+(?:\\.\\d+)?|半)';
// name then amount ("话梅30克", "米饭 1碗") or amount then name ("1碗米饭", "30g 话梅")
const TRAILING = new RegExp(`^(.+?)\\s*${NUMBER}\\s*(${UNIT_PATTERN})$`, 'i');
const LEADING = new RegExp(`^${NUMBER}\\s*(${UNIT_PATTERN})\\s*(.+)$`, 'i');

const toQty = (raw: string) => (raw === '半' ? 0.5 : Number(raw));
const normUnit = (u: string) => GRAM_UNITS[u.toLowerCase()] ?? u;

/** Pure, rule-based (no AI). Unparseable text is returned as a plain name. */
export function parseQuery(text: string): ParsedQuery {
  const q = text.trim().replace(/\s+/g, ' ');
  const trailing = TRAILING.exec(q);
  if (trailing)
    return { name: trailing[1]!.trim(), amount: { qty: toQty(trailing[2]!), unit: normUnit(trailing[3]!) } };
  const leading = LEADING.exec(q);
  if (leading)
    return { name: leading[3]!.trim(), amount: { qty: toQty(leading[1]!), unit: normUnit(leading[2]!) } };
  return { name: q, amount: null };
}
