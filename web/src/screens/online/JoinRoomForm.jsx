import { useState } from 'react';
import { useT } from '../../i18n/i18n.js';
import { send, setOnlineError } from '../../services/online.js';

/** A friend's room by its 6-character code. */
export default function JoinRoomForm() {
  const t = useT();
  const [code, setCode] = useState('');

  function submit(event) {
    event.preventDefault();
    const value = code.trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(value)) return setOnlineError('roomNotFound');
    setOnlineError(null);
    send('joinRoom', { code: value });
  }

  return (
    <form className="join" onSubmit={submit}>
      <input
        name="code"
        value={code}
        onChange={(event) => setCode(event.target.value)}
        maxLength={6}
        autoCapitalize="characters"
        spellCheck={false}
        autoComplete="off"
        placeholder={t('codePlaceholder')}
      />
      <button className="button" type="submit">
        {t('join')}
      </button>
    </form>
  );
}
