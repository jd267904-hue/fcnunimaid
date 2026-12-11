'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ArrowRight,
  ArrowUpRight,
  Bell,
  BookOpen,
  CalendarDays,
  ChevronRight,
  FileText,
  GraduationCap,
  Heart,
  Image as ImageIcon,
  Info,
  Layers,
  Lock,
  MessageCircle,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Users,
} from 'lucide-react';
import { FcnCrest, GlassCard, PillButton, SectionHeader, FloatingTabBar } from '@/components/fcn-ui';
import { SkeletonUpdatesList } from '@/components/fcn-skeleton';
import { PWAInstallButton } from '@/components/pwa-install';
import ThemeToggle from '@/components/theme-toggle';
import { supabase } from '@/lib/supabase';
import { DEFAULT_INSTITUTIONAL_CONTENT, DEFAULT_UNITS, getUnitImage } from '@/lib/fcn-data';

type AnnouncementPreview = { id: string; title: string; published_at: string | null };
type EventPreview = { id: string; title: string; starts_at: string; location: string | null; event_type: string };

const areas = [
  { name: 'About FCN', tag: 'Identity', href: '/about', icon: Info, detail: 'History, vision, mission, constitution & leadership' },
  { name: 'Units & departments', tag: 'Ministry', href: '/units', icon: Layers, detail: 'Evangelism, Prayer, Holistic Voices & Academics' },
  { name: 'Announcements', tag: 'Updates', href: '/announcements', icon: Bell, detail: 'Official notices and fellowship news' },
  { name: 'Events & programmes', tag: 'Gather', href: '/events', icon: CalendarDays, detail: 'Meetings, prayers, evangelism & retreats' },
  { name: 'Resources & study', tag: 'Academic', href: '/learning', icon: BookOpen, detail: 'Bible study, Christian & nursing materials' },
  { name: 'Practice CBT', tag: 'Practice', href: '/cbt', icon: ShieldCheck, detail: 'Untimed practice with explanations' },
  { name: 'Gallery', tag: 'Memories', href: '/gallery', icon: ImageIcon, detail: 'Photos & videos by event and session' },
  { name: 'Community feed', tag: 'Connect', href: '/community', icon: MessageCircle, detail: 'Encourage and share with members' },
  { name: 'Alumni platform', tag: 'Alumni', href: '/alumni', icon: GraduationCap, detail: 'Stay connected after graduation' },
  { name: 'Digital archives', tag: 'Records', href: '/archives', icon: Archive, detail: 'Session & semester institutional records' },
  { name: 'Documents & files', tag: 'Files', href: '/files', icon: FileText, detail: 'Reports, minutes and shared files' },
  { name: 'EXCO portal', tag: 'Admin', href: '/exco', icon: Lock, detail: 'Password-protected executive portal' },
];

const categories = ['All', 'Identity', 'Ministry', 'Study', 'Events', 'Admin'];

const unitThemes = ['spotlight-emerald', 'spotlight-sanctuary', 'spotlight-forest', 'spotlight-crimson'];

