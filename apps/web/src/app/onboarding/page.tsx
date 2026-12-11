'use client';
import Link from 'next/link';
import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { FcnCrest } from '@/components/fcn-ui';

const slides = [
  {
    eyebrow: 'Welcome to FCN Unimaid',
    title: 'Growing in faith. Serving with love.',
    body: 'A Christ-centred nursing family growing in compassion, knowledge, and fellowship.',
    tag: 'Faith · Knowledge · Service',
  },
  {
    eyebrow: 'Learn & Grow',
    title: 'Your nursing journey, all in one place.',
    body: 'Explore study materials for 100–500 Level and practice with untimed CBT sessions, corrections, and explanations.',
    tag: 'Study · Practice · Excel',
  },
  {
    eyebrow: 'Fellowship Together',
    title: 'Connect, encourage, and serve.',
    body: 'Stay close to fellowship events, announcements, community conversations, and member connections.',
    tag: 'Connect · Encourage · Serve',
  },
];

export default function OnboardingPage() {
  const [step, setStep] = useState(0);
  const current = slides[step];

  function finish() {
    try {
      window.localStorage.setItem('fcn-onboarding-complete', '1');
    } catch {
      // ignore storage failure
    }
    window.location.href = '/';
  }

  return (
    <main className="fcn-onboarding">
      <section className="fcn-onboarding-shell">
        <div className="fcn-onboarding-art">
          <div className="fcn-onboarding-emblem">
            <FcnCrest size={108} hd />
          </div>
          <small>{current.tag}</small>
        </div>
        <div className="fcn-onboarding-copy">
          <span className="fcn-status-badge">{current.eyebrow}</span>
          <h1>{current.title}</h1>
          <p>{current.body}</p>
          <div className="fcn-onboarding-progress" aria-label={`Step ${step + 1} of 3`}>
            {slides.map((s, i) => (
              <i key={s.eyebrow} className={i <= step ? 'active' : ''} />
            ))}
          </div>
          <small style={{ color: 'var(--fcn-muted)', fontWeight: 700, fontSize: 12 }}>Step {step + 1} of 3</small>
          <div className="fcn-onboarding-actions">
            <button onClick={finish}>Skip tour</button>
            <button className="fcn-pill-button" onClick={() => (step < 2 ? setStep(step + 1) : finish())}>
              {step < 2 ? 'Next' : 'Get started'} <ArrowRight size={16} />
            </button>
          </div>
          <p style={{ fontSize: 13, marginTop: 24 }}>
            Already a member?{' '}
            <Link href="/login" style={{ color: 'var(--fcn-primary-dark)', fontWeight: 700 }}>
              Sign in
            </Link>{' '}
            ·{' '}
            <Link href="/register" style={{ color: 'var(--fcn-primary-dark)', fontWeight: 700 }}>
              Join FCN
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
