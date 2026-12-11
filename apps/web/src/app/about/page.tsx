'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BookOpen, Compass, Crown, HeartHandshake, History, Scale, ShieldCheck } from 'lucide-react';
import { FloatingTabBar } from '@/components/fcn-ui';
import { SkeletonSectionRows } from '@/components/fcn-skeleton';
import { supabase } from '@/lib/supabase';
import { DEFAULT_INSTITUTIONAL_CONTENT, DEFAULT_LEADERSHIP, type LeadershipEntry } from '@/lib/fcn-data';

type InfoRecord = { slug: string; title: string; content: Record<string, unknown> };

export default function AboutFcnPage() {
  const [leadership, setLeadership] = useState<LeadershipEntry[]>(DEFAULT_LEADERSHIP);
  const [sessionFilter, setSessionFilter] = useState('all');
  const [customInfo, setCustomInfo] = useState<Record<string, InfoRecord>>({});
  const [loadingLead, setLoadingLead] = useState(Boolean(supabase));

  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    void (async () => {
      try {
        const [leadRes, infoRes] = await Promise.all([
          supabase
            .from('leadership_history')
            .select('id,academic_session,office_title,full_name,level_or_status,bio,is_current')
            .order('is_current', { ascending: false })
            .order('academic_session', { ascending: false })
            .order('sort_order'),
          supabase.from('fcn_institutional_info').select('slug,title,content').order('sort_order'),
        ]);
        if (!alive) return;
        if (!leadRes.error && leadRes.data && leadRes.data.length > 0) {
          setLeadership(leadRes.data as LeadershipEntry[]);
        }
        if (!infoRes.error && infoRes.data) {
          const map: Record<string, InfoRecord> = {};
          for (const row of infoRes.data as InfoRecord[]) {
            map[row.slug] = row;
          }
          setCustomInfo(map);
        }
      } finally {
        if (alive) setLoadingLead(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const vision =
    (customInfo.vision_mission?.content?.vision as string | undefined) ?? DEFAULT_INSTITUTIONAL_CONTENT.vision;
  const mission =
    (customInfo.vision_mission?.content?.mission as string | undefined) ?? DEFAULT_INSTITUTIONAL_CONTENT.mission;
  const history =
    (customInfo.history?.content?.text as string | undefined) ?? DEFAULT_INSTITUTIONAL_CONTENT.history;

  const sessions = Array.from(new Set(leadership.map((l) => l.academic_session)));
  const shownLeadership =
    sessionFilter === 'all' ? leadership : leadership.filter((l) => l.academic_session === sessionFilter);

  return (
    <main className="member-page">
      <header className="topbar">
        <Link href="/" className="brand">
          <span className="brand-mark">FCN</span>
          <span>
            <b>FCN Unimaid</b>
            <small>About the fellowship</small>
          </span>
        </Link>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link href="/units" className="text-link">
            Units
          </Link>
          <Link href="/" className="text-link">
            ← Home
          </Link>
        </div>
      </header>

      <section className="member-heading">
        <span className="eyebrow">University of Maiduguri Chapter</span>
        <h1>
          Fellowship of <em>Christian Nurses.</em>
        </h1>
        <p>
          Our identity, history, spiritual foundation, governing constitution, and leadership continuity across
          generations.
        </p>
      </section>

      <section className="fcn-about-grid">
        <article className="announcement-card">
          <span className="eyebrow">
            <Compass size={13} style={{ marginRight: 6 }} />
            Our Vision
          </span>
          <h2>Where God is leading us</h2>
          <p>{vision}</p>
        </article>
        <article className="announcement-card">
          <span className="eyebrow">
            <HeartHandshake size={13} style={{ marginRight: 6 }} />
            Our Mission
          </span>
          <h2>What we do daily</h2>
          <p>{mission}</p>
        </article>
      </section>

      <article className="announcement-card">
        <span className="eyebrow">
          <History size={13} style={{ marginRight: 6 }} />
          History &amp; Heritage
        </span>
        <h2>Our story at UNIMAID</h2>
        <p style={{ lineHeight: 1.8 }}>{history}</p>
      </article>

      <article className="announcement-card">
        <span className="eyebrow">
          <BookOpen size={13} style={{ marginRight: 6 }} />
          Aims &amp; Objectives
        </span>
        <h2>Purpose of the fellowship</h2>
        <ul className="fcn-clean-list">
          {DEFAULT_INSTITUTIONAL_CONTENT.aims.map((aim) => (
            <li key={aim}>{aim}</li>
          ))}
        </ul>
      </article>

      <section style={{ margin: '20px 0' }}>
        <span className="eyebrow">Core Values &amp; Beliefs</span>
        <div className="admin-module-grid" style={{ marginTop: 12 }}>
          {DEFAULT_INSTITUTIONAL_CONTENT.coreValues.map((v) => (
            <article key={v.title} style={{ minHeight: 130 }}>
              <h2>{v.title}</h2>
              <p>{v.detail}</p>
            </article>
          ))}
        </div>
      </section>

      <article className="announcement-card" id="constitution">
        <span className="eyebrow">
          <Scale size={13} style={{ marginRight: 6 }} />
          FCN Constitution Library
        </span>
        <h2>Governing principles &amp; articles</h2>
        <p className="file-meta">
          Summary of the FCN University of Maiduguri Chapter Constitution governing membership, units, executive
          accountability, and permanent archival custody.
        </p>
        <div className="fcn-constitution-list">
          {DEFAULT_INSTITUTIONAL_CONTENT.constitutionArticles.map((art) => (
            <section key={art.article} className="fcn-constitution-item">
              <h3>{art.article}</h3>
              <p>{art.summary}</p>
            </section>
          ))}
        </div>
      </article>

      <article className="announcement-card" id="leadership">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <span className="eyebrow">
              <Crown size={13} style={{ marginRight: 6 }} />
              Leadership Structure &amp; History
            </span>
            <h2 style={{ margin: '6px 0' }}>Current &amp; past executives</h2>
          </div>
          <label className="level-picker" style={{ marginTop: 0 }}>
            Session
            <select value={sessionFilter} onChange={(e) => setSessionFilter(e.target.value)}>
              <option value="all">All sessions</option>
              {sessions.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
        </div>
        {loadingLead ? (
          <div style={{ marginTop: 16 }}>
            <SkeletonSectionRows count={3} />
          </div>
        ) : (
          <div className="admin-content-list" style={{ marginTop: 16 }}>
            {shownLeadership.map((leader) => (
              <article key={leader.id}>
                <div>
                  <span className="fcn-status-badge">
                    {leader.academic_session} · {leader.is_current ? 'Current EXCO' : 'Past EXCO'}
                  </span>
                  <h3>
                    {leader.office_title} — {leader.full_name}
                  </h3>
                  <p>{leader.bio ?? leader.level_or_status ?? 'Fellowship Executive Office'}</p>
                </div>
                {leader.level_or_status && <span className="file-meta">{leader.level_or_status}</span>}
              </article>
            ))}
          </div>
        )}
      </article>

      <article className="announcement-card">
        <span className="eyebrow">
          <ShieldCheck size={13} style={{ marginRight: 6 }} />
          General Fellowship Information
        </span>
        <h2>Gather, pray &amp; serve with us</h2>
        <p>
          Weekly meetings include Bible study, prayer watches, Holistic Voices choral practice, and level-based academic
          tutorials. Explore our <Link href="/units" style={{ color: 'var(--fcn-primary-dark)', fontWeight: 800 }}>Units &amp; Departments</Link> or{' '}
          <Link href="/register" style={{ color: 'var(--fcn-primary-dark)', fontWeight: 800 }}>create a member account</Link>.
        </p>
      </article>

      <FloatingTabBar active="home" />
    </main>
  );
}
