'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { AuthError, api, errorMessage } from '@/lib/client/api';
import type { Account } from '@/lib/types';

type Preview = { name: string; members: string[]; full: boolean };

/** The page your partner's invite link opens. */
export function InviteView() {
  const router = useRouter();
  const { code } = useParams<{ code: string }>();
  const [account, setAccount] = useState<Account | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    Promise.all([api.me(), api.invitePreview(code)]).then(
      ([a, p]) => {
        if (!alive) return;
        setAccount(a);
        setPreview(p);
        setName(a.user.name);
      },
      (e) => {
        if (e instanceof AuthError) router.replace(`/login?next=${encodeURIComponent(`/invite/${code}`)}`);
        else if (alive) setError(errorMessage(e));
      },
    );
    return () => {
      alive = false;
    };
  }, [code, router]);

  async function join(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.joinCouple(code, name.trim());
      router.replace('/');
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  if (error && !preview) {
    return (
      <div className="welcome narrow">
        <h1>That invite didn’t work</h1>
        <p className="lede-dark">{error}</p>
        <Link className="btn btn-cherry" href="/welcome">
          Start your own list instead
        </Link>
      </div>
    );
  }
  if (!preview || !account) return <p className="simple-loading">Opening your invite…</p>;

  const inviter = preview.members[0] || 'Your partner';
  const alreadyIn = account.couple?.invite_code === code.toUpperCase().replace(/[^A-Z0-9]/g, '');

  if (account.couple) {
    return (
      <div className="welcome narrow">
        <h1>{alreadyIn ? 'You’re already in this list' : 'You’re already in a list'}</h1>
        <p className="lede-dark">
          {alreadyIn
            ? 'Everything’s set up, so head straight to your ideas.'
            : 'Each account can be in one list at a time.'}
        </p>
        <Link className="btn btn-cherry" href="/">
          Go to our ideas
        </Link>
      </div>
    );
  }

  return (
    <form className="welcome narrow" onSubmit={join}>
      <h1>{inviter} invited you</h1>
      <p className="lede-dark">
        Join <strong>{preview.name}</strong> to share date ideas, swipe on them together and plan your nights out.
      </p>
      {preview.full ? (
        <p className="form-error">This list already has two people in it.</p>
      ) : (
        <>
          <label className="field">
            <span>Your first name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={40}
              required
              autoComplete="given-name"
            />
          </label>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button className="btn btn-cherry" type="submit" disabled={busy || !name.trim()}>
            {busy ? 'Joining…' : `Join ${inviter}’s list`}
          </button>
        </>
      )}
    </form>
  );
}