export default function HomePage() {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState('All');
  const [notices, setNotices] = useState<AnnouncementPreview[]>([]);
  const [events, setEvents] = useState<EventPreview[]>([]);
  const [loadingUpdates, setLoadingUpdates] = useState(Boolean(supabase));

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
            .select('id,title,starts_at,location,event_type')
            .eq('status', 'published')
            .gte('starts_at', new Date().toISOString())
            .order('starts_at', { ascending: true })
            .limit(3),
        ]);
        if (!alive) return;
        if (!n.error && n.data) setNotices(n.data as AnnouncementPreview[]);
        if (!e.error && e.data) setEvents(e.data as EventPreview[]);
      } finally {
        if (alive) setLoadingUpdates(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const filtered = useMemo(
    () =>
      areas.filter((a) => {
        const matchCat =
          selected === 'All' ||
          a.tag.toLowerCase().includes(selected.toLowerCase()) ||
          a.name.toLowerCase().includes(selected.toLowerCase()) ||
          a.detail.toLowerCase().includes(selected.toLowerCase());
        const matchQuery = (a.name + ' ' + a.detail + ' ' + a.tag).toLowerCase().includes(query.toLowerCase());
        return matchCat && matchQuery;
      }),
    [query, selected]
  );

  return (
    <main className="fcn-home">
      <header className="fcn-home-top">
        <Link href="/" className="fcn-top-brand">
          <FcnCrest size={42} />
          <span className="fcn-top-wordmark">FCN Unimaid</span>
        </Link>

        <nav className="fcn-top-nav" aria-label="Quick navigation">
          <Link href="/about">About</Link>
          <Link href="/units">Units</Link>
          <Link href="/events">Events</Link>
          <Link href="/exco">EXCO</Link>
        </nav>

        <div className="fcn-top-actions">
          <ThemeToggle />
          <PWAInstallButton compact />
          <Link href="/announcements" className="fcn-bell" aria-label="Announcements">
            <Bell size={18} />
          </Link>
        </div>
      </header>

      <section className="fcn-home-intro fcn-reveal">
        <p className="fcn-intro-kicker">Fellowship of Christian Nurses · University of Maiduguri</p>
        <h1>Faith, care &amp; purpose in one digital home.</h1>
      </section>

      <div className="fcn-home-search">
        <Search size={18} />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search spaces, units, archives, EXCO portal…"
          aria-label="Search FCN Unimaid"
        />
        <button
          type="button"
          aria-label="Toggle ministry filter"
          onClick={() => setSelected(selected === 'All' ? 'Ministry' : 'All')}
        >
          <SlidersHorizontal size={17} />
        </button>
      </div>

      <div className="fcn-home-chips" role="tablist" aria-label="Explore categories">
        {categories.map((c) => (
          <button key={c} type="button" className={selected === c ? 'active' : ''} onClick={() => setSelected(c)}>
            {c}
          </button>
        ))}
      </div>

      <section className="fcn-home-feature fcn-reveal fcn-delay-1">
        <img
          src="/images/hero-fellowship.jpg"
          alt=""
          aria-hidden="true"
          className="fcn-hero-bg-img"
          referrerPolicy="no-referrer"
        />
        <div className="fcn-feature-copy">
          <span className="fcn-hero-kicker">Official Digital Platform</span>
          <h2>Growing in faith. Serving with love.</h2>
          <p>{DEFAULT_INSTITUTIONAL_CONTENT.vision}</p>
          <div className="fcn-feature-actions">
            <Link href="/register" className="fcn-hero-cta">
              Members&apos; portal <ArrowRight size={16} />
            </Link>
            <Link href="/about" className="fcn-hero-link">
              About &amp; Constitution
            </Link>
            <Link href="/exco" className="fcn-hero-link">
              EXCO Portal
            </Link>
          </div>
        </div>
        <div className="fcn-feature-crest-wrap">
          <div className="fcn-crest-medallion">
            <FcnCrest size={138} hd />
          </div>
          <span>Faith · Knowledge · Service</span>
        </div>
      </section>

      <section className="fcn-reveal fcn-delay-2">
        <SectionHeader title="Fellowship units" href="/units" />
        <div className="fcn-spotlight-rail">
          {DEFAULT_UNITS.map((unit, idx) => (
            <Link
              key={unit.slug}
              href={`/units/${unit.slug}`}
              className={`fcn-spotlight-card ${unitThemes[idx % unitThemes.length]}`}
            >
              <img
                src={getUnitImage(unit.slug)}
                alt=""
                aria-hidden="true"
                className="fcn-spotlight-bg"
                loading="lazy"
                referrerPolicy="no-referrer"
              />
              <div className="fcn-spotlight-scrim" aria-hidden="true" />
              <div className="fcn-spotlight-top">
                <span className="fcn-spotlight-label">Unit</span>
                <span className="fcn-spotlight-action" aria-hidden="true">
                  <ArrowUpRight size={15} />
                </span>
              </div>
              <div className="fcn-spotlight-bottom">
                <b>{unit.name}</b>
                <span>{unit.meeting_schedule}</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="fcn-access-grid" aria-label="Access levels">
        <Link href="/about" className="fcn-access-card">
          <small>Open access</small>
          <strong>Public &amp; Visitors</strong>
          <p>About FCN, Vision &amp; Mission, Units, Events, Gallery &amp; Alumni overview</p>
        </Link>
        <Link href="/login" className="fcn-access-card">
          <small>Login required</small>
          <strong>Members&apos; Portal</strong>
          <p>Study resources, CBT practice, community, profile &amp; member updates</p>
        </Link>
        <Link href="/exco" className="fcn-access-card exco">
          <small>Restricted access</small>
          <strong>EXCO Portal</strong>
          <p>Executive reports, semester archives, permissions &amp; handovers</p>
        </Link>
      </section>

      <section className="fcn-vision-strip">
        <div>
          <small>Our vision</small>
          <p>{DEFAULT_INSTITUTIONAL_CONTENT.vision}</p>
        </div>
        <div>
          <small>Our mission</small>
          <p>{DEFAULT_INSTITUTIONAL_CONTENT.mission}</p>
        </div>
      </section>

      <section>
        <SectionHeader title="Latest updates & programmes" href="/announcements" />
        <div className="fcn-home-updates">
          <article className="fcn-update-box">
            <div className="fcn-update-head">
              <b>Latest announcements</b>
              <Link href="/announcements" className="fcn-circle-link" aria-label="All announcements">
                <ArrowUpRight size={15} />
              </Link>
            </div>
            {loadingUpdates ? (
              <SkeletonUpdatesList count={3} />
            ) : notices.length > 0 ? (
              notices.map((n) => (
                <Link key={n.id} href="/announcements" className="fcn-update-row">
                  <span>{n.title}</span>
                  <small>{n.published_at ? new Date(n.published_at).toLocaleDateString() : 'Published'}</small>
                </Link>
              ))
            ) : (
              <p className="fcn-update-empty">
                Official fellowship notices and updates published by the EXCO will appear here.
              </p>
            )}
          </article>
          <article className="fcn-update-box">
            <div className="fcn-update-head">
              <b>Upcoming programmes</b>
              <Link href="/events" className="fcn-circle-link" aria-label="All events">
                <ArrowUpRight size={15} />
              </Link>
            </div>
            {loadingUpdates ? (
              <SkeletonUpdatesList count={3} />
            ) : events.length > 0 ? (
              events.map((ev) => (
                <Link key={ev.id} href="/events" className="fcn-update-row">
                  <span>{ev.title}</span>
                  <small>
                    {new Date(ev.starts_at).toLocaleDateString()} · {ev.location ?? 'UNIMAID'}
                  </small>
                </Link>
              ))
            ) : (
              <p className="fcn-update-empty">
                Weekly fellowship, prayer meetings, evangelism outreaches and retreats appear here.
              </p>
            )}
          </article>
        </div>
      </section>

      <section>
        <SectionHeader title="Nursing academic levels" href="/learning" />
        <div className="fcn-level-list">
          {['100', '200', '300', '400', '500'].map((l) => (
            <Link href={'/learning?level=' + l} key={l}>
              <b>{l}</b>
              <small>Level</small>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <SectionHeader title="Explore FCN Unimaid" href="/dashboard" />
        <div className="fcn-area-grid">
          {filtered.map(({ name, tag, href, icon: Icon, detail }, i) => (
            <Link href={href} key={name} className="fcn-area-card">
              <span className={'fcn-area-icon tint-' + (i % 4)}>
                <Icon size={20} />
              </span>
              <small>{tag}</small>
              <b>{name}</b>
              <p>{detail}</p>
              <ChevronRight className="fcn-area-arrow" size={17} />
            </Link>
          ))}
        </div>
        {filtered.length === 0 && <GlassCard>No spaces match this search. Try another keyword.</GlassCard>}
      </section>

      <section className="fcn-home-community fcn-reveal">
        <img
          src="/images/community-alumni.jpg"
          alt=""
          aria-hidden="true"
          className="fcn-community-bg-img"
          loading="lazy"
          referrerPolicy="no-referrer"
        />
        <div className="fcn-community-orbit">
          <Heart size={26} />
        </div>
        <div>
          <small>Alumni &amp; Fellowship Connection</small>
          <h2>Serving FCN across generations.</h2>
          <p>
            Whether you are in 100 Level, serving on the Executive Council, or an alumnus in clinical practice, FCN
            UNIMAID remains your digital home.
          </p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <PillButton href="/community">
              Open community <ArrowRight size={16} />
            </PillButton>
            <Link href="/alumni" className="fcn-pill-button secondary">
              <Users size={15} /> Alumni platform
            </Link>
          </div>
        </div>
      </section>

      <footer className="fcn-home-footer">
        <span>FCN Unimaid · University of Maiduguri Chapter</span>
        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
          <Link href="/about">About FCN</Link>
          <Link href="/units">Units</Link>
          <Link href="/alumni">Alumni</Link>
          <Link href="/login">Members</Link>
          <Link href="/exco">EXCO Portal</Link>
        </div>
      </footer>
      <FloatingTabBar active="home" />
    </main>
  );
}
