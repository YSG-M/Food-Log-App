import { energy, grams, number } from '../components/nutrition';
import { servingLine } from '../lib/amounts';
import { recipeDraftTotals } from '../lib/nutrition';
import { RECIPE_LIMITS } from '../lib/recipes';
import type { Nutrients } from '../lib/types';
import type { IngredientDraft } from './RecipeIngredients';

const nutrients = [
  ['kcal', '热量'],
  ['proteinG', '蛋白质'],
  ['carbsG', '碳水'],
  ['fatG', '脂肪'],
  ['fibreG', '膳食纤维'],
  ['sugarG', '糖'],
  ['sodiumMg', '钠'],
] as const;

function formatNutrient(key: keyof Nutrients, value: number | null) {
  if (value === null) return '—';
  if (key === 'kcal') return energy(value);
  return key === 'sodiumMg' ? number(Math.round(value)) + ' 毫克' : grams(value);
}

export function RecipeTotals({
  rows,
  servings,
  cookedG,
}: {
  rows: IngredientDraft[];
  servings: number;
  cookedG: number | null;
}) {
  const ready =
    rows.length > 0 &&
    rows.every(({ amount }) => Number(amount) >= 0.1 && Number(amount) <= RECIPE_LIMITS.ingredientGMax);
  const servingsReady =
    Number.isInteger(servings) &&
    servings >= RECIPE_LIMITS.servingsMin &&
    servings <= RECIPE_LIMITS.servingsMax;
  const dishG = cookedG ?? rows.reduce((total, { amount }) => total + Number(amount), 0);
  const hasServingInfo =
    ready && servingsReady && (cookedG === null || (dishG >= 1 && dishG <= RECIPE_LIMITS.cookedGMax));
  // Same rule as the saved recipe (lib/nutrition.ts), so the preview matches the server's numbers.
  const totals = hasServingInfo
    ? recipeDraftTotals(
        rows.map(({ food, amount }) => ({ per100g: food.per100g, g: Number(amount) })),
        servings,
        dishG,
      )
    : null;

  return (
    <section className="panel recipe-totals" aria-labelledby="recipe-totals-heading">
      <h2 id="recipe-totals-heading">营养预览</h2>
      <p className="fine" data-testid="serving-info">
        {hasServingInfo ? servingLine({ servings, dishG, cookedG }) : '填写食材用量和人份后查看每份营养。'}
      </p>
      <table aria-labelledby="recipe-totals-heading">
        <thead>
          <tr>
            <th scope="col">营养</th>
            <th scope="col">整盘</th>
            <th scope="col">每份</th>
          </tr>
        </thead>
        <tbody>
          {nutrients.map(([key, label]) => {
            return (
              <tr key={key}>
                <th scope="row">{label}</th>
                <td>{formatNutrient(key, totals ? totals.whole[key] : null)}</td>
                <td>{formatNutrient(key, totals ? totals.perServing[key] : null)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {totals?.partlyUnknown && <p className="fine">部分食材缺少营养数据，合计只算已知部分（部分未知）。</p>}
    </section>
  );
}
