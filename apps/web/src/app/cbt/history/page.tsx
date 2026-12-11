'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { FloatingTabBar, SectionHeader } from '@/components/fcn-ui';
import { SkeletonSectionRows } from '@/components/fcn-skeleton';

type Attempt = {
  id: string;
  question_count: number;
  correct_count: number;
  score: number;
  percentage: number;
  submitted_at: string;
  practice_quizzes: { title: string } | null;
};

export default function PracticeHistoryPage() {
  const [rows, setRows] = useState<Attempt[]>([]);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [notice, setNotice] = useState(supabase ? '' : 'Supabase is not configured.');

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    (async () => {
      try {
        const {
          data: { user },
        } = await supabase!.auth.getUser();
        if (!active) return;
        if (!user) {
          window.location.href = '/login';
          return;
        }
        const { data, error } = await supabase!
          .from('quiz_attempts')
          .select('id,question_count,correct_count,score,percentage,submitted_at,practice_quizzes(title)')
          .eq('student_id', user.id)
          .order('submitted_at', { ascending: false })
          .limit(60);
        if (!active) return;
        if (error) setNotice('Could not load your attempts: ' + error.message);
        else {
          setRows((data ?? []) as unknown as Attempt[]);
          setNotice(data?.length ? '' : 'Your completed practice attempts will appear here.');
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="member-page">
      <header className="topbar">
        <Link href="/cbt" className="brand">
          <span className="brand-mark">FCN</span>
          <span>
            <b>FCN Unimaid</b>
            <small>CBT · Practice history</small>
          </span>
        </Link>
        <Link href="/cbt" className="text-link">
          ← Practice quizzes
        </Link>
      </header>
      <section className="member-heading">
        <span className="eyebrow">Your learning progress</span>
        <h1>
          Practice <em>history.</em>
        </h1>
        <p>Review your completed untimed practice sessions and follow your progress.</p>
      </section>
      <SectionHeader title="Recent attempts" />
      {loading ? (
        <SkeletonSectionRows count={4} />
      ) : (
        <div className="admin-content-list">
          {rows.map((r) => (
            <article key={r.id}>
              <div>
                <span className="fcn-status-badge">
                  {Number(r.percentage).toFixed(0)}% · {r.correct_count}/{r.question_count}
                </span>
                <h3>{r.practice_quizzes?.title ?? 'Practice quiz'}</h3>
                <p>
                  {new Date(r.submitted_at).toLocaleString()} · {r.score} points
                </p>
              </div>
              <Link className="text-link" href="/cbt">
                Practice again ↗
              </Link>
            </article>
          ))}
        </div>
      )}
      {!loading && notice && <p className="dash-status">{notice}</p>}
      <FloatingTabBar active="docs" />
    </main>
  );
}

