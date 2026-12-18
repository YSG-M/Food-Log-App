import { previewNutrients } from '../lib/nutrition';
import type { Food } from '../lib/types';
import { energy, grams, SourceBadge } from './nutrition';

export function FoodRow({ food, onSelect }: { food: Food; onSelect: (food: Food) => void }) {
  const portion = food.portions[0] ?? { label: '', g: 100 };
  return (
    <li>
      <button
        className="ui-row result-row"
        data-food-id={food.id}
        data-food-kind={food.kind}
        type="button"
        onClick={() => onSelect(food)}
      >
        <span className="row-copy">
          <strong>{food.name}</strong>
          <small>
            {food.source === 'uk_menu'
              ? portion.label
              : (portion.label ? portion.label + ' · ' : '') + grams(portion.g)}
          </small>
        </span>
        <span className="row-values">
          <strong>{energy(previewNutrients(food.per100g, portion.g).kcal)}</strong>
          <SourceBadge source={food.source} />
        </span>
      </button>
    </li>
  );
}
