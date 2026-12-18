import type { Nutrients, Source } from '../lib/types';

const formatter = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1 });
export const number = (value: number) => formatter.format(value);
export const energy = (kcal: number) => number(kcal) + ' 千卡';
export const grams = (g: number | null) => (g === null ? '—' : number(g) + ' 克');
const signed = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1, signDisplay: 'exceptZero' });
export const weightChange = (kg: number | null) => (kg === null ? '—' : signed.format(kg) + ' 公斤');

const sources: Record<Source, string> = {
  mine: '我的食物',
  cn: '中国食物成分表',
  sg_hpb: '新加坡 HPB',
  usda: 'USDA',
  off: 'Open Food Facts',
  estimate: '估算',
  uk_menu: '英国菜单',
  dtf_label: '官方标签',
};

export function SourceBadge({ source }: { source: Source }) {
  return (
    <span className="ui-badge source-badge" data-source={source}>
      {sources[source]}
    </span>
  );
}

export function NutritionStrip({ nutrients }: { nutrients?: Nutrients }) {
  return (
    <dl className="nutrition-strip" aria-label="营养估算">
      <div>
        <dt>热量</dt>
        <dd>{nutrients ? energy(nutrients.kcal) : '—'}</dd>
      </div>
      <div>
        <dt>蛋白质</dt>
        <dd>{grams(nutrients?.proteinG ?? null)}</dd>
      </div>
      <div>
        <dt>碳水</dt>
        <dd>{grams(nutrients?.carbsG ?? null)}</dd>
      </div>
      <div>
        <dt>脂肪</dt>
        <dd>{grams(nutrients?.fatG ?? null)}</dd>
      </div>
    </dl>
  );
}
