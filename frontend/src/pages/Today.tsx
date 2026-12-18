import { ChevronLeft, ChevronRight, Coffee, Cookie, Moon, Plus, Sun, Utensils } from 'lucide-react';
import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { Link } from 'react-router';
import { LoadError } from '../components/layout';
import { energy, grams, number, SourceBadge } from '../components/nutrition';
import { errorMessage, useRead } from '../components/useRead';
import { addDays, formatDateLabel } from '../lib/dates';
import { getDay, restoreEntry } from '../lib/log';
import { MEALS } from '../lib/meals';
import type { Day, Entry, Meal } from '../lib/types';
import { DayDetails } from './DayDetails';
import { EditEntry } from './EditEntry';

const mealIcons = { breakfast: Coffee, lunch: Sun, dinner: Moon, extra: Utensils, snack_drink: Cookie };
const UNDO_MS = 5000;

export function Today({
  date,
  currentDay,
  onDate,
}: {
  date: string;
  currentDay: string;
  onDate: (date: string) => void;
}) {
  const read = useCallback(() => getDay(date), [date]);
  const { data: day, error, reload } = useRead(read);
  const [editing, setEditing] = useState<Entry>();
  const [undo, setUndo] = useState<{ entry: Entry; expiresAt: number }>();
  const [restoring, setRestoring] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!undo || restoring) return;
    const timer = window.setTimeout(() => setUndo(undefined), Math.max(0, undo.expiresAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [undo, restoring]);

  async function restore() {
    if (!undo || restoring || Date.now() >= undo.expiresAt) return;
    setRestoring(true);
    try {
      await restoreEntry(undo.entry.id);
      setUndo(undefined);
      setNotice('记录已恢复');
      reload();
    } catch (cause) {
      setNotice(errorMessage(cause, '恢复失败，请重试'));
    } finally {
      setRestoring(false);
    }
  }

  function finishEdit(deleted: boolean) {
    if (deleted && editing) {
      setNotice('');
      setUndo({ entry: editing, expiresAt: Date.now() + UNDO_MS });
    }
    setEditing(undefined);
    reload();
  }

  return (
    <section data-screen="today">
      <header className="page-heading">
        <h1>{date === currentDay ? '今天' : '每日记录'}</h1>
        <div className="date-control">
          <button
            type="button"
            className="icon-button"
            aria-label="前一天"
            onClick={() => onDate(addDays(date, -1))}
          >
            <ChevronLeft size={20} />
          </button>
          <time dateTime={date} aria-live="polite">
            {formatDateLabel(date)}
          </time>
          <button
            type="button"
            className="icon-button"
            aria-label="后一天"
            disabled={date >= currentDay}
            onClick={() => onDate(addDays(date, 1))}
          >
            <ChevronRight size={20} />
          </button>
        </div>
      </header>
      {error && <LoadError message={error} retry={reload} />}
      {!day && !error && (
        <p className="ui-state ui-loading" role="status">
          正在读取餐食记录…
        </p>
      )}
      {day && (
        <>
          <DailyTotals day={day} />
          <DayDetails key={day.date} day={day} reload={reload} />
          <h2 className="section-title">餐食记录</h2>
          <div className="meal-list">
            {MEALS.map(({ id, name }) => (
              <MealCard
                key={id}
                date={date}
                meal={id}
                name={name}
                group={day.meals[id]}
                onEdit={setEditing}
              />
            ))}
          </div>
        </>
      )}
      {editing?.date === date && (
        <EditEntry entry={editing} onClose={() => setEditing(undefined)} onDone={finishEdit} />
      )}
      {undo && (
        <div className="undo-toast">
          <span role="status">{undo.entry.foodName}已删除</span>
          <button className="ui-button" type="button" disabled={restoring} onClick={() => void restore()}>
            {restoring ? '恢复中…' : '撤销'}
          </button>
        </div>
      )}
      {notice && (
        <p className="ui-notice" role="status">
          {notice}
        </p>
      )}
    </section>
  );
}

