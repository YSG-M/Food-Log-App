import { useState, type FormEvent } from 'react';
import { SourceBadge } from '../components/nutrition';
import { GramsField, MealField } from '../components/PortionFields';
import { Sheet } from '../components/Sheet';
import { errorMessage } from '../components/useRead';
import { deleteEntry, updateEntry } from '../lib/log';
import type { Entry } from '../lib/types';
import { validateServings, validateGrams } from '../lib/validation';

export function EditEntry({
  entry,
  onClose,
  onDone,
}: {
  entry: Entry;
  onClose: () => void;
  onDone: (deleted: boolean) => void;
}) {
  const menu = entry.source === 'uk_menu';
  const [amount, setAmount] = useState(String(menu ? entry.g / 100 : entry.g));
  const [meal, setMeal] = useState(entry.meal);
  const [busy, setBusy] = useState(false);
  const [amountError, setAmountError] = useState('');
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validated = menu ? validateServings(amount) : validateGrams(amount);
    if (!validated.ok) {
      setAmountError(validated.message);
      return;
    }
    await mutate(() => updateEntry(entry.id, { g: validated.g, meal }), false);
  }

  async function mutate(action: () => Promise<unknown>, deleted: boolean) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await action();
      onDone(deleted);
    } catch (cause) {
      setError(errorMessage(cause, deleted ? '没删除成功，请重试' : '没保存成功，请重试'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet title="编辑记录" busy={busy} onClose={onClose}>
      <div className="sheet-food">
        <strong>{entry.foodName}</strong>
        <SourceBadge source={entry.source} />
      </div>
      <form className="form-stack" onSubmit={(event) => void submit(event)} noValidate>
        <fieldset disabled={busy} className="plain-fields form-stack">
          <GramsField
            label={menu ? '食用量（份）' : undefined}
            value={amount}
            error={amountError}
            onChange={(value) => {
              setAmount(value);
              setAmountError('');
            }}
          />
          <MealField meal={meal} onChange={setMeal} />
        </fieldset>
        {error && (
          <p className="ui-error" role="alert">
            {error}
          </p>
        )}
        <button className="ui-button ui-button--primary" disabled={busy}>
          {busy ? '处理中…' : '保存修改'}
        </button>
        <button
          className="ui-button delete-button"
          data-action="delete-entry"
          type="button"
          disabled={busy}
          onClick={() => void mutate(() => deleteEntry(entry.id), true)}
        >
          删除记录
        </button>
      </form>
    </Sheet>
  );
}
