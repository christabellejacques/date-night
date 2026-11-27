'use client';

import { useState, type FormEvent } from 'react';
import { errorMessage } from '@/lib/client/api';

export function LoginScreen({ onSignIn }: { onSignIn: (passcode: string) => Promise<void> }) {
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!passcode) return;
    setBusy(true);
    setError('');
    try {
      await onSignIn(passcode);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <div className="login">
      <form className="login-card" onSubmit={submit}>
        <h1>Our Date Nights</h1>
        <p>Enter your shared passcode.</p>
        <input
          type="password"
          autoComplete="current-password"
          placeholder="Passcode"
          aria-label="Passcode"
          value={passcode}
          onChange={(e) => setPasscode(e.target.value)}
          autoFocus
          required
        />
        <button className="btn btn-sun" type="submit" disabled={busy}>
          {busy ? 'Checking…' : 'Let’s go'}
        </button>
        <p className="err" role="alert">
          {error}
        </p>
      </form>
    </div>
  );
}
