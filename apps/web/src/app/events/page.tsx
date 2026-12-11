'use client';
import { FloatingTabBar } from '@/components/fcn-ui';
import { SkeletonSectionRows } from '@/components/fcn-skeleton';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import RichContent from '@/components/rich-content';
import { supabase } from '@/lib/supabase';

type EventRow = {
  id: string;
  title: string;
  description: unknown;
  starts_at: string;
  ends_at: string | null;
  location: string | null;
  event_type: string;
  cover_url: string | null;
};

const EVENT_TYPES = ['all', 'fellowship', 'worship', 'outreach', 'academic', 'social'];

export default function EventsPage() {
  const [rows, setRows] = useState<EventRow[]>([]);
  const [kind, setKind] = useState('all');
  const [loading, setLoading] = useState(Boolean(supabase));
  const [message, setMessage] = useState(supabase ? '' : 'Supabase is not configured.');

  useEffect(() => {
    if (!supabase) {
      return;
    }
    let alive = true;
    void (async () => {
      try {
        const { data, error } = await supabase
          .from('fellowship_events')
          .select('id,title,description,starts_at,ends_at,location,event_type,cover_url')
          .eq('status', 'published')
          .order('starts_at');
        if (!alive) return;
        if (error) setMessage(error.message);
        else {
          setRows((data ?? []) as EventRow[]);
          setMessage(data?.length ? '' : 'Upcoming fellowship events will be announced here.');
        }
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const visible = useMemo(
    () =>
      kind === 'all'
        ? rows
        : rows.filter((r) =>
            kind === 'outreach' ? r.event_type === 'outreach' || r.event_type === 'service' : r.event_type === kind
          ),
    [rows, kind]
  );

  return (
    <main className="member-page">
      <header className="topbar">
        <Link href="/" className="brand">
          <span className="brand-mark">FCN</span>
          <span>
            <b>FCN Unimaid</b>
            <small>Events &amp; programmes</small>
          </span>
        </Link>
        <div style={{ display: 'flex', gap: 8 }}>
          <Link href="/announcements" className="text-link">
            Announcements
          </Link>
          <Link href="/" className="text-link">
            ← Home
          </Link>
        </div>
      </header>
      <section className="member-heading">
        <span className="eyebrow">Gather · Worship · Serve</span>
        <h1>
          Fellowship <em>events.</em>
        </h1>
        <p>Fellowship meetings, prayer meetings, evangelism activities, conferences, retreats, and sendforths.</p>
        <div className="fcn-home-chips" style={{ marginTop: 18 }}>
          {EVENT_TYPES.map((t) => (
            <button key={t} className={kind === t ? 'active' : ''} onClick={() => setKind(t)}>
              {t === 'all' ? 'All programmes' : t === 'outreach' ? 'Evangelism & outreach' : t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>
      </section>
      {loading ? (
        <SkeletonSectionRows count={4} />
      ) : (
        <div className="event-list">
          {visible.map((e) => (
            <article className="event-card" key={e.id}>
              <div className="event-date">
                <b>{new Date(e.starts_at).toLocaleDateString('en', { day: '2-digit' })}</b>
                <span>{new Date(e.starts_at).toLocaleDateString('en', { month: 'short' })}</span>
              </div>
              <div className="event-detail">
                <span className="eyebrow">
                  {e.event_type === 'service'
                    ? 'Outreach'
                    : e.event_type.charAt(0).toUpperCase() + e.event_type.slice(1)}
                </span>
                <h2>{e.title}</h2>
                {e.description != null && <RichContent value={e.description} />}
                <p className="file-meta">
                  {new Date(e.starts_at).toLocaleString()}
                  {e.ends_at ? ' – ' + new Date(e.ends_at).toLocaleTimeString() : ''}
                  {e.location ? ' · ' + e.location : ''}
                </p>
              </div>
              {e.cover_url && <img src={e.cover_url} alt={e.title} />}
            </article>
          ))}
        </div>
      )}
      {!loading && message && <p className="dash-status">{message}</p>}
      <FloatingTabBar active="home" />
    </main>
  );
}
