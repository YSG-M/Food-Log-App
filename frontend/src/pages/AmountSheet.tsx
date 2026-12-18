import { Star } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { energy, NutritionStrip, SourceBadge } from '../components/nutrition';
import { GramsField, MealField } from '../components/PortionFields';
import {
  initialRecipePortion,
  recipeDraftToGrams,
  RecipePortionFields,
} from '../components/RecipePortionFields';
import { Sheet } from '../components/Sheet';
import { errorMessage } from '../components/useRead';
import { ApiError } from '../lib/api';
import { setFavourite } from '../lib/foods';
import { addEntry } from '../lib/log';
import { mealName } from '../lib/meals';
import { previewNutrients } from '../lib/nutrition';
import type { Food, Meal, ParsedQuery } from '../lib/types';
import { validateServings, validateGrams } from '../lib/validation';

export function AmountSheet({
  food,
  amount,
  hint,
  parsed,
  date,
  initialMeal,
  onClose,
  onDone,
  onFavourite,
}: {
  food: Food;
  amount: string;
  hint?: string;
  parsed?: ParsedQuery['amount'];
  date: string;
  initialMeal: Meal;
  onClose: () => void;
  onDone: () => void;
  onFavourite: () => void;
}) {
  const [input, setInput] = useState(amount);
  const [meal, setMeal] = useState(initialMeal);
  const [favourite, setStar] = useState(food.favourite);
  const [pending, setPending] = useState<'save' | 'favourite'>();
  const [amountError, setAmountError] = useState('');
  const [error, setError] = useState('');
  const recipe = food.recipe;
  const [recipePortion, setRecipePortion] = useState(() =>
    recipe ? initialRecipePortion(recipe, parsed ?? null) : null,
  );
  const menu = food.source === 'uk_menu';
  const validation = menu
    ? validateServings(input)
    : validateGrams(recipe && recipePortion ? recipeDraftToGrams(recipe, recipePortion) : input);
  const preview = validation.ok ? previewNutrients(food.per100g, validation.g) : undefined;
  const portions = menu
    ? [...food.portions, { label: '半份', g: 50 }, { label: '1/4份', g: 25 }]
    : food.portions.some(({ g, label }) => g === 100 && /^100\s*(?:g|克)$/i.test(label))
      ? food.portions
      : [...food.portions, { g: 100, label: '100 克' }];
  const activePortion = portions.find(({ g }) => validation.ok && g === validation.g);

  function changeAmount(value: string) {
    setInput(value);
    setAmountError('');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    if (!validation.ok) {
      setAmountError(validation.message);
      return;
    }
    setPending('save');
    setError('');
    try {
      await addEntry({ date, meal, foodId: food.id, g: validation.g });
      onDone();
    } catch (cause) {
      setError(cause instanceof ApiError && cause.status === 400 ? cause.message : '没保存成功，请重试');
    } finally {
      setPending(undefined);
    }
  }

  async function toggleFavourite() {
    if (pending) return;
    setPending('favourite');
    setError('');
    try {
      await setFavourite(food.id, !favourite);
      setStar(!favourite);
      onFavourite();
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setPending(undefined);
    }
  }

  return (
    <Sheet title={food.name} busy={!!pending} onClose={onClose}>
      <div className="sheet-food" data-food-kind={food.kind}>
        <SourceBadge source={food.source} />
        <button
          type="button"
          className="ui-chip"
          data-action="favourite"
          aria-label="收藏食物"
          aria-pressed={favourite}
          disabled={!!pending}
          onClick={() => void toggleFavourite()}
        >
          <Star size={16} fill={favourite ? 'currentColor' : 'none'} />
          {favourite ? '已收藏' : '收藏'}
        </button>
      </div>
      <form className="form-stack" noValidate onSubmit={(event) => void submit(event)}>
        <fieldset className="plain-fields form-stack" disabled={!!pending}>
          {recipe && recipePortion ? (
            <>
              {parsed?.unit === 'g' && recipe.cookedG === null && (
                <p className="ui-notice">请按整盘比例或份数记录这道菜。</p>
              )}
              <RecipePortionFields
                recipe={recipe}
                nutrients={food.per100g}
                draft={recipePortion}
                error={amountError}
                onChange={(draft) => {
                  setRecipePortion(draft);
                  setAmountError('');
                }}
              />
            </>
          ) : (
            <>
              {menu && <p className="fine">英国菜单未标克重，按份记录。仅计热量，营养素未知。</p>}
              {hint && !input && <p className="ui-notice">{hint}</p>}
              <div className="portion-options" role="group" aria-label="快捷份量">
                {portions.map((portion) => (
                  <button
                    className="ui-chip"
                    key={portion.label + ':' + portion.g}
                    type="button"
                    data-portion={portion.g}
                    aria-pressed={portion === activePortion}
                    onClick={() => changeAmount(String(menu ? portion.g / 100 : portion.g))}
                  >
                    {portion.label}
                    {!menu && !/克$/.test(portion.label) ? ' · ' + portion.g + '克' : ''} ·{' '}
                    {energy(previewNutrients(food.per100g, portion.g).kcal)}
                  </button>
                ))}
              </div>
              <GramsField
                label={menu ? '食用量（份）' : undefined}
                value={input}
                error={amountError}
                onChange={changeAmount}
              />
            </>
          )}
          <NutritionStrip nutrients={preview} />
          <MealField meal={meal} onChange={setMeal} />
        </fieldset>
        {error && (
          <p className="ui-error" role="alert">
            {error}
          </p>
        )}
        <button className="ui-button ui-button--primary" data-action="confirm-add" disabled={!!pending}>
          {pending === 'save'
            ? '正在保存…'
            : '添加到' + mealName(meal) + (preview ? ' · ' + energy(preview.kcal) : '')}
        </button>
      </form>
    </Sheet>
  );
}
