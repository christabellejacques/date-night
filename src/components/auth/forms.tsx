'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { safeNext } from '@/lib/safe-next';
import { supabaseBrowser } from '@/lib/supabase/browser';
import { SocialButtons } from './SocialButtons';

const friendly = (message: string): string => {
  const m = message.toLowerCase();
  if (m.includes('invalid login')) return 'That email and password don’t match. Check them, or reset your password.';
  if (m.includes('email not confirmed')) return 'Please confirm your email first. Check your inbox for our link.';
  if (m.includes('already registered')) return 'That email already has an account. Log in instead.';
  if (m.includes('password should be')) return 'Your password needs at least 8 characters.';
  if (m.includes('rate limit')) return 'Too many tries. Wait a minute and try again.';
  return message;
};

const callbackUrl = (next: string) => `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(params.get('error') ?? '');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const { error: err } = await supabaseBrowser().auth.signInWithPassword({ email: email.trim(), password });
    if (err) {
      setError(friendly(err.message));
      setBusy(false);
      return;
    }
    router.replace(next);
    router.refresh();
  }

  const withNext = (path: string) => (next === '/' ? path : `${path}?next=${encodeURIComponent(next)}`);

  return (
    <>
      <SocialButtons next={next} onError={setError} />
      <form className="auth-form" onSubmit={submit}>
        <label className="field">
          <span>Email</span>
          <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label className="field">
          <span>Password</span>
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
        <Link className="text-btn small" href="/forgot-password">
          Forgotten your password?
        </Link>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="btn btn-cherry btn-wide" type="submit" disabled={busy}>
          {busy ? 'Logging in…' : 'Log in'}
        </button>
      </form>
      <p className="auth-switch">
        New here? <Link href={withNext('/register')}>Create an account</Link>
      </p>
    </>
  );
}

export function RegisterForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 8) return setError('Your password needs at least 8 characters.');
    setBusy(true);
    setError('');
    const { data, error: err } = await supabaseBrowser().auth.signUp({
      email: email.trim(),
      password,
      options: { data: { display_name: name.trim() }, emailRedirectTo: callbackUrl(next) },
    });
    setBusy(false);
    if (err) return setError(friendly(err.message));
    // Supabase hides whether an email is taken: an existing account comes back with no identities.
    if (data.user && data.user.identities?.length === 0) {
      return setError('That email already has an account. Log in instead.');
    }
    if (data.session) {
      router.replace(next);
      router.refresh();
    } else {
      setSentTo(email.trim());
    }
  }

  if (sentTo) {
    return (
      <div className="auth-done">
        <p>
          We’ve sent a link to <strong>{sentTo}</strong>. Open it on this device to confirm your email and you’ll be
          logged straight in.
        </p>
        <p className="hint">Nothing there? Check your spam folder, or wait a minute and try again.</p>
      </div>
    );
  }

  const withNext = (path: string) => (next === '/' ? path : `${path}?next=${encodeURIComponent(next)}`);

  return (
    <>
      <SocialButtons next={next} onError={setError} />
      <form className="auth-form" onSubmit={submit}>
        <label className="field">
          <span>Your first name</span>
          <input
            autoComplete="given-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            required
          />
        </label>
        <label className="field">
          <span>Email</span>
          <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label className="field">
          <span>Password</span>
          <input
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={8}
            required
          />
          <small>At least 8 characters.</small>
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="btn btn-cherry btn-wide" type="submit" disabled={busy}>
          {busy ? 'Creating your account…' : 'Create account'}
        </button>
      </form>
      <p className="auth-switch">
        Already have an account? <Link href={withNext('/login')}>Log in</Link>
      </p>
    </>
  );
}

export function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const { error: err } = await supabaseBrowser().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: callbackUrl('/reset-password'),
    });
    setBusy(false);
    if (err) return setError(friendly(err.message));
    setSent(true);
  }

  if (sent) {
    return (
      <div className="auth-done">
        <p>
          If <strong>{email.trim()}</strong> has an account, we’ve sent it a link to choose a new password.
        </p>
        <p className="auth-switch">
          <Link href="/login">Back to log in</Link>
        </p>
      </div>
    );
  }

  return (
    <form className="auth-form" onSubmit={submit}>
      <label className="field">
        <span>Email</span>
        <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
      </label>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button className="btn btn-cherry btn-wide" type="submit" disabled={busy}>
        {busy ? 'Sending…' : 'Send reset link'}
      </button>
      <p className="auth-switch">
        Remembered it? <Link href="/login">Log in</Link>
      </p>
    </form>
  );
}

export function ResetPasswordForm() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 8) return setError('Your password needs at least 8 characters.');
    setBusy(true);
    const { error: err } = await supabaseBrowser().auth.updateUser({ password });
    setBusy(false);
    if (err) return setError(friendly(err.message));
    router.replace('/');
    router.refresh();
  }

  return (
    <form className="auth-form" onSubmit={submit}>
      <label className="field">
        <span>New password</span>
        <input
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          minLength={8}
          required
        />
        <small>At least 8 characters.</small>
      </label>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button className="btn btn-cherry btn-wide" type="submit" disabled={busy}>
        {busy ? 'Saving…' : 'Save new password'}
      </button>
    </form>
  );
}

/** Logs out and returns to the login page (a full page load, so nothing from the old session stays in memory). */
export async function signOut() {
  await supabaseBrowser().auth.signOut();
  window.location.replace(`${window.location.origin}/login`);
}
