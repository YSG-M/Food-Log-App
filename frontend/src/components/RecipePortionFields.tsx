import {
  BATCH_OPTIONS,
  recipePortionToGrams,
  SERVING_OPTIONS,
  servingLine,
  SHARE_OPTIONS,
  type RecipePortion,
} from '../lib/amounts';
import { previewNutrients } from '../lib/nutrition';
import type { Nutrients, ParsedQuery, RecipeInfo } from '../lib/types';
import { energy, number } from './nutrition';
import { GramsField } from './PortionFields';

const modes = [
  ['share', '按整盘比例'],
  ['servings', '按份数'],
  ['grams', '按克数'],
] as const;

export interface RecipePortionDraft {
  mode: RecipePortion['mode'];
  share: number;
  servings: string;
  grams: string;
  batch: number;
}

export function initialRecipePortion(recipe: RecipeInfo, parsed: ParsedQuery['amount']): RecipePortionDraft {
  const grams = parsed?.unit === 'g' && recipe.cookedG !== null;
  const servings = parsed?.unit === '份';
  return {
    mode: grams ? 'grams' : servings ? 'servings' : 'share',
    share: 1,
    servings: servings ? String(parsed.qty) : '1',
    grams: grams ? String(parsed.qty) : '100',
    batch: 1,
  };
}

export function recipeDraftToGrams(recipe: RecipeInfo, draft: RecipePortionDraft) {
  switch (draft.mode) {
    case 'share':
      return recipePortionToGrams(recipe, { mode: 'share', share: draft.share, batch: draft.batch });
    case 'servings':
      return recipePortionToGrams(recipe, { mode: 'servings', servings: Number(draft.servings) });
    case 'grams':
      return recipePortionToGrams(recipe, { mode: 'grams', g: Number(draft.grams) });
  }
}

export function RecipePortionFields({
  recipe,
  draft,
  nutrients,
  error,
  onChange,
}: {
  recipe: RecipeInfo;
  draft: RecipePortionDraft;
  nutrients: Nutrients;
  error: string;
  onChange: (draft: RecipePortionDraft) => void;
}) {
  const { mode, share, servings, grams, batch } = draft;
  const optionEnergy = (portion: RecipePortion) =>
    energy(previewNutrients(nutrients, recipePortionToGrams(recipe, portion)).kcal);
  const shareLabel = SHARE_OPTIONS.find((option) => option.share === share)?.label;
  const equivalent = share === 1 ? '整盘' : shareLabel + ' 盘';
  const equivalentServings = share * batch * recipe.servings;
  const roundedServings = Math.round(equivalentServings * 10) / 10;

  return (
    <div className="form-stack recipe-portion-fields">
      <div className="portion-options" role="group" aria-label="记录方式">
        {modes
          .filter(([id]) => id !== 'grams' || recipe.cookedG !== null)
          .map(([id, label]) => (
            <button
              className="ui-chip"
              key={id}
              type="button"
              data-portion-mode={id}
              aria-pressed={mode === id}
              onClick={() => onChange({ ...draft, mode: id })}
            >
              {label}
            </button>
          ))}
      </div>
      <label className="ui-field recipe-batch">
        这次做了几倍
        <select
          className="ui-input"
          data-testid="batch-multiplier"
          value={batch}
          onChange={(event) => onChange({ ...draft, batch: Number(event.target.value) })}
        >
          {BATCH_OPTIONS.map((option) => (
            <option key={option} value={option}>
              ×{option}
            </option>
          ))}
        </select>
      </label>
      <p className="recipe-serving-info" data-testid="serving-info">
        {servingLine(recipe, batch)} · {optionEnergy({ mode: 'servings', servings: 1 })}/份
        {mode === 'share' && (
          <span>
            {equivalent} {equivalentServings === roundedServings ? '=' : '≈'} {number(roundedServings)} 份
          </span>
        )}
      </p>
      <div className="portion-options" role="group" aria-label="快捷份量">
        {mode === 'share' &&
          SHARE_OPTIONS.map(({ label, share: value }) => (
            <button
              className="ui-chip"
              key={label}
              type="button"
              data-portion={label}
              aria-pressed={share === value}
              onClick={() => onChange({ ...draft, share: value })}
            >
              {label} · {optionEnergy({ mode: 'share', share: value, batch })}
            </button>
          ))}
        {mode === 'servings' &&
          SERVING_OPTIONS.map((value) => (
            <button
              className="ui-chip"
              key={value}
              type="button"
              data-portion={value}
              aria-pressed={Number(servings) === value}
              onClick={() => onChange({ ...draft, servings: String(value) })}
            >
              {value} 份 · {optionEnergy({ mode: 'servings', servings: value })}
            </button>
          ))}
        {mode === 'grams' && (
          <button
            className="ui-chip"
            type="button"
            data-portion="100"
            aria-pressed={Number(grams) === 100}
            onClick={() => onChange({ ...draft, grams: '100' })}
          >
            100 克 · {optionEnergy({ mode: 'grams', g: 100 })}
          </button>
        )}
      </div>
      {mode === 'servings' && (
        <label className="ui-field">
          自定义份数
          <input
            className="ui-input"
            type="number"
            inputMode="decimal"
            step="any"
            data-testid="amount-input"
            value={servings}
            aria-invalid={!!error}
            aria-describedby={error ? 'recipe-portion-error' : undefined}
            onChange={(event) => onChange({ ...draft, servings: event.target.value })}
          />
        </label>
      )}
      {mode === 'grams' && (
        <GramsField value={grams} error={error} onChange={(value) => onChange({ ...draft, grams: value })} />
      )}
      {mode !== 'grams' && error && (
        <p className="ui-error" role="alert" id="recipe-portion-error">
          {error}
        </p>
      )}
    </div>
  );
}
