import { useState, type FormEvent } from 'react';
import { GramsField } from '../components/PortionFields';
import { Sheet } from '../components/Sheet';
import { errorMessage } from '../components/useRead';
import { previewNutrients } from '../lib/nutrition';
import { deleteManualFood, editManualFood, createManualFood, type ManualFoodInput } from '../lib/foods';
import type { Food, ParsedQuery } from '../lib/types';
import { validateGrams } from '../lib/validation';

export function ManualFood({
  existing,
  query,
  onClose,
  onCreated,
  onDeleted,
}: {
  existing?: Food;
  query: ParsedQuery;
  onClose: () => void;
  onDeleted?: () => void;
  onCreated: (food: Food, g: number) => void;
}) {
  const [mode, setMode] = useState<ManualFoodInput['mode']>(
    existing?.source === 'estimate' ? 'estimate' : 'label',
  );
  const parsedAmount = query.amount;
  const needsGrams = parsedAmount && !['g', '克'].includes(parsedAmount.unit);
  const [amount, setAmount] = useState(() => {
    if (existing) return String(existing.portions[0]?.g ?? 100);
    if (!parsedAmount) return '100';
    return needsGrams ? '' : String(parsedAmount.qty);
  });
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [amountError, setAmountError] = useState('');
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const validated = validateGrams(amount);
    if (!validated.ok) {
      setAmountError(validated.message);
      return;
    }
    const fields = new FormData(event.currentTarget);
    const name = String(fields.get('foodName') ?? '').trim();
    if (!name) {
      setError('请输入食物名称');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const input = manualInput(fields, mode, name, validated.g);
      const food = existing ? await editManualFood(existing.id, input) : await createManualFood(input);
      onCreated(food, validated.g);
    } catch (cause) {
      setError(errorMessage(cause, '没保存成功，请重试'));
    } finally {
      setBusy(false);
    }
  }

  async function removeFood() {
    if (busy || !existing || !onDeleted) return;
    setBusy(true);
    setError('');
    try {
      await deleteManualFood(existing.id);
      onDeleted();
    } catch (cause) {
      setError(errorMessage(cause, '没删除成功，请重试'));
      setBusy(false);
    }
  }

  return (
    <Sheet title={existing ? '编辑食物' : '手动输入'} busy={busy} onClose={onClose}>
      <p className="fine">
        {existing ? '修改会用于以后添加，不改变过去的餐食记录。' : '先保存一份的资料，下一步再填实际食用量。'}
      </p>
      <form id="manual-form" className="form-stack" onSubmit={(event) => void submit(event)}>
        <fieldset className="plain-fields form-stack" disabled={busy}>
          <div className="portion-options" role="group" aria-label="热量输入方式">
            <button
              type="button"
              data-manual-mode="label"
              className="ui-chip"
              aria-pressed={mode === 'label'}
              onClick={() => setMode('label')}
            >
              按营养标签
            </button>
            <button
              type="button"
              data-manual-mode="estimate"
              className="ui-chip"
              aria-pressed={mode === 'estimate'}
              onClick={() => setMode('estimate')}
            >
              按每份热量
            </button>
          </div>
          <div className="ui-field">
            <label htmlFor="manual-name">食物名称</label>
            <input
              className="ui-input"
              id="manual-name"
              name="foodName"
              required
              maxLength={60}
              defaultValue={query.name}
            />
          </div>
          {needsGrams && (
            <p className="fine">
              请输入「{parsedAmount.qty}
              {parsedAmount.unit}」对应的克数。
            </p>
          )}
          <GramsField
            label="每份重量（克）"
            value={amount}
            error={amountError}
            onChange={(value) => {
              setAmount(value);
              setAmountError('');
            }}
          />
          {mode === 'label' ? (
            <LabelFields food={existing?.source === 'mine' ? existing : undefined} />
          ) : (
            <NumericField
              initial={
                existing ? previewNutrients(existing.per100g, existing.portions[0]?.g ?? 100).kcal : undefined
              }
              name="totalKcal"
              label="每份热量（千卡）"
              max={10000}
              required
            />
          )}
        </fieldset>
        {error && (
          <p className="ui-error" role="alert">
            {error}
          </p>
        )}
        <button className="ui-button ui-button--primary" disabled={busy}>
          {busy ? '正在保存…' : existing ? '保存修改' : '保存食物并预览添加'}
        </button>
      </form>
      {existing && onDeleted && (
        <div className="form-stack manual-delete">
          {confirmDelete ? (
            <>
              <p className="fine">确定从食物库删除「{existing.name}」？已记录的餐食会保留。</p>
              <div className="ui-cluster">
                <button
                  type="button"
                  className="ui-button"
                  disabled={busy}
                  onClick={() => setConfirmDelete(false)}
                >
                  取消
                </button>
                <button
                  type="button"
                  className="ui-button delete-button"
                  disabled={busy}
                  onClick={() => void removeFood()}
                >
                  确认删除
                </button>
              </div>
            </>
          ) : (
            <button
              type="button"
              className="ui-button delete-button"
              disabled={busy}
              onClick={() => setConfirmDelete(true)}
            >
              删除食物
            </button>
          )}
        </div>
      )}
    </Sheet>
  );
}

function manualInput(
  fields: FormData,
  mode: ManualFoodInput['mode'],
  name: string,
  g: number,
): ManualFoodInput {
  if (mode === 'estimate') return { mode, name, g, totalKcal: Number(fields.get('totalKcal')) };
  const optional = (key: string) => {
    const value = fields.get(key);
    return value ? Number(value) : undefined;
  };
  return {
    mode,
    g,
    name,
    per100g: {
      kcal: Number(fields.get('kcal')),
      proteinG: optional('proteinG'),
      fatG: optional('fatG'),
      carbsG: optional('carbsG'),
      sodiumMg: optional('sodiumMg'),
    },
  };
}

function LabelFields({ food }: { food?: Food }) {
  return (
    <fieldset className="manual-values">
      <legend>每 100 克的营养值</legend>
      <p className="fine">热量必填，其余可选填。</p>
      <div className="manual-grid">
        <NumericField
          initial={food?.per100g.kcal ?? undefined}
          name="kcal"
          label="热量（千卡）"
          max={900}
          required
        />
        <NumericField
          initial={food?.per100g.proteinG ?? undefined}
          name="proteinG"
          label="蛋白质（克）"
          max={100}
        />
        <NumericField
          initial={food?.per100g.carbsG ?? undefined}
          name="carbsG"
          label="碳水（克）"
          max={100}
        />
        <NumericField initial={food?.per100g.fatG ?? undefined} name="fatG" label="脂肪（克）" max={100} />
        <NumericField
          initial={food?.per100g.sodiumMg ?? undefined}
          name="sodiumMg"
          label="钠（毫克）"
          max={50000}
        />
      </div>
    </fieldset>
  );
}

function NumericField({
  initial,
  name,
  label,
  max,
  required = false,
}: {
  initial?: number;
  name: string;
  label: string;
  max: number;
  required?: boolean;
}) {
  const id = 'manual-' + name;
  return (
    <div className="ui-field">
      <label htmlFor={id}>{label}</label>
      <input
        className="ui-input"
        id={id}
        defaultValue={initial}
        name={name}
        type="number"
        min="0"
        max={max}
        step="any"
        inputMode="decimal"
        required={required}
        data-testid={name === 'kcal' ? 'manual-per100-kcal' : undefined}
      />
    </div>
  );
}
