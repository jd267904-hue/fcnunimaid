'use client';
import { FcnCrest, FloatingTabBar } from '@/components/fcn-ui';
import { SkeletonDashboard, SkeletonUpdatesList } from '@/components/fcn-skeleton';
import { PWAInstallButton } from '@/components/pwa-install';
import ThemeToggle from '@/components/theme-toggle';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { Bell, Users, ArrowUpRight, Lock, User } from 'lucide-react';

export default function DashboardPage() {
  const [name, setName] = useState('Member');
  const [level, setLevel] = useState('100');
  const [office, setOffice] = useState<string | null>(null);
  const [isExco, setIsExco] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(Boolean(supabase));
  const [loadingUpdates, setLoadingUpdates] = useState(Boolean(supabase));
  const [status, setStatus] = useState(supabase ? '' : 'Supabase is not configured.');
  const [unread, setUnread] = useState(0);
  const [notices, setNotices] = useState<{ id: string; title: string; published_at: string | null }[]>([]);
  const [events, setEvents] = useState<{ id: string; title: string; starts_at: string; location: string | null }[]>([]);

  useEffect(() => {
    if (!supabase) {
      return;
    }
    let alive = true;
    void (async () => {
      try {
        const {
          data: { user },
          error,
        } = await supabase!.auth.getUser();
        if (error || !user) {
          window.location.href = '/login';
          return;
        }

        const primaryProfile = await supabase!
          .from('profiles')
          .select('display_name,current_level,role,exco_office,exco_approved')
          .eq('id', user.id)
          .single();
        let profileData: unknown = primaryProfile.data;
        let profileError = primaryProfile.error;
        if (profileError && /column/i.test(profileError.message)) {
          const fallbackProfile = await supabase!
            .from('profiles')
            .select('display_name,current_level,role')
            .eq('id', user.id)
            .single();
          profileData = fallbackProfile.data;
          profileError = fallbackProfile.error;
        }
        const noticeCount = await supabase!.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null);
        if (!alive) return;
        if (profileError || !profileData) {
          setStatus('Your member profile could not be loaded. Contact an administrator.');
          return;
        }
        const p = profileData as {
          display_name: string;
          current_level: string;
          role?: string;
          exco_office?: string | null;
          exco_approved?: boolean;
        };
        setName(p.display_name);
        setLevel(p.current_level);
        setOffice(p.exco_office ?? null);
        setIsExco(['admin', 'super_admin'].includes(p.role ?? '') || (p.role === 'executive' && p.exco_approved !== false));
        setUnread(noticeCount.count ?? 0);
      } finally {
        if (alive) setLoadingProfile(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    void (async () => {
      try {
        const [n, e] = await Promise.all([
          supabase
            .from('announcements')
            .select('id,title,published_at')
            .eq('status', 'published')
            .order('published_at', { ascending: false })
            .limit(3),
          supabase
            .from('fellowship_events')
            .select('id,title,starts_at,location')
            .eq('status', 'published')
            .gte('starts_at', new Date().toISOString())
            .order('starts_at', { ascending: true })
            .limit(3),
        ]);
        if (!alive) return;
        if (!n.error) setNotices((n.data ?? []) as { id: string; title: string; published_at: string | null }[]);
        if (!e.error) setEvents((e.data ?? []) as { id: string; title: string; starts_at: string; location: string | null }[]);
      } finally {
        if (alive) setLoadingUpdates(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  async function signOut() {
    await supabase?.auth.signOut();
    window.location.href = '/';
  }

  return (
    <main className="dashboard-shell">
      <header className="topbar">
        <Link href="/" className="brand">
          <FcnCrest size={42} />
          <span>
            <b>FCN Unimaid</b>
            <small>Member dashboard</small>
          </span>
        </Link>
        <div className="dash-header-actions">
          <ThemeToggle />
          <PWAInstallButton compact />
          <Link href="/profile" aria-label="My profile" title="My profile">
            <User size={19} />
          </Link>
          <Link href="/members" aria-label="Member directory" title="Member directory">
            <Users size={19} />
          </Link>
          <Link href="/notifications" className="dash-notification-link" aria-label={unread + ' unread notifications'}>
            <Bell size={19} />
            {unread > 0 && <span>{unread > 99 ? '99+' : unread}</span>}
          </Link>
          <button className="login-btn" onClick={signOut}>
            Sign out
          </button>
        </div>
      </header>

      {loadingProfile ? (
        <SkeletonDashboard />
      ) : (
        <>
          <section className="dash-welcome fcn-dash-hero">
            <div className="fcn-dash-hero-copy">
              <span className="fcn-hero-kicker">Members&apos; Portal</span>
              <h1>Welcome, {name.split(' ')[0]}.</h1>
              <p>Faith, knowledge, and service together in fellowship.</p>
              <div className="member-chip">
                {level} Level · FCN Member{office ? ` · ${office}` : ''}
              </div>
              <p style={{ marginTop: 14 }}>
                <Link href="/profile" className="fcn-dash-profile-link">
                  Manage profile and ID privacy settings ↗
                </Link>
              </p>
              <div className="dash-welcome-actions">
                <Link href="/notifications">
                  <Bell size={16} /> Notifications {unread > 0 && <b>{unread} new</b>}
                  <ArrowUpRight size={15} />
                </Link>
                <Link href="/members">
                  <Users size={16} /> Find members <ArrowUpRight size={15} />
                </Link>
                <Link href="/exco">
                  <Lock size={16} /> {isExco ? 'EXCO Administration Portal' : 'EXCO Portal'} <ArrowUpRight size={15} />
                </Link>
              </div>
            </div>
            <div className="fcn-dash-hero-crest">
              <FcnCrest size={92} hd />
            </div>
          </section>

          <section className="dash-cards">
            {[
              ['Resources & publications', 'Bible study, Christian articles, nursing & level materials', '/learning'],
              ['Practice CBT', 'Untimed practice, then review answers and explanations', '/cbt'],
              ['Units & departments', 'Evangelism, Prayer, Holistic Voices & Academics', '/units'],
              ['About FCN & Constitution', 'History, vision, mission, core values & leadership', '/about'],
              ['Announcements', 'Official fellowship updates and notices', '/announcements'],
              ['Events & programmes', 'Fellowship meetings, prayers, evangelism & retreats', '/events'],
              ['Digital archives', 'Session & semester institutional records', '/archives'],
              ['Gallery', 'Event photos & videos arranged by session', '/gallery'],
              ['Alumni platform', 'Stay connected with graduated FCN members', '/alumni'],
              ['Community feed', 'Share, like, comment and discuss on WhatsApp', '/community'],
              ['Member directory', 'Discover members and connect with consent', '/members'],
              ['EXCO Administration Portal', 'Executive reports, minutes, finances & handovers', '/exco'],
            ].map(([t, d, url]) => (
              <Link className="dash-card-link" href={url} key={t}>
                <article>
                  <h2>{t}</h2>
                  <p>{d}</p>
                  <span className="feature-index">Open space ↗</span>
                </article>
              </Link>
            ))}
          </section>
        </>
      )}

      <section className="dash-cards" style={{ marginTop: 20 }}>
        <article className="dash-card">
          <h2>Latest announcements</h2>
          {loadingUpdates ? (
            <SkeletonUpdatesList count={3} />
          ) : notices.length ? (
            notices.map((n) => (
              <p key={n.id}>
                <Link href="/announcements">{n.title} ↗</Link>
                <small style={{ display: 'block', color: 'var(--fcn-muted, #52645a)' }}>
                  {n.published_at ? new Date(n.published_at).toLocaleDateString() : ''}
                </small>
              </p>
            ))
          ) : (
            <p>No published announcements yet.</p>
          )}
        </article>
        <article className="dash-card">
          <h2>Upcoming events</h2>
          {loadingUpdates ? (
            <SkeletonUpdatesList count={3} />
          ) : events.length ? (
            events.map((e) => (
              <p key={e.id}>
                <b>{e.title}</b>
                <small style={{ display: 'block', color: 'var(--fcn-muted, #52645a)' }}>
                  {new Date(e.starts_at).toLocaleString()} · {e.location ?? 'Location to be announced'}
                </small>
              </p>
            ))
          ) : (
            <p>No upcoming events published.</p>
          )}
        </article>
      </section>

      {!loadingProfile && status && <p className="dash-status">{status}</p>}
      <p className="admin-shortcut">
        <Link href="/exco">EXCO Administration Portal ↗</Link> · <Link href="/admin">Content &amp; CBT Admin ↗</Link>
      </p>
      <FloatingTabBar active="profile" />
    </main>
  );
}