import { useState, type FormEvent } from 'react';
import { ACTIVITIES, SEXES, validateProfile } from '../lib/body';
import { todaySG } from '../lib/dates';
import type { Profile } from '../lib/types';

export function ProfileForm({
  profile,
  busy,
  onSave,
}: {
  profile: Profile;
  busy: boolean;
  onSave: (profile: Profile) => void;
}) {
  const [height, setHeight] = useState(String(profile.heightCm ?? ''));
  const [birthYear, setBirthYear] = useState(String(profile.birthYear ?? ''));
  const [sex, setSex] = useState<Profile['sex']>(profile.sex);
  const [activity, setActivity] = useState<Profile['activity']>(profile.activity);
  const [error, setError] = useState('');
  const activityHint = ACTIVITIES.find((option) => option.id === activity)?.hint;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next: Profile = {
      ...profile,
      heightCm: height === '' ? null : Number(height),
      birthYear: birthYear === '' ? null : Number(birthYear),
      sex,
      activity,
    };
    const problem = validateProfile(next, Number(todaySG().slice(0, 4)));
    setError(problem ?? '');
    if (!problem) onSave(next);
  }

  return (
    <form onSubmit={submit} className="form-stack" noValidate>
      <fieldset className="plain-fields profile-fields" disabled={busy} onChange={() => setError('')}>
        <label className="ui-field">
          身高（厘米）
          <input
            className="ui-input"
            type="number"
            inputMode="decimal"
            step="any"
            value={height}
            onChange={(event) => setHeight(event.target.value)}
          />
        </label>
        <label className="ui-field">
          性别
          <select
            className="ui-input"
            value={sex ?? ''}
            onChange={(event) => setSex(SEXES.find((option) => option.id === event.target.value)?.id ?? null)}
          >
            <option value="">请选择</option>
            {SEXES.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="ui-field">
          出生年份
          <input
            className="ui-input"
            type="number"
            inputMode="numeric"
            value={birthYear}
            onChange={(event) => setBirthYear(event.target.value)}
          />
        </label>
        <label className="ui-field">
          活动量
          <select
            className="ui-input"
            value={activity ?? ''}
            aria-describedby="activity-description"
            onChange={(event) =>
              setActivity(ACTIVITIES.find((option) => option.id === event.target.value)?.id ?? null)
            }
          >
            <option value="">请选择</option>
            {ACTIVITIES.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
          <small id="activity-description" className="fine">
            {activityHint}
          </small>
        </label>
      </fieldset>
      {error && (
        <p className="ui-error" role="alert">
          {error}
        </p>
      )}
      <button className="ui-button ui-button--primary" disabled={busy}>
        保存身体资料
      </button>
    </form>
  );
}
