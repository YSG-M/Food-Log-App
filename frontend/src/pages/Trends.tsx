import { useCallback, useState } from 'react';
import { LoadError } from '../components/layout';
import { energy, grams } from '../components/nutrition';
import { useRead } from '../components/useRead';
import { getTrends, TAGS } from '../lib/calendar';
import type { DayTag } from '../lib/types';
import { CalorieChart, WeightChart } from './TrendCharts';

const ranges = [7, 30, 90] as const;

export function Trends() {
  const [range, setRange] = useState<(typeof ranges)[number]>(7);
  const [tag, setTag] = useState<DayTag>();
  const read = useCallback(() => getTrends(range, tag), [range, tag]);
  const { data, error, reload } = useRead(read);
  return (
    <section className="ui-stack" data-screen="trends">
      <header className="page-heading">
        <h1>趋势</h1>
      </header>
      <div className="ui-cluster" role="group" aria-label="趋势时间范围">
        {ranges.map((days) => (
          <button
            key={days}
            className="ui-chip"
            type="button"
            aria-pressed={days === range}
            onClick={() => setRange(days)}
          >
            {days} 天
          </button>
        ))}
      </div>
      <div className="ui-cluster" role="group" aria-label="饮食标签筛选" data-testid="tag-filter">
        <button className="ui-chip" type="button" aria-pressed={!tag} onClick={() => setTag(undefined)}>
          全部饮食
        </button>
        {TAGS.map(({ id, name, emoji }) => (
          <button
            key={id}
            className="ui-chip"
            type="button"
            aria-pressed={tag === id}
            onClick={() => setTag(id)}
          >
            <span aria-hidden="true">{emoji}</span> {name}
          </button>
        ))}
      </div>
      {error && <LoadError message={error} retry={reload} />}
      {!data && !error && (
        <p className="ui-state ui-loading" role="status">
          正在读取趋势…
        </p>
      )}
      {data && (
        <>
          <section className="panel form-stack">
            <h2>热量摄入与目标</h2>
            <CalorieChart days={data.days} />
            <dl className="batch-stats">
              <div>
                <dt>日均热量</dt>
                <dd>{data.avg.kcal === null ? '—' : energy(data.avg.kcal)}</dd>
              </div>
              <div>
                <dt>日均蛋白质</dt>
                <dd>{grams(data.avg.proteinG)}</dd>
              </div>
              <div>
                <dt>日均碳水</dt>
                <dd>{grams(data.avg.carbsG)}</dd>
              </div>
              <div>
                <dt>日均脂肪</dt>
                <dd>{grams(data.avg.fatG)}</dd>
              </div>
            </dl>
          </section>
          <WeightChart weights={data.weights} change={data.change} />
        </>
      )}
    </section>
  );
}
