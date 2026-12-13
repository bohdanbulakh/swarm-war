import { useState, type FormEvent } from 'react';
import BackLink from '../components/BackLink';
import Button from '../components/Button';
import Card from '../components/Card';
import Screen from '../components/Screen';
import { ErrorText } from '../components/Text';
import TextInput from '../components/TextInput';
import { isTextKey, useT, type TextKey } from '../i18n/i18n';
import { signIn, type AuthMode } from '../services/auth';
import { go, Page } from '../services/router';

const MODES: AuthMode[] = [Page.LOGIN, Page.REGISTER];
const label = 'grid gap-1.5 text-[15px] font-bold';

/** Sign in or sign up; mode is the route: login | register. */
export default function AuthScreen({ mode }: { mode: AuthMode }) {
  const t = useT();
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<TextKey | null>(null);
  const [busy, setBusy] = useState(false);

  const hint = mode === Page.REGISTER ? t('nameHint') : sessionStorage.getItem('afterLogin') ? t('signInToPlay') : '';

  async function submit(event: FormEvent<HTMLFormElement>) {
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
      const code = (failure as Error).message;
      setError(isTextKey(code) ? code : 'serverError');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Card as="form" size="narrow" noValidate onSubmit={submit}>
        <BackLink />
        <div className="mt-[26px] mb-2 grid grid-cols-2 gap-1.5 rounded-[14px] bg-field p-1" role="tablist">
          {MODES.map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={tab === mode}
              className="min-h-[42px] cursor-pointer rounded-[11px] border-0 font-bold text-muted focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent aria-selected:bg-card aria-selected:text-ink aria-selected:shadow-[0_2px_0_var(--color-card-edge)]"
              onClick={() => go(`#/${tab}`, true)}
            >
              {t(tab)}
            </button>
          ))}
        </div>
        <label className={label}>
          <span>{t('name')}</span>
          <TextInput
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
        <label className={label}>
          <span>{t('password')}</span>
          <TextInput
            name="password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete={mode === Page.LOGIN ? 'current-password' : 'new-password'}
            required
            minLength={6}
            maxLength={100}
          />
        </label>
        {hint && <p className="m-0 text-[14px] leading-[1.45] text-muted">{hint}</p>}
        {error && <ErrorText>{t(error)}</ErrorText>}
        <Button variant="primary" type="submit" disabled={busy}>
          {t(mode === Page.LOGIN ? 'signIn' : 'signUp')}
        </Button>
      </Card>
    </Screen>
  );
}
