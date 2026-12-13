import { useState, type FormEvent } from 'react';
import Button from '../../components/Button';
import TextInput from '../../components/TextInput';
import { useT } from '../../i18n/i18n';
import { send, setOnlineError } from '../../services/online';
import { ErrorCode } from '../../types/protocol';

/** A friend's room by its 6-character code. */
export default function JoinRoomForm() {
  const t = useT();
  const [code, setCode] = useState('');

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = code.trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(value)) return setOnlineError(ErrorCode.ROOM_NOT_FOUND);
    setOnlineError(null);
    send('joinRoom', { code: value });
  }

  return (
    <form className="mt-4 grid grid-cols-[1fr_auto] gap-2" onSubmit={submit}>
      <TextInput
        className="font-bold tracking-[.15em] uppercase placeholder:font-normal placeholder:tracking-normal placeholder:normal-case"
        name="code"
        value={code}
        onChange={(event) => setCode(event.target.value)}
        maxLength={6}
        autoCapitalize="characters"
        spellCheck={false}
        autoComplete="off"
        placeholder={t('codePlaceholder')}
      />
      <Button type="submit">{t('join')}</Button>
    </form>
  );
}
