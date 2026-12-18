import { useState, type FormEvent } from 'react';
import { Brand } from '../components/layout';
import { errorMessage } from '../components/useRead';
import { login } from '../lib/auth';

export function Login({ onLogin }: { onLogin: () => void }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await login(password);
      onLogin();
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="app-frame standalone" id="main" data-screen="login">
      <div className="ui-login login-card">
        <Brand />
        <h1>登录</h1>
        <form className="form-stack" onSubmit={(event) => void submit(event)}>
          <div className="ui-field">
            <label htmlFor="password">密码</label>
            <input
              id="password"
              className="ui-input"
              type="password"
              autoComplete="current-password"
              value={password}
              required
              readOnly={busy}
              aria-describedby={error ? 'login-error' : undefined}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>
          {error && (
            <p className="ui-error" id="login-error" role="alert">
              {error}
            </p>
          )}
          <button className="ui-button ui-button--primary" disabled={busy}>
            {busy ? '正在登录…' : '登录'}
          </button>
        </form>
      </div>
    </main>
  );
}
