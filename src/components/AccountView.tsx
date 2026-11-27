'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { signOut } from '@/components/auth/forms';
import { AuthError, api, errorMessage } from '@/lib/client/api';
import type { Account } from '@/lib/types';

/** Your name, your partner, the invite link, and log out. */
export function AccountView() {
  const router = useRouter();
  const [account, setAccount] = useState<Account | null>(null);
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState('');

  useEffect(() => {
    let alive = true;
    api.me().then(
      (a) => {
        if (!alive) return;
        if (!a.couple) return router.replace('/welcome');
        setAccount(a);
        setName(a.user.name);
        setOrigin(window.location.origin);
      },
      (e) => {
        if (e instanceof AuthError) router.replace('/login');
        else if (alive) setMessage(errorMessage(e));
      },
    );
    return () => {
      alive = false;
    };
  }, [router]);

  if (!account?.couple) return <p className="simple-loading">{message || 'One moment…'}</p>;

  const link = `${origin}/invite/${account.couple.invite_code}`;
  const partner = account.members.find((m) => !m.you);

  async function saveName(e: FormEvent) {
    e.preventDefault();
    try {
      setAccount(await api.rename(name.trim()));
      setMessage('Name saved');
    } catch (err) {
      setMessage(errorMessage(err));
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setMessage('Couldn’t copy. Select the link and copy it yourself.');
    }
  }

  async function newLink() {
    try {
      setAccount(await api.newInvite());
      setMessage('New link made. The old one no longer works.');
    } catch (err) {
      setMessage(errorMessage(err));
    }
  }

  return (
    <div className="account">
      <h1>{account.couple.name}</h1>
      <p className="lede-dark">
        {partner
          ? `Shared by you and ${partner.display_name || 'your partner'}.`
          : 'Just you so far. Invite your partner below.'}
      </p>

      {!partner && (
        <section className="panel">
          <h2>Invite your partner</h2>
          <p>Send them this link. They’ll create an account and join your list straight away.</p>
          <div className="copy-row">
            <input readOnly value={link} aria-label="Invite link" onFocus={(e) => e.target.select()} />
            <button className="btn btn-cherry" onClick={copy}>
              {copied ? 'Copied' : 'Copy link'}
            </button>
          </div>
          <p className="hint">
            Or they can type this code on the welcome page:{' '}
            <strong className="code">{account.couple.invite_code}</strong>
          </p>
          <button className="text-btn" onClick={newLink}>
            Make a new link
          </button>
        </section>
      )}

      <section className="panel">
        <h2>You</h2>
        <form className="copy-row" onSubmit={saveName}>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} aria-label="Your first name" />
          <button className="btn btn-cherry" type="submit" disabled={!name.trim() || name.trim() === account.user.name}>
            Save name
          </button>
        </form>
        <p className="hint">Logged in as {account.user.email}</p>
      </section>

      {message && (
        <p className="form-note" role="status">
          {message}
        </p>
      )}

      <button className="btn btn-outline" onClick={() => void signOut()}>
        Log out
      </button>
    </div>
  );
}
