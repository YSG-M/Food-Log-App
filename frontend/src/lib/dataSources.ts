/** Attribution notices the data licences require (docs/data-sources.md). Text is fixed; the UI only renders it. */
export interface DataSourceNotice {
  id: 'sg_hpb' | 'cn' | 'usda' | 'off' | 'uk_menu';
  title: string;
  notice: string;
  link?: { label: string; href: string };
}

/** Date the HPB data was downloaded by scripts/import-hpb.mjs; update it when the import is re-run. */
export const HPB_ACCESSED = '2026-12-18';

export const DATA_SOURCES: readonly DataSourceNotice[] = [
  {
    id: 'sg_hpb',
    title: '新加坡 HPB SG FoodID',
    // The licence asks for this English notice with a link to its current terms.
    notice:
      `Contains information from Singapore Food Insights Database (SG FoodID) accessed on ${HPB_ACCESSED} ` +
      'from Health Promotion Board which is made available under the terms of the SG FoodID licence. ' +
      '中文名为本应用自行翻译；少数数值互相矛盾的条目未收录。',
    link: { label: 'SG FoodID 使用条款', href: 'https://file.go.gov.sg/termsofuse-hpbsgfoodid.pdf' },
  },
  {
    id: 'cn',
    title: '中国食物成分表（第6版）',
    notice: '按第6版条目整理，数值尚待逐条核对原书，标“待核对”。',
  },
  {
    id: 'usda',
    title: 'USDA FoodData Central',
    notice: '美国农业部数据，公共领域。',
    link: { label: 'fdc.nal.usda.gov', href: 'https://fdc.nal.usda.gov/' },
  },
  {
    id: 'off',
    title: 'Open Food Facts',
    notice: '包装食品数据，Open Database License (ODbL)。',
    link: { label: 'openfoodfacts.org', href: 'https://world.openfoodfacts.org/' },
  },
  {
    id: 'uk_menu',
    title: '鼎泰丰英国菜单',
    notice: '按鼎泰丰英国官方菜单（2026 年 11 月）公布的每份热量录入。',
  },
];
