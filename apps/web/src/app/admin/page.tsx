'use client';
import { FloatingTabBar } from '@/components/fcn-ui';
import { SkeletonBox, SkeletonCardGrid } from '@/components/fcn-skeleton';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import ThemeToggle from '@/components/theme-toggle';

type Metric = { label: string; value: string; hint: string };

export default function AdminPage() {
  const [ok, setOk] = useState(false);
  const [loading, setLoading] = useState(true);
  const [metricsLoading, setMetricsLoading] = useState(Boolean(supabase));
  const [notice, setNotice] = useState('');
  const [metrics, setMetrics] = useState<Metric[]>([]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        if (!supabase) {
          setNotice('Supabase is not configured.');
          setMetricsLoading(false);
          return;
        }
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();
        if (authError || !user) {
          window.location.href = '/login';
          return;
        }
        const { data, error } = await supabase.from('profiles').select('role').eq('id', user.id).single();
        if (error || !data || !['executive', 'admin', 'super_admin'].includes(data.role)) {
          setNotice('This page is for authorised administrators only.');
          setMetricsLoading(false);
          return;
        }
        if (!active) return;
        setOk(true);
        setLoading(false);
        const [members, courses, materials, announcements, unitReqs] = await Promise.all([
          supabase.from('profiles').select('id', { count: 'exact', head: true }),
          supabase.from('courses').select('id', { count: 'exact', head: true }),
          supabase.from('study_materials').select('id', { count: 'exact', head: true }),
          supabase.from('announcements').select('id', { count: 'exact', head: true }),
          supabase.from('unit_members').select('id', { count: 'exact', head: true }).eq('membership_status', 'pending'),
        ]);
        if (!active) return;
        const errors = [members.error, courses.error, materials.error, announcements.error].filter(Boolean);
        setMetrics([
          { label: 'Members', value: members.count == null ? '—' : String(members.count), hint: 'Registered profiles' },
          { label: 'Unit requests', value: unitReqs.error || unitReqs.count == null ? '—' : String(unitReqs.count), hint: 'Pending unit approvals' },
          { label: 'Courses', value: courses.count == null ? '—' : String(courses.count), hint: 'Academic course records' },
          { label: 'Resources', value: materials.count == null ? '—' : String(materials.count), hint: 'Study & publications' },
          { label: 'Announcements', value: announcements.count == null ? '—' : String(announcements.count), hint: 'Fellowship notices' },
        ]);
        if (errors.length) setNotice('Admin access verified. Some counts are unavailable; inspect the modules below.');
      } finally {
        if (active) {
          setLoading(false);
          setMetricsLoading(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const modules = [
    ['EXCO Administration Portal', 'Executive reports, semester archives, permissions, handovers & backups', '/exco'],
    ['Units & departments', 'Approve unit join requests, manage coordinators, and post unit media', '/admin/units'],
    ['Digital archives', 'Browse academic session and semester folders', '/archives'],
    ['Content studio', 'Create, publish and remove courses, announcements and events', '/admin/content'],
    ['Members & levels', 'Review profiles, assign EXCO offices and promote nursing levels', '/admin/members'],
    ['Resources & publications', 'Publish Bible studies, Christian articles and study files', '/admin/materials'],
    ['CBT question bank', 'Create questions, answer keys and explanations', '/admin/cbt'],
    ['File archive', 'Upload, publish and secure fellowship documents', '/admin/files'],
    ['Gallery', 'Arrange fellowship photos and videos by session & category', '/admin/gallery'],
    ['Community moderation', 'Review posts and comments', '/admin/community'],
    ['Event management', 'Create and publish fellowship events', '/admin/events'],
  ];

  return (
    <main className="member-page">
      <header className="topbar">
        <Link href="/dashboard" className="brand">
          <span className="brand-mark">FCN</span>
          <span>
            <b>FCN Unimaid</b>
            <small>Admin dashboard</small>
          </span>
        </Link>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <ThemeToggle />
          <Link href="/dashboard" className="text-link">
            ← Member view
          </Link>
        </div>
      </header>
      <section className="member-heading">
        <span className="eyebrow">Authorised access</span>
        <h1>
          Fellowship <em>admin.</em>
        </h1>
        <p>Live overview and tools for organising the fellowship, units, publications, and institutional records.</p>
      </section>
      {loading ? (
        <SkeletonCardGrid count={6} columns={2} />
      ) : ok && (
        <>
          <section
            aria-label="Administration summary"
            style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(145px,1fr))', gap: 12, marginBottom: 24 }}
          >
            {metricsLoading
              ? ['Members', 'Unit requests', 'Courses', 'Resources', 'Announcements'].map((label) => (
                  <article key={label} className="fcn-metric-card">
                    <small>{label}</small>
                    <SkeletonBox width={54} height={32} radius={8} style={{ margin: '10px 0' }} />
                    <SkeletonBox width="75%" height={12} radius={6} />
                  </article>
                ))
              : metrics.map((m) => (
                  <article key={m.label} className="fcn-metric-card">
                    <small>{m.label}</small>
                    <h2>{m.value}</h2>
                    <p>{m.hint}</p>
                  </article>
                ))}
          </section>
          <div className="admin-module-grid">
            {modules.map(([title, desc, url]) => (
              <Link key={title} href={url}>
                <article>
                  <h2>{title}</h2>
                  <p>{desc}</p>
                  <span>Open module ↗</span>
                </article>
              </Link>
            ))}
          </div>
        </>
      )}
      {!loading && notice && <p className="dash-status">{notice}</p>}
      <FloatingTabBar active="profile" />
    </main>
  );
}
