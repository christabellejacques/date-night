'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { signOut } from '@/components/auth/forms';
import { AuthError, api, errorMessage } from '@/lib/client/api';
import type { Account } from '@/lib/types';

/** After signing up: start a new shared list, or join your partner's with their invite code. */
export function WelcomeView() {
  const router = useRouter();
  const [account, setAccount] = useState<Account | null>(null);
  const [name, setName] = useState('');
  const [listName, setListName] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<'create' | 'join' | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    api.me().then(
      (a) => {
        if (!alive) return;
        if (a.couple) return router.replace('/');
        setAccount(a);
        setName(a.user.name);
      },
      (e) => {
        if (e instanceof AuthError) router.replace('/login');
        else if (alive) setError(errorMessage(e));
      },
    );
    return () => {
      alive = false;
    };
  }, [router]);

  async function run(kind: 'create' | 'join', e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError('Tell us your first name first.');
    setBusy(kind);
    setError('');
    try {
      if (kind === 'create') await api.createCouple(name.trim(), listName.trim());
      else await api.joinCouple(code, name.trim());
      router.replace('/');
    } catch (err) {
      setError(errorMessage(err));
      setBusy(null);
    }
  }

  if (!account && !error) return <p className="simple-loading">One moment…</p>;

  return (
    <div className="welcome">
      <h1>Welcome{name.trim() ? `, ${name.trim()}` : ''}</h1>
      <p className="lede-dark">
        You and your partner share one list of date ideas. One of you starts it, then sends the other an invite.
      </p>

      <label className="field welcome-name">
        <span>Your first name</span>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} autoComplete="given-name" />
        <small>Your partner sees this next to the ideas you add.</small>
      </label>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      <div className="welcome-choices">
        <form className="choice-card" onSubmit={(e) => run('create', e)}>
          <h2>Start our list</h2>
          <p>You’ll get an invite link to send to your partner.</p>
          <label className="field">
            <span>Name your list (optional)</span>
            <input
              value={listName}
              onChange={(e) => setListName(e.target.value)}
              maxLength={60}
              placeholder="Our Date Nights"
            />
          </label>
          <button className="btn btn-cherry" type="submit" disabled={!!busy}>
            {busy === 'create' ? 'Starting…' : 'Start our list'}
          </button>
        </form>

        <form className="choice-card" onSubmit={(e) => run('join', e)}>
          <h2>Join my partner’s list</h2>
          <p>Use the link they sent you, or type the 8-character code from it.</p>
          <label className="field">
            <span>Invite code</span>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="e.g. K7QM2XPA"
              maxLength={12}
              autoCapitalize="characters"
              spellCheck={false}
            />
          </label>
          <button
            className="btn btn-cherry"
            type="submit"
            disabled={!!busy || code.replace(/[^A-Za-z0-9]/g, '').length < 8}
          >
            {busy === 'join' ? 'Joining…' : 'Join the list'}
          </button>
        </form>
      </div>

      <p className="welcome-foot">
        Signed in as {account?.user.email}.{' '}
        <button className="text-btn" onClick={() => void signOut()}>
          Log out
        </button>
      </p>
    </div>
  );
}
