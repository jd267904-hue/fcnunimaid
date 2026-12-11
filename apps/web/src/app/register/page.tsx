'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { FcnCrest } from '@/components/fcn-ui';
import { supabase } from '@/lib/supabase';

export default function RegisterPage() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [verificationSent, setVerificationSent] = useState(false);
  const [userEmail, setUserEmail] = useState('');
  const [membershipStatus, setMembershipStatus] = useState<'active_member' | 'alumni' | 'visitor'>('active_member');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const s = new URLSearchParams(window.location.search).get('status');
      if (s === 'alumni' || s === 'visitor' || s === 'active_member') {
        setMembershipStatus(s);
      }
    }
  }, []);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    const form = new FormData(e.currentTarget);
    const regInput = String(form.get('registration_number') ?? '').trim().toUpperCase();
    const emailInput = String(form.get('email') ?? '').trim();
    setUserEmail(emailInput);

    const payload = {
      registration_number: regInput,
      display_name: String(form.get('display_name') ?? '').trim(),
      department: String(form.get('department') ?? 'Nursing Science').trim() || 'Nursing Science',
      phone: String(form.get('phone') ?? '').trim(),
      email: emailInput,
      current_level: String(form.get('current_level') ?? (membershipStatus === 'alumni' ? '500' : '100')),
      membership_status: membershipStatus,
      graduation_session: String(form.get('graduation_session') ?? '').trim(),
      workplace_or_specialty: String(form.get('workplace_or_specialty') ?? '').trim(),
      password: String(form.get('password') ?? ''),
    };

    if (membershipStatus === 'active_member' && !/^\d{2}\/01\/06\/\d{4}$/.test(payload.registration_number)) {
      setMessage('Use the nursing registration format NN/01/06/NNNN for active nursing student members.');
      setBusy(false);
      return;
    }

    if (!supabase) {
      setMessage('Supabase client configuration is missing.');
      setBusy(false);
      return;
    }

    const { data, error } = await supabase.functions.invoke('fcn-register-member', { body: payload });
    if (error) {
      let detail = error.message;
      const context = (error as { context?: Response }).context;
      if (context) {
        try {
          const body = (await context.clone().json()) as { error?: string; message?: string };
          detail = body.error ?? body.message ?? detail;
        } catch {
          // ignore
        }
      }
      setMessage(detail);
      setBusy(false);
      return;
    }

    if (data?.success) {
      setVerificationSent(true);
      setBusy(false);
      return;
    }

    setMessage(data?.message ?? data?.error ?? 'Registration request could not be completed.');
    setBusy(false);
  }

  return (
    <main className="auth-page">
      <Link href="/" className="auth-brand">
        <FcnCrest size={46} />
        <b>FCN Unimaid</b>
      </Link>

      {verificationSent ? (
        <div className="auth-card" style={{ textAlign: 'center' }}>
          <FcnCrest size={64} hd />
          <h1 style={{ marginTop: 20 }}>Check your Gmail inbox.</h1>
          <p style={{ lineHeight: 1.7, margin: '16px 0 24px' }}>
            A confirmation email has been sent by Supabase{userEmail ? ` to <b>${userEmail}</b>` : ''}. Please check your Gmail inbox (and your spam/promotions folders), click the verification link to confirm your account, and then return here to sign in.
          </p>
          <div style={{ display: 'grid', gap: 12 }}>
            <Link href="/login" className="primary-btn full" style={{ display: 'block', textAlign: 'center', lineHeight: '22px' }}>
              Proceed to Sign In →
            </Link>
            <Link href="/" style={{ color: 'var(--fcn-green)', fontSize: 13, fontWeight: 700 }}>
              Return to Home
            </Link>
          </div>
        </div>
      ) : (
        <form className="auth-card" onSubmit={submit}>
          <span className="eyebrow">Members&apos; Registration</span>
          <h1>Join the fellowship.</h1>
          <p>Create your FCN Unimaid personal account as an active nursing member, alumni, or fellowship visitor.</p>

          <label>
            Membership status
            <select
              name="membership_status"
              value={membershipStatus}
              onChange={(e) => setMembershipStatus(e.target.value as 'active_member' | 'alumni' | 'visitor')}
            >
              <option value="active_member">Active Nursing Student Member</option>
              <option value="alumni">Graduated Member (Alumni)</option>
              <option value="visitor">Fellowship Friend / Visitor</option>
            </select>
          </label>

          <label>
            Full name
            <input name="display_name" required minLength={3} maxLength={100} placeholder="Your full name" />
          </label>

          <label>
            Department
            <input name="department" defaultValue="Nursing Science" required maxLength={100} placeholder="Department of Nursing Science" />
          </label>

          <label>
            {membershipStatus === 'active_member' ? 'Registration number' : 'Registration number (optional)'}
            <input
              name="registration_number"
              required={membershipStatus === 'active_member'}
              placeholder="NN/01/06/NNNN"
              pattern={membershipStatus === 'active_member' ? '[0-9]{2}/01/06/[0-9]{4}' : undefined}
            />
          </label>

          <label>
            Phone / WhatsApp number
            <input name="phone" required minLength={7} maxLength={20} type="tel" placeholder="+234 801 234 5678" />
          </label>

          <label>
            Email address (recommended for verification)
            <input name="email" type="email" required maxLength={140} placeholder="name@example.com" />
          </label>

          {membershipStatus !== 'alumni' ? (
            <label>
              Current nursing level
              <select name="current_level" defaultValue="100" required>
                {['100', '200', '300', '400', '500'].map((level) => (
                  <option key={level} value={level}>
                    {level} Level
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <>
              <input type="hidden" name="current_level" value="500" />
              <label>
                Graduation academic session
                <input name="graduation_session" placeholder="e.g. 2023/2024" maxLength={32} />
              </label>
              <label>
                Clinical specialty or workplace (optional)
                <input name="workplace_or_specialty" placeholder="e.g. Registered Nurse · UMTH Maiduguri" maxLength={120} />
              </label>
            </>
          )}

          <label>
            Password
            <input name="password" required minLength={8} type="password" placeholder="At least 8 characters" />
          </label>

          <button className="primary-btn full" disabled={busy}>
            {busy ? 'Creating account…' : 'Create account'} <span>→</span>
          </button>

          {message && <p className="form-notice">{message}</p>}

          <p className="modal-foot">
            Already registered? <Link href="/login">Sign in</Link> · <Link href="/exco/login">EXCO Portal</Link>
          </p>
        </form>
      )}
    </main>
  );
}
