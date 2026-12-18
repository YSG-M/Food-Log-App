import { Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { errorMessage } from '../components/useRead';
import { createRecipe, RECIPE_LIMITS, updateRecipe, validateRecipe } from '../lib/recipes';
import type { Recipe } from '../lib/types';
import { IngredientPicker, IngredientRow, type IngredientDraft } from './RecipeIngredients';
import { RecipeTotals } from './RecipeTotals';

export function RecipeForm({
  recipe,
  ingredients = [],
  initialName,
  onSaved,
}: {
  recipe?: Recipe;
  ingredients?: IngredientDraft[];
  initialName: string;
  onSaved: (id: string) => void;
}) {
  const [name, setName] = useState(initialName);
  const [servings, setServings] = useState(String(recipe?.servings ?? 2));
  const cookedG = recipe?.cookedG ?? null;
  const [rows, setRows] = useState(ingredients);
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const input = {
      name: name.trim(),
      servings: Number(servings),
      cookedG: cookedG,
      ingredients: rows.map(({ food, amount }) => ({ foodId: food.id, g: Number(amount) })),
    };
    const validation = validateRecipe(input);
    if (validation) {
      setError(validation);
      return;
    }
    setSaving(true);
    setError('');
    try {
      const saved = recipe ? await updateRecipe(recipe.id, input) : await createRecipe(input);
      onSaved(saved.id);
    } catch (cause) {
      setError(errorMessage(cause, '菜谱没保存成功，请重试'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <form
        data-testid="recipe-builder"
        className="recipe-form"
        noValidate
        onSubmit={(event) => void submit(event)}
      >
        <fieldset className="plain-fields recipe-form" disabled={saving} onChange={() => setError('')}>
          <div className="panel form-stack">
            <label className="ui-field">
              菜名
              <input
                className="ui-input"
                value={name}
                maxLength={60}
                onChange={(event) => setName(event.target.value)}
                placeholder="例如 番茄炒蛋"
              />
            </label>

            <label className="ui-field">
              一盘约几人份
              <input
                className="ui-input"
                data-testid="recipe-servings"
                type="number"
                inputMode="numeric"
                min={RECIPE_LIMITS.servingsMin}
                max={RECIPE_LIMITS.servingsMax}
                value={servings}
                onChange={(event) => setServings(event.target.value)}
              />
            </label>
          </div>
          <RecipeTotals rows={rows} servings={Number(servings)} cookedG={cookedG} />
          <section aria-labelledby="ingredients-heading">
            <div className="recipe-section-head">
              <h2 id="ingredients-heading">食材</h2>
              <button
                className="ui-button"
                type="button"
                data-action="add-ingredient"
                disabled={rows.length >= RECIPE_LIMITS.ingredientsMax}
                onClick={() => setPicking(true)}
              >
                <Plus size={17} /> 添加食材
              </button>
            </div>
            {!rows.length && <p className="ui-state">添加这道菜用到的食材和用量。</p>}
            {!!rows.length && (
              <ul className="ui-list recipe-ingredients">
                {rows.map((row, index) => (
                  <IngredientRow
                    key={row.food.id + ':' + index}
                    row={row}
                    onAmount={(amount) => {
                      setError('');
                      setRows((current) =>
                        current.map((item, i) => (i === index ? { ...item, amount, hint: undefined } : item)),
                      );
                    }}
                    onRemove={() => {
                      setError('');
                      setRows((current) => current.filter((_, i) => i !== index));
                    }}
                  />
                ))}
              </ul>
            )}
          </section>
          {error && (
            <p className="ui-error" role="alert">
              {error}
            </p>
          )}
          <button className="ui-button ui-button--primary" data-action="save-recipe">
            {saving ? '正在保存…' : '保存菜谱'}
          </button>
        </fieldset>
      </form>
      {picking && (
        <IngredientPicker
          existing={rows.map(({ food }) => food.id)}
          onClose={() => setPicking(false)}
          onSelect={(row) => {
            setError('');
            setRows((current) => [...current, row]);
            setPicking(false);
          }}
        />
      )}
    </>
  );
}
