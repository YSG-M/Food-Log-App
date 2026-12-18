import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { number, weightChange } from '../components/nutrition';
import { formatDateLabel } from '../lib/dates';
import type { Trends } from '../lib/types';

const intake = 'var(--ui-focus)';
const target = 'var(--ui-warn)';
const axis = { fill: 'var(--ui-muted)', fontSize: 11 };
const tooltip = { background: 'var(--ui-card)', border: '1px solid var(--ui-line)', borderRadius: 10 };
const shortDate = (date: string) => date.slice(5).replace('-', '/');
const timestamp = (date: string) => Date.parse(date + 'T00:00:00Z');
const asDate = (value: number) => new Date(value).toISOString().slice(0, 10);

export function CalorieChart({ days }: { days: Trends['days'] }) {
  if (!days.some((day) => day.kcal !== null)) return <p className="ui-state">这段时间没有餐食记录</p>;
  return (
    <figure className="trend-figure" aria-label="每日热量摄入与目标">
      <figcaption className="fine">单位：千卡</figcaption>
      <ResponsiveContainer width="100%" height={214}>
        <ComposedChart data={days} margin={{ top: 8, right: 12 }}>
          <CartesianGrid vertical={false} stroke="var(--ui-line)" />
          <XAxis dataKey="date" tick={axis} tickFormatter={shortDate} minTickGap={18} />
          <YAxis tick={axis} width={40} tickFormatter={number} />
          <Tooltip contentStyle={tooltip} labelFormatter={(label) => formatDateLabel(String(label))} />
          <Legend />
          <Bar
            dataKey="kcal"
            name="摄入"
            fill={intake}
            radius={[3, 3, 0, 0]}
            maxBarSize={28}
            isAnimationActive={false}
          />
          <Line
            dataKey="targetKcal"
            name="目标"
            stroke={target}
            strokeDasharray="5 4"
            strokeWidth={2}
            dot={days.length === 1}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </figure>
  );
}

export function WeightChart({ weights, change }: Pick<Trends, 'weights' | 'change'>) {
  const points = weights.map((item) => ({ ...item, time: timestamp(item.date) }));
  const single = points.length === 1;
  const ticks = single ? points.map(({ time }) => time) : undefined;
  return (
    <section className="panel form-stack" data-testid="weight-chart">
      <h2>体重趋势</h2>
      {points.length === 0 ? (
        <p className="ui-state">这段时间没有体重记录</p>
      ) : (
        <figure className="trend-figure" aria-label="体重记录与 7 天平均">
          <figcaption className="fine">单位：公斤</figcaption>
          <ResponsiveContainer width="100%" height={214}>
            <LineChart data={points} margin={{ top: 8, right: 12 }}>
              <CartesianGrid vertical={false} stroke="var(--ui-line)" />
              <XAxis
                dataKey="time"
                type="number"
                domain={['dataMin', 'dataMax']}
                ticks={ticks}
                tick={axis}
                tickFormatter={(value: number) => shortDate(asDate(value))}
                minTickGap={18}
              />
              <YAxis
                domain={['dataMin - 0.5', 'dataMax + 0.5']}
                tick={axis}
                width={40}
                tickFormatter={number}
              />
              <Tooltip
                contentStyle={tooltip}
                labelFormatter={(value) => formatDateLabel(asDate(Number(value)))}
              />
              <Legend />
              <Line
                dataKey="avg7"
                name="7 天平均"
                stroke={intake}
                strokeWidth={2}
                dot={single}
                isAnimationActive={false}
              />
              <Line
                dataKey="kg"
                name="体重记录"
                legendType="circle"
                stroke={target}
                strokeWidth={0}
                dot={{ fill: target, r: 3 }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </figure>
      )}
      <dl className="batch-stats">
        <div>
          <dt>较 7 天前</dt>
          <dd>{weightChange(change.vs7)}</dd>
        </div>
        <div>
          <dt>较 30 天前</dt>
          <dd>{weightChange(change.vs30)}</dd>
        </div>
      </dl>
    </section>
  );
}
