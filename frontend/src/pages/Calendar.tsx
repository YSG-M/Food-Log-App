import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useCallback } from 'react';
import { Link, useParams } from 'react-router';
import { LoadError } from '../components/layout';
import { energy, number, weightChange } from '../components/nutrition';
import { useRead } from '../components/useRead';
import { addMonths, dayMarkers, getMonth, monthOf, STATUS_LABEL, TAGS, WEIGHT_EMOJI } from '../lib/calendar';
import { addDays, formatDateLabel } from '../lib/dates';
import type { CalendarDay, CalendarMonth } from '../lib/types';

const weekdays = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
const firstMonth = '2020-01';

export function Calendar({ today }: { today: string }) {
  const current = monthOf(today);
  const last = addMonths(current, 1);
  const { month: requested = current } = useParams();
  const valid = /^\d{4}-(0[1-9]|1[0-2])$/.test(requested) && requested >= firstMonth && requested <= last;
  const month = valid ? requested : current;
  const read = useCallback(() => getMonth(month), [month]);
  const { data, error, reload } = useRead(read);
  return (
    <section className="ui-stack" data-screen="calendar">
      <header className="page-heading">
        <h1>日历</h1>
        <div className="date-control">
          <MonthLink month={month} direction={-1} disabled={month === firstMonth} />
          <time dateTime={month} aria-live="polite">
            {month.slice(0, 4)}年{Number(month.slice(5))}月
          </time>
          <MonthLink month={month} direction={1} disabled={month === last} />
        </div>
      </header>
      {error && <LoadError message={error} retry={reload} />}
      {!data && !error && (
        <p className="ui-state ui-loading" role="status">
          正在读取日历…
        </p>
      )}
      {data && <MonthView data={data} today={today} />}
    </section>
  );
}

function MonthLink({ month, direction, disabled }: { month: string; direction: -1 | 1; disabled: boolean }) {
  const Icon = direction < 0 ? ChevronLeft : ChevronRight;
  const label = direction < 0 ? '上个月' : '下个月';
  return disabled ? (
    <button type="button" className="icon-button" aria-label={label} disabled>
      <Icon size={20} />
    </button>
  ) : (
    <Link className="icon-button" aria-label={label} to={'/calendar/' + addMonths(month, direction)}>
      <Icon size={20} />
    </Link>
  );
}

function MonthView({ data, today }: { data: CalendarMonth; today: string }) {
  const { summary, days, weeks } = data;
  const byDate = new Map(days.map((day) => [day.date, day]));
  return (
    <>
      <section className="panel form-stack">
        <h2>本月汇总</h2>
        <dl className="batch-stats calendar-summary" data-testid="month-summary">
          <div>
            <dt>日均热量</dt>
            <dd>{summary.avgKcal === null ? '—' : energy(summary.avgKcal)}</dd>
          </div>
          <div>
            <dt>已记录</dt>
            <dd>{summary.logged} 天</dd>
          </div>
          {(['on', 'over', 'under'] as const).map((status) => (
            <div key={status}>
              <dt>{STATUS_LABEL[status]}</dt>
              <dd>{summary[status]} 天</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="panel calendar-panel" aria-label="每日热量记录">
        <div className="calendar-week calendar-weekdays" aria-hidden="true">
          {weekdays.map((day) => (
            <span key={day}>{day}</span>
          ))}
        </div>
        {weeks.map((week) => (
          <div key={week.weekStart} className="calendar-week">
            {weekdays.map((_, index) => {
              const date = addDays(week.weekStart, index);
              const day = byDate.get(date);
              return day ? (
                <DayCell key={date} day={day} today={today} />
              ) : (
                <span key={date} aria-hidden="true" />
              );
            })}
            <div className="week-summary fine" data-testid="week-summary">
              <span>
                周均 <b>{week.avgKcal === null ? '—' : energy(week.avgKcal)}</b>
              </span>
              <span>
                体重较上周 <b>{weightChange(week.weightChangeKg)}</b>
              </span>
            </div>
          </div>
        ))}
        <ul className="ui-cluster calendar-legend fine" aria-label="日历标记说明">
          <li>{WEIGHT_EMOJI} 体重</li>
          {TAGS.map(({ id, emoji, name }) => (
            <li key={id}>
              {emoji} {name}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

function DayCell({ day, today }: { day: CalendarDay; today: string }) {
  const { date, kcal, status, weightKg, tags } = day;
  const hasWeight = weightKg !== null;
  const markers = dayMarkers(hasWeight, tags);
  const label = STATUS_LABEL[status];
  const dayOfMonth = Number(date.slice(-2));
  if (date > today)
    return (
      <span className="calendar-day calendar-day-future">
        <strong>{dayOfMonth}</strong>
      </span>
    );
  const description = [
    formatDateLabel(date),
    kcal === null ? null : energy(kcal),
    label,
    hasWeight ? '有体重记录' : null,
    ...TAGS.filter(({ id }) => tags.includes(id)).map(({ name }) => name),
  ]
    .filter(Boolean)
    .join('，');
  return (
    <Link
      className="calendar-day"
      to={'/?date=' + date}
      aria-label={description}
      aria-current={date === today ? 'date' : undefined}
      data-day-status={status}
      data-has-weight={hasWeight ? '' : undefined}
    >
      <strong>{dayOfMonth}</strong>
      <span className="calendar-energy">{kcal === null ? '—' : number(Math.round(kcal))}</span>
      <span className="calendar-status">{label}</span>
      <span className="calendar-markers" aria-hidden="true">
        {markers.shown.map((marker) => (
          <span key={marker}>{marker}</span>
        ))}
        {markers.more > 0 && <span>+{markers.more}</span>}
      </span>
    </Link>
  );
}
