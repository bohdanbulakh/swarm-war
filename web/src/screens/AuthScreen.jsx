import { useState } from 'react';
import BackLink from '../components/BackLink.jsx';
import Card from '../components/Card.jsx';
import Screen from '../components/Screen.jsx';
import { hasText, useT } from '../i18n/i18n.js';
import { signIn } from '../services/auth.js';
import { go } from '../services/router.js';

const MODES = ['login', 'register'];

/** Sign in or sign up; mode is the route: login | register. */
export default function AuthScreen({ mode }) {
  const t = useT();
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const hint = mode === 'register' ? t('nameHint') : sessionStorage.getItem('afterLogin') ? t('signInToPlay') : '';

  async function submit(event) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await signIn(mode, name.trim(), password);
      setName('');
      setPassword('');
      const next = sessionStorage.getItem('afterLogin') ?? '#/';
      sessionStorage.removeItem('afterLogin');
      go(next, true);
    } catch (failure) {
      setError(hasText(failure.message) ? failure.message : 'serverError');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Card as="form" size="narrow" noValidate onSubmit={submit}>
        <BackLink />
        <div className="tabs" role="tablist">
          {MODES.map((tab) => (
            <button key={tab} type="button" role="tab" aria-selected={tab === mode} onClick={() => go(`#/${tab}`, true)}>
              {t(tab)}
            </button>
          ))}
        </div>
        <label>
          <span>{t('name')}</span>
          <input
            name="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="username"
            required
            minLength={3}
            maxLength={20}
            autoCapitalize="off"
            spellCheck={false}
          />
        </label>
        <label>
          <span>{t('password')}</span>
          <input
            name="password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            required
            minLength={6}
            maxLength={100}
          />
        </label>
        {hint && <p className="hint muted">{hint}</p>}
        {error && (
          <p className="error" role="alert">
            {t(error)}
          </p>
        )}
        <button className="button primary" type="submit" disabled={busy}>
          {t(mode === 'login' ? 'signIn' : 'signUp')}
        </button>
      </Card>
    </Screen>
  );
}
