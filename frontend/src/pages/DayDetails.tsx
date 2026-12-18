import { Check, NotebookPen, Scale } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { number } from '../components/nutrition';
import { Sheet } from '../components/Sheet';
import { errorMessage } from '../components/useRead';
import { deleteWeight, logWeight, validateKg } from '../lib/body';
import { NOTE_MAX, saveDayNote, TAGS } from '../lib/calendar';
import { formatDateLabel } from '../lib/dates';
import type { Day, DayNote, DayTag } from '../lib/types';

export function DayDetails({ day, reload }: { day: Day; reload: () => void }) {
  const [sheet, setSheet] = useState<'weight' | 'note'>();
  const { date, weightKg, note } = day;
  const weightLabel = weightKg === null ? null : number(weightKg) + ' 公斤';
  const [conversion, setConversion] = useState({ unit: 'kJ', input: '' });
  function converter(unit: 'kJ' | 'kcal') {
    const { input } = conversion;
    const value = Number(input);
    const converted = unit === 'kJ' ? value * 4.184 : value / 4.184;
    const display =
      unit === conversion.unit
        ? input
        : input && Number.isFinite(converted)
          ? String(Number(converted.toFixed(3)))
          : '';
    return (
      <label className="energy-converter">
        <input
          type="text"
          inputMode="decimal"
          placeholder="换算"
          value={display}
          onFocus={(event) => event.target.select()}
          onChange={(event) => {
            const text = event.target.value.replace(',', '.');
            if (/^\d{0,8}(?:\.\d{0,4})?$/.test(text)) setConversion({ unit, input: text });
          }}
        />
        {unit}
      </label>
    );
  }
  const close = () => setSheet(undefined);
  const done = () => {
    close();
    reload();
  };

  return (
    <section className="panel form-stack day-details" aria-label="当天体重与备注">
      <div className="day-action">
        <button
          type="button"
          className="ui-button weight-action"
          data-action="log-weight"
          aria-label={weightLabel ? '修改体重，当前 ' + weightLabel : undefined}
          onClick={() => setSheet('weight')}
        >
          {weightLabel ? (
            <strong data-testid="weight-today">{weightLabel}</strong>
          ) : (
            <>
              <Scale size={17} aria-hidden="true" />
              记录体重
            </>
          )}
        </button>
        {converter('kJ')}
      </div>
      <div className="day-action">
        <button
          type="button"
          className="ui-button"
          data-action="edit-day-tags"
          onClick={() => setSheet('note')}
        >
          <NotebookPen size={17} aria-hidden="true" />
          标签与备注
        </button>
        {converter('kcal')}
        <span className="fine day-tags">
          {TAGS.filter((tag) => note?.tags.includes(tag.id)).map((tag) => (
            <span key={tag.id}>
              {tag.emoji} {tag.name}
            </span>
          ))}
        </span>
      </div>
      {note?.note && <p className="fine day-note">{note.note}</p>}
      {sheet === 'weight' && (
        <WeightSheet date={date} weightKg={weightKg ?? null} close={close} done={done} />
      )}
      {sheet === 'note' && (
        <NoteSheet date={date} initial={note ?? { tags: [], note: '' }} close={close} done={done} />
      )}
    </section>
  );
}

function WeightSheet({
  date,
  weightKg,
  close,
  done,
}: {
  date: string;
  weightKg: number | null;
  close: () => void;
  done: () => void;
}) {
  const [value, setValue] = useState(String(weightKg ?? ''));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function write(request: () => Promise<unknown>) {
    setBusy(true);
    setError('');
    try {
      await request();
      done();
    } catch (cause) {
      setError(errorMessage(cause, '体重记录未更新，请重试'));
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = validateKg(value);
    if (result.ok) void write(() => logWeight(date, result.kg));
    else setError(result.message);
  }

  return (
    <Sheet title="记录体重" busy={busy} onClose={close}>
      <form className="form-stack" onSubmit={submit}>
        <p className="fine">{formatDateLabel(date)}</p>
        <label className="ui-field">
          体重（公斤）
          <input
            className="ui-input"
            type="text"
            inputMode="decimal"
            value={value}
            readOnly={busy}
            aria-invalid={!!error}
            aria-describedby={error ? 'weight-error' : undefined}
            onChange={(event) => {
              setValue(event.target.value);
              setError('');
            }}
          />
        </label>
        {error && (
          <p id="weight-error" className="ui-error" role="alert">
            {error}
          </p>
        )}
        <button className="ui-button ui-button--primary" disabled={busy}>
          {busy ? '正在更新…' : '保存体重'}
        </button>
        {weightKg !== null && (
          <button
            type="button"
            className="ui-button delete-button"
            disabled={busy}
            onClick={() => void write(() => deleteWeight(date))}
          >
            删除体重记录
          </button>
        )}
      </form>
    </Sheet>
  );
}

function NoteSheet({
  date,
  initial,
  close,
  done,
}: {
  date: string;
  initial: DayNote;
  close: () => void;
  done: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function toggle(tag: DayTag) {
    setDraft(({ tags, note }) => ({
      note,
      tags: tags.includes(tag) ? tags.filter((id) => id !== tag) : [...tags, tag],
    }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await saveDayNote(date, draft);
      done();
    } catch (cause) {
      setError(errorMessage(cause, '备注没保存成功，请重试'));
      setBusy(false);
    }
  }

  return (
    <Sheet title="标签与备注" busy={busy} onClose={close}>
      <form className="form-stack" onSubmit={(event) => void submit(event)}>
        <p className="fine">{formatDateLabel(date)}</p>
        <div className="ui-cluster day-tag-options" role="group" aria-label="当天标签">
          {TAGS.map(({ id, name, emoji }) => (
            <button
              key={id}
              type="button"
              className="ui-chip"
              disabled={busy}
              aria-pressed={draft.tags.includes(id)}
              onClick={() => toggle(id)}
            >
              <span className="day-tag-icon" aria-hidden="true">
                {draft.tags.includes(id) ? <Check size={16} strokeWidth={3} /> : emoji}
              </span>
              {name}
            </button>
          ))}
        </div>
        <label className="ui-field">
          备注
          <textarea
            className="ui-input"
            rows={3}
            value={draft.note}
            readOnly={busy}
            maxLength={NOTE_MAX}
            aria-describedby="note-length"
            onChange={(event) => {
              const note = event.target.value;
              setDraft((current) => ({ ...current, note }));
            }}
          />
        </label>
        <p id="note-length" className="fine">
          {draft.note.length} / {NOTE_MAX} 字
        </p>
        {error && (
          <p className="ui-error" role="alert">
            {error}
          </p>
        )}
        <button className="ui-button ui-button--primary" disabled={busy}>
          {busy ? '正在保存…' : '保存标签与备注'}
        </button>
      </form>
    </Sheet>
  );
}
