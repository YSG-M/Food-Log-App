import { MEALS } from '../lib/meals';
import type { Meal } from '../lib/types';

export function GramsField({
  label = '食用量（克）',
  value,
  onChange,
  error,
}: {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  error: string;
}) {
  return (
    <div className="ui-field">
      <label htmlFor="portion-grams">{label}</label>
      <input
        className="ui-input"
        data-testid="amount-input"
        id="portion-grams"
        inputMode="decimal"
        type="number"
        step="any"
        value={value}
        aria-invalid={!!error}
        aria-describedby={error ? 'portion-error' : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      {error && (
        <p className="ui-error" role="alert" id="portion-error">
          {error}
        </p>
      )}
    </div>
  );
}

export function MealField({ meal, onChange }: { meal: Meal; onChange: (meal: Meal) => void }) {
  return (
    <div className="ui-field">
      <label htmlFor="meal-picker">记录餐别</label>
      <select
        className="ui-input"
        id="meal-picker"
        data-testid="meal-picker"
        value={meal}
        onChange={(event) => {
          const match = MEALS.find(({ id }) => id === event.target.value);
          if (match) onChange(match.id);
        }}
      >
        {MEALS.map(({ id, name }) => (
          <option key={id} value={id} data-meal-option={id}>
            {name}
          </option>
        ))}
      </select>
    </div>
  );
}
