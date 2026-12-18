import { useState } from 'react';
import { LoadError } from '../components/layout';
import { energy, number } from '../components/nutrition';
import { errorMessage, useRead } from '../components/useRead';
import { getBody, recalcTargets, saveProfile, TIERS } from '../lib/body';
import type { Body, Profile } from '../lib/types';
import { ProfileForm } from './ProfileForm';

export function BodySettings({ fallback }: { fallback: React.ReactNode }) {
  const { data, error, reload } = useRead(getBody);

  if (error) return <LoadError message={error} retry={reload} />;
  if (!data)
    return (
      <p className="ui-state ui-loading" role="status">
        正在读取身体资料…
      </p>
    );
  return <BodyDetails initial={data} fallback={fallback} />;
}

function BodyDetails({ initial, fallback }: { initial: Body; fallback: React.ReactNode }) {
  const [body, setBody] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const { heightCm, sex, birthYear, activity } = body.profile;
  const profileMissing = [heightCm, sex, birthYear, activity].includes(null);

  async function update(request: () => Promise<Body>, success: string) {
    setBusy(true);
    setMessage('');
    setError('');
    try {
      setBody(await request());
      setMessage(success);
    } catch (cause) {
      setError(errorMessage(cause, '没保存成功，请重试'));
    } finally {
      setBusy(false);
    }
  }

  function persist(profile: Profile, success: string) {
    void update(() => saveProfile(profile), success);
  }

  return (
    <div className="batch-stack">
      <section className="panel form-stack">
        <h2>身体资料</h2>
        <ProfileForm
          profile={body.profile}
          busy={busy}
          onSave={(profile) => persist(profile, '身体资料已保存')}
        />
      </section>
      <section className="panel form-stack">
        <h2>身体指标</h2>
        {!body.complete && (
          <p className="fine">{profileMissing ? '请先填写身体资料' : '记录体重后即可计算热量目标。'}</p>
        )}
        <dl className="batch-stats">
          <div>
            <dt>BMI</dt>
            <dd data-testid="bmi">{body.bmi ? number(body.bmi.value) : '—'}</dd>
            {body.bmi && <small>{body.bmi.category}</small>}
          </div>
          <div>
            <dt>基础代谢 BMR</dt>
            <dd data-testid="bmr">{body.bmr === null ? '—' : energy(body.bmr)}</dd>
          </div>
          <div>
            <dt>每日消耗 TDEE</dt>
            <dd data-testid="tdee">{body.tdee === null ? '—' : energy(body.tdee)}</dd>
          </div>
          <div>
            <dt>7 天平均体重</dt>
            <dd>{body.avg7Kg === null ? '—' : number(body.avg7Kg) + ' 公斤'}</dd>
          </div>
        </dl>
      </section>
      <section className="panel form-stack">
        <h2>目标</h2>
        <TargetTiers
          body={body}
          busy={busy}
          choose={(tier) => persist({ ...body.profile, tier }, '目标已保存')}
          recalc={() => void update(recalcTargets, '本周目标已更新')}
        />
        {!body.complete && !body.targets && fallback}
      </section>
      {busy && (
        <p className="fine" role="status">
          正在更新…
        </p>
      )}
      {message && (
        <p className="ui-notice" role="status">
          {message}
        </p>
      )}
      {error && (
        <p className="ui-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

const dayFormat = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Singapore', dateStyle: 'medium' });

function TargetTiers({
  body,
  busy,
  choose,
  recalc,
}: {
  body: Body;
  busy: boolean;
  choose: (tier: Profile['tier']) => void;
  recalc: () => void;
}) {
  const { targets, profile } = body;
  const previous = targets?.previous;
  return (
    <>
      <ul className="ui-list tier-list" aria-label="热量目标档位">
        {TIERS.map(({ id, name }) => {
          const tier = targets?.tiers[id];
          const selected = profile.tier === id;
          return (
            <li key={id}>
              <button
                type="button"
                className="ui-row tier-row"
                data-tier={id}
                aria-pressed={selected}
                disabled={busy || !targets}
                onClick={() => choose(id)}
              >
                <span className="row-copy">
                  <strong>{name}</strong>
                  {tier?.clamped && <small>已按最低热量限制调整</small>}
                  {id === 'muscle' && targets && (
                    <small>
                      蛋白质 {targets.proteinG.min}–{targets.proteinG.max} 克 / 天
                    </small>
                  )}
                </span>
                <span className="row-values">
                  <strong>{tier ? energy(tier.kcal) : '—'}</strong>
                  {selected && <span className="ui-badge">已选</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {targets && (
        <>
          <p className="fine">
            每周一自动更新 · 上次{' '}
            <time dateTime={targets.computedAt}>{dayFormat.format(new Date(targets.computedAt))}</time>
          </p>
          {previous && (
            <p className="fine">
              上周 {number(previous.kcal)} → 本周 {energy(targets.tiers[profile.tier].kcal)}
            </p>
          )}
          <button
            type="button"
            className="ui-button"
            data-action="recalc-targets"
            disabled={busy}
            onClick={recalc}
          >
            现在重新计算
          </button>
        </>
      )}
    </>
  );
}
