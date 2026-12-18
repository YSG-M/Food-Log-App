import { Link } from 'react-router';
import { useState, type FormEvent } from 'react';
import { ChevronRight, LogOut, Soup } from 'lucide-react';
import { DataSources } from '../components/DataSources';
import { LoadError } from '../components/layout';
import { errorMessage, useRead } from '../components/useRead';
import { logout } from '../lib/auth';
import { getSettings, KCAL_TARGET_MAX, KCAL_TARGET_MIN, saveSettings } from '../lib/settings';
import { BodySettings } from './BodySettings';
import { RecipeLibrary } from './RecipeLibrary';

export function Me({ onLogout }: { onLogout: () => void }) {
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState('');

  async function signOut() {
    if (leaving) return;
    setLeaving(true);
    setError('');
    try {
      await logout();
      onLogout();
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setLeaving(false);
    }
  }

  return (
    <section data-screen="me">
      <h1>我的</h1>
      <BodySettings fallback={<FixedTarget />} />
      <RecipeLibrary />
      <section className="me-library" aria-labelledby="me-library-title">
        <h2 className="section-title" id="me-library-title">
          食物库
        </h2>
        <ul className="ui-list">
          <li>
            <Link to="/me/foods" className="ui-row">
              <span className="with-icon">
                <Soup size={19} />
                我的食物
              </span>
              <ChevronRight size={18} />
            </Link>
          </li>
        </ul>
      </section>
      <button className="ui-button logout" type="button" disabled={leaving} onClick={() => void signOut()}>
        <LogOut size={17} />
        {leaving ? '正在退出…' : '退出登录'}
        <ChevronRight size={17} />
      </button>
      {error && (
        <p className="ui-error" role="alert">
          {error}
        </p>
      )}
      <DataSources />
    </section>
  );
}

function FixedTarget() {
  const { data, error, reload } = useRead(getSettings);
  if (error) return <LoadError message={error} retry={reload} />;
  if (!data) return <p role="status">正在读取目标…</p>;
  return <TargetForm initial={data.kcalTarget} />;
}

function TargetForm({ initial }: { initial: number }) {
  const [value, setValue] = useState(String(initial));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setSaved(false);
    setError('');
    setBusy(true);
    try {
      const settings = await saveSettings({ kcalTarget: Number(value) });
      setValue(String(settings.kcalTarget));
      setSaved(true);
    } catch (cause) {
      setError(errorMessage(cause, '没保存成功，请重试'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="form-stack" onSubmit={(event) => void submit(event)}>
      <div className="ui-field">
        <label htmlFor="target">每日热量目标（千卡）</label>
        <input
          id="target"
          className="ui-input"
          data-testid="kcal-target-input"
          type="number"
          inputMode="numeric"
          min={KCAL_TARGET_MIN}
          max={KCAL_TARGET_MAX}
          required
          readOnly={busy}
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setSaved(false);
            setError('');
          }}
        />
      </div>
      <button className="ui-button ui-button--primary" disabled={busy}>
        {busy ? '正在保存…' : '保存目标'}
      </button>
      {saved && (
        <p className="fine" role="status">
          目标已保存
        </p>
      )}
      {error && (
        <p className="ui-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
