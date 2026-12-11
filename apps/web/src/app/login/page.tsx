'use client';
import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { Lock } from 'lucide-react';
import { FcnCrest } from '@/components/fcn-ui';
import { supabase, registrationEmail } from '@/lib/supabase';

export default function LoginPage() {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    const f = new FormData(e.currentTarget);
    const identifier = String(f.get('identifier') ?? '').trim();
    const password = String(f.get('password') ?? '');

    if (!identifier || !password) {
      setMessage('Enter your registered name (or registration number) and password.');
      setBusy(false);
      return;
    }
    if (!supabase) {
      setMessage('Supabase is not configured for this build.');
      setBusy(false);
      return;
    }

    // Prefer unified Edge Function login (supports registered name, reg number, or email)
    try {
      const { data, error } = await supabase.functions.invoke('fcn-exco-auth', {
        body: { action: 'login', mode: 'member', identifier, password },
      });

      if (!error && data?.success && data.session?.access_token && data.session?.refresh_token) {
        const { error: sessErr } = await supabase.auth.setSession({
          access_token: data.session.access_token,
          refresh_token: data.session.refresh_token,
        });
        if (sessErr) {
          setMessage(sessErr.message);
          setBusy(false);
          return;
        }
        window.location.href = '/dashboard';
        return;
      }

      // Check if Edge Function returned a specific user-facing auth error
      const ctx = (error as { context?: Response } | null)?.context;
      if (ctx && ctx.status !== 404) {
        try {
          const errBody = (await ctx.clone().json()) as { error?: string };
          if (errBody?.error) {
            setMessage(errBody.error);
            setBusy(false);
            return;
          }
        } catch {
          // continue to fallback if non-JSON
        }
      }
      if (data?.error) {
        setMessage(data.error);
        setBusy(false);
        return;
      }
    } catch {
      // Fallback below if fcn-exco-auth isn't deployed yet
    }

    // Direct Supabase Auth fallback for NN/01/06/NNNN or email
    const isReg = /^\d{2}\/01\/06\/\d{4}$/i.test(identifier);
    const isEmail = identifier.includes('@');
    if (!isReg && !isEmail) {
      setMessage(
        'Name-based sign-in requires the fcn-exco-auth function to be deployed, or sign in with your registration number (NN/01/06/NNNN) or email.'
      );
      setBusy(false);
      return;
    }

    const emailToUse = isReg ? registrationEmail(identifier) : identifier;
    const { error: directErr } = await supabase.auth.signInWithPassword({ email: emailToUse, password });
    if (directErr) {
      setMessage(directErr.message);
      setBusy(false);
      return;
    }
    window.location.href = '/dashboard';
  }

  return (
    <main className="auth-page">
      <Link href="/" className="auth-brand">
        <FcnCrest size={46} />
        <b>FCN Unimaid</b>
      </Link>

      <form className="auth-card" onSubmit={submit}>
        <span className="eyebrow">Members&apos; Portal</span>
        <h1>Welcome back.</h1>
        <p>Sign in using your registered name, nursing registration number (NN/01/06/NNNN), or email.</p>

        <label>
          Registered name, registration number, or email
          <input name="identifier" required placeholder="Registered name, NN/01/06/NNNN, or email" />
        </label>

        <label>
          Password
          <input name="password" required type="password" placeholder="Your password" />
        </label>

        <button className="primary-btn full" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'} <span>→</span>
        </button>

        {message && <p className="form-notice">{message}</p>}

        <p className="modal-foot">
          Not registered yet? <Link href="/register">Create an account</Link>
        </p>

        <div className="fcn-exco-callout">
          <Lock size={15} />
          <span>
            Fellowship executive? <Link href="/exco/login">Open EXCO Administration Portal Login →</Link>
          </span>
        </div>
      </form>
    </main>
  );
}
