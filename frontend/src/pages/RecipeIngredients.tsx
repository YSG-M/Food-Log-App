import { Search, X } from 'lucide-react';
import { useCallback, useState } from 'react';
import { FoodRow } from '../components/FoodRow';
import { LoadError } from '../components/layout';
import { energy, SourceBadge } from '../components/nutrition';
import { Sheet } from '../components/Sheet';
import { useRead } from '../components/useRead';
import { startingAmount, type StartingAmount } from '../lib/amounts';
import { MAX_QUERY_LENGTH, searchFoods } from '../lib/foods';
import { previewNutrients } from '../lib/nutrition';
import { RECIPE_LIMITS } from '../lib/recipes';
import type { Food } from '../lib/types';

export type IngredientDraft = StartingAmount & { food: Food };

export function IngredientPicker({
  existing,
  onClose,
  onSelect,
}: {
  existing: string[];
  onClose: () => void;
  onSelect: (row: IngredientDraft) => void;
}) {
  const [query, setQuery] = useState('');
  const read = useCallback(() => searchFoods(query), [query]);
  const results = useRead(read, query ? 300 : 0);
  const choices = results.data?.items.filter(
    (food) => food.source !== 'uk_menu' && food.kind !== 'recipe' && !existing.includes(food.id),
  );
  return (
    <Sheet title="添加食材" busy={false} onClose={onClose}>
      <div className="form-stack">
        <div className="ui-search">
          <label className="ui-sr-only" htmlFor="ingredient-search">
            搜索食材
          </label>
          <Search className="ui-search-icon" size={18} />
          <input
            className="ui-input"
            id="ingredient-search"
            type="search"
            autoComplete="off"
            placeholder="搜索食材，如「鸡蛋2个」"
            maxLength={MAX_QUERY_LENGTH}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        {results.error && <LoadError message={results.error} retry={results.reload} />}
        {!choices && !results.error && (
          <p className="ui-state ui-loading" role="status">
            正在搜索食材…
          </p>
        )}
        {choices?.length === 0 && (
          <p className="ui-state" role="status">
            {query.trim() ? '没有找到可添加的食材' : '输入食材名称开始搜索'}
          </p>
        )}
        {!!choices?.length && (
          <ul className="ui-list" aria-label="食材搜索结果">
            {choices.map((food) => (
              <FoodRow
                key={food.id}
                food={food}
                onSelect={() =>
                  onSelect({ food, ...startingAmount(food, results.data?.query.amount ?? null) })
                }
              />
            ))}
          </ul>
        )}
      </div>
    </Sheet>
  );
}

export function IngredientRow({
  row,
  onAmount,
  onRemove,
}: {
  row: IngredientDraft;
  onAmount: (amount: string) => void;
  onRemove: () => void;
}) {
  const { food, amount, hint } = row;
  return (
    <li className="recipe-ingredient form-stack" data-ingredient-id={food.id}>
      <div className="recipe-section-head">
        <div className="row-copy">
          <strong>{food.name}</strong>
          <div>
            <SourceBadge source={food.source} />
          </div>
        </div>
        <button
          className="icon-button"
          type="button"
          data-action="remove-ingredient"
          aria-label={'移除' + food.name}
          onClick={onRemove}
        >
          <X size={19} />
        </button>
      </div>
      <label className="ui-field">
        {food.name}用量（克）
        <input
          className="ui-input"
          type="number"
          inputMode="decimal"
          step="any"
          min={0.1}
          max={RECIPE_LIMITS.ingredientGMax}
          value={amount}
          onChange={(event) => onAmount(event.target.value)}
        />
      </label>
      {hint && <p className="ui-notice">{hint}</p>}
      {!!food.portions.length && (
        <div className="portion-options" role="group" aria-label={food.name + '快捷份量'}>
          {food.portions.map(({ label, g }) => (
            <button
              className="ui-chip"
              key={label + ':' + g}
              type="button"
              aria-pressed={Number(amount) === g}
              onClick={() => onAmount(String(g))}
            >
              {label} · {energy(previewNutrients(food.per100g, g).kcal)}
            </button>
          ))}
        </div>
      )}
    </li>
  );
}