function DailyTotals({ day }: { day: Day }) {
  const { totals, targetKcal, partlyUnknown } = day;
  const entries = Object.values(day.meals).flatMap((m) => m.entries);
  const incomplete = entries.filter(
    ({ nutrients: n }) => n.proteinG === null || n.carbsG === null || n.fatG === null,
  );
  const missingEnergy = incomplete.reduce((sum, e) => sum + e.nutrients.kcal, 0);
  const remaining = targetKcal - totals.kcal;
  const percent = Math.round((totals.kcal / targetKcal) * 100);
  const macros = [
    {
      id: 'protein',
      name: '蛋白质',
      value: entries.length && entries.every((e) => e.nutrients.proteinG === null) ? null : totals.proteinG,
    },
    {
      id: 'carbs',
      name: '碳水',
      value: entries.length && entries.every((e) => e.nutrients.carbsG === null) ? null : totals.carbsG,
    },
    {
      id: 'fat',
      name: '脂肪',
      value: entries.length && entries.every((e) => e.nutrients.fatG === null) ? null : totals.fatG,
    },
  ];
  const knownGrams = macros.reduce((sum, macro) => sum + (macro.value ?? 0), 0);

  return (
    <section className="daily-totals" aria-label="当天营养汇总">
      <div className="energy-summary">
        <div>
          <p>还可摄入</p>
          <div className="remaining">
            <strong data-testid="kcal-remaining">{number(remaining)}</strong>
            <span>千卡</span>
          </div>
          <p className="energy-meta">
            <span>
              已吃 <b data-testid="kcal-eaten">{number(totals.kcal)}</b>
            </span>
            <span>
              目标 <b data-testid="kcal-target">{number(targetKcal)}</b>
            </span>
          </p>
        </div>
        <div className="energy-ring" style={{ '--used': Math.min(percent, 100) + '%' } as CSSProperties}>
          <span aria-label={'已摄入目标的 ' + percent + '%'}>{percent}%</span>
        </div>
      </div>
      <dl className="macros">
        {macros.map(({ id, name, value }) => (
          <div key={id}>
            <dt>{name}</dt>
            <dd>{grams(value)}</dd>
            <progress
              data-macro={id}
              max={knownGrams || 1}
              value={value ?? 0}
              hidden={value === null}
              aria-label={name + '占已知宏量营养素重量的比例'}
            />
          </div>
        ))}
      </dl>
      {partlyUnknown && (
        <p className="fine unknown-note">
          有 {incomplete.length} 项餐食（{energy(missingEnergy)}
          ）营养数据不全。热量已计入，三项营养素只合计已知值。
        </p>
      )}
    </section>
  );
}

function MealCard({
  date,
  meal,
  name,
  group,
  onEdit,
}: {
  date: string;
  meal: Meal;
  name: string;
  group: Day['meals'][Meal];
  onEdit: (entry: Entry) => void;
}) {
  const Icon = mealIcons[meal];
  return (
    <section className="meal-card" data-meal={meal}>
      <header className="meal-head">
        <span className="meal-icon">
          <Icon size={19} />
        </span>
        <h3>{name}</h3>
        {!!group.entries.length && <span className="fine">{energy(group.kcal)}</span>}
        <Link
          className="icon-button meal-add"
          to={'/add?meal=' + meal + '&date=' + date}
          data-action="add-food"
          aria-label={'添加到' + name}
        >
          <Plus size={20} />
        </Link>
      </header>
      {!!group.entries.length && (
        <ul className="entry-list">
          {group.entries.map((entry) => (
            <li key={entry.id}>
              <button type="button" className="entry-row" onClick={() => onEdit(entry)}>
                <span className="row-copy">
                  <strong>{entry.foodName}</strong>
                  <small>{entry.source === 'uk_menu' ? entry.g / 100 + ' 份' : grams(entry.g)}</small>
                </span>
                <span className="row-values">
                  <strong>{energy(entry.nutrients.kcal)}</strong>
                  <SourceBadge source={entry.source} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
