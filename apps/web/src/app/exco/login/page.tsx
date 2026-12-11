'use client';
import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { Lock, ShieldAlert, KeyRound } from 'lucide-react';
import { FcnCrest } from '@/components/fcn-ui';
import { supabase } from '@/lib/supabase';

export default function ExcoLoginPage() {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [showRecovery, setShowRecovery] = useState(false);
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoveryMsg, setRecoveryMsg] = useState('');

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMessage('');

    const f = new FormData(e.currentTarget);
    const identifier = String(f.get('identifier') ?? '').trim();
    const password = String(f.get('password') ?? '');

    if (!identifier || !password) {
      setMessage('Enter your registered executive name and individual password.');
      setBusy(false);
      return;
    }

    // Enforce Section 4.1: Executives log in with registered names, NOT identification numbers
    if (/^\d{2}\/01\/06\/\d{4}$/i.test(identifier)) {
      setMessage(
        'EXCO Administration Portal login requires your registered full name or executive username—not your student identification number.'
      );
      setBusy(false);
      return;
    }

    if (!supabase) {
      setMessage('Supabase is not configured for this build.');
      setBusy(false);
      return;
    }

    try {
      const { data, error } = await supabase.functions.invoke('fcn-exco-auth', {
        body: { action: 'login', mode: 'exco', identifier, password },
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
        window.location.href = '/exco';
        return;
      }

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
          // ignore
        }
      }
      if (data?.error) {
        setMessage(data.error);
        setBusy(false);
        return;
      }

      // If Edge Function isn't deployed yet and user provided email, verify via Auth + profile role
      if (identifier.includes('@')) {
        const { data: authData, error: authErr } = await supabase.auth.signInWithPassword({
          email: identifier,
          password,
        });
        if (authErr || !authData.user) {
          setMessage(authErr?.message ?? 'Invalid credentials.');
          setBusy(false);
          return;
        }
        const { data: prof } = await supabase.from('profiles').select('role').eq('id', authData.user.id).single();
        if (!prof || !['executive', 'admin', 'super_admin'].includes(prof.role)) {
          await supabase.auth.signOut();
          setMessage('Access denied. This account is not authorized for the EXCO Administration Portal.');
          setBusy(false);
          return;
        }
        window.location.href = '/exco';
        return;
      }

      setMessage(
        'Name-based EXCO verification requires the fcn-exco-auth Edge Function to be deployed to your Supabase project.'
      );
    } catch {
      setMessage('Could not verify executive credentials. Please try again.');
    }
    setBusy(false);
  }

  async function sendRecovery(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !recoveryEmail.trim()) return;
    setRecoveryMsg('Sending password recovery link…');
    const { error } = await supabase.auth.resetPasswordForEmail(recoveryEmail.trim(), {
      redirectTo: `${window.location.origin}/exco/login`,
    });
    if (error) setRecoveryMsg(error.message);
    else setRecoveryMsg('If an executive email matches, a password reset link has been sent.');
  }

  return (
    <main className="auth-page">
      <Link href="/" className="auth-brand">
        <FcnCrest size={46} />
        <b>FCN Unimaid</b>
      </Link>

      <form className="auth-card" onSubmit={submit}>
        <span className="eyebrow">
          <Lock size={13} style={{ marginRight: 5 }} /> EXCO Administration Portal
        </span>
        <h1>Executive sign in.</h1>
        <p>
          Restricted to authorized FCN executives and central administrators. Sign in with your <strong>registered full name</strong> (or
          executive username) and your individual password.
        </p>

        <div className="fcn-security-note">
          <ShieldAlert size={16} />
          <span>Student identification numbers are not accepted here. Access is verified against approved executive accounts.</span>
        </div>

        <label>
          Registered full name or executive username
          <input name="identifier" required placeholder="Your registered full name or EXCO username" autoComplete="username" />
        </label>

        <label>
          Executive password
          <input name="password" required type="password" placeholder="Your individual password" autoComplete="current-password" />
        </label>

        <button className="primary-btn full" disabled={busy}>
          {busy ? 'Verifying executive access…' : 'Enter EXCO Administration Portal'} <span>→</span>
        </button>

        {message && <p className="form-notice">{message}</p>}

        <div style={{ marginTop: 14, textAlign: 'center' }}>
          <button
            type="button"
            className="text-link"
            style={{ background: 'transparent', border: 0, cursor: 'pointer', fontSize: 12, fontWeight: 700, color: 'var(--fcn-primary-dark)' }}
            onClick={() => setShowRecovery((v) => !v)}
          >
            <KeyRound size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
            Forgot executive password?
          </button>
        </div>

        <p className="modal-foot">
          Not an executive? <Link href="/login">Members&apos; Portal Login</Link> · <Link href="/">Public Home</Link>
        </p>
      </form>

      {showRecovery && (
        <form className="auth-card" onSubmit={sendRecovery} style={{ marginTop: -8 }}>
          <span className="eyebrow">Password Recovery</span>
          <h2 style={{ fontSize: 20, margin: '8px 0' }}>Recover executive access</h2>
          <p style={{ fontSize: 12, color: 'var(--fcn-muted)' }}>
            Enter the email linked to your executive account to request a reset link, or ask the FCN Central Administrator to reset your
            password from Executive Accounts Management.
          </p>
          <label>
            Registered executive email
            <input type="email" value={recoveryEmail} onChange={(e) => setRecoveryEmail(e.target.value)} required placeholder="exco@example.com" />
          </label>
          <button className="primary-btn full" type="submit">
            Send recovery email →
          </button>
          {recoveryMsg && <p className="form-notice">{recoveryMsg}</p>}
        </form>
      )}
    </main>
  );
}
