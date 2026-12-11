'use client';
import { FloatingTabBar } from '@/components/fcn-ui';
import { SkeletonSectionRows } from '@/components/fcn-skeleton';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import RichContent from '@/components/rich-content';
import { supabase } from '@/lib/supabase';

type Notice = { id: string; title: string; body: unknown; published_at: string | null; created_at: string };

export default function AnnouncementsPage() {
  const [rows, setRows] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [message, setMessage] = useState(supabase ? '' : 'Supabase is not configured.');

  useEffect(() => {
    if (!supabase) {
      return;
    }
    let alive = true;
    const load = async () => {
      try {
        const { data, error } = await supabase!
          .from('announcements')
          .select('id,title,body,published_at,created_at')
          .eq('status', 'published')
          .order('published_at', { ascending: false });
        if (!alive) return;
        if (error) setMessage(error.message);
        else {
          setRows((data ?? []) as Notice[]);
          setMessage(data?.length ? '' : 'No announcements have been published yet.');
        }
      } finally {
        if (alive) setLoading(false);
      }
    };
    void load();
    const channel = supabase!
      .channel('fcn-announcements-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'announcements' }, () => void load())
      .subscribe();
    return () => {
      alive = false;
      void supabase!.removeChannel(channel);
    };
  }, []);

  return (
    <main className="member-page">
      <header className="topbar">
        <Link href="/" className="brand">
          <span className="brand-mark">FCN</span>
          <span>
            <b>FCN Unimaid</b>
            <small>Announcements</small>
          </span>
        </Link>
        <div style={{ display: 'flex', gap: 8 }}>
          <Link href="/events" className="text-link">
            Events
          </Link>
          <Link href="/" className="text-link">
            ← Home
          </Link>
        </div>
      </header>
      <section className="member-heading">
        <span className="eyebrow">Fellowship News · Open access</span>
        <h1>
          Stay <em>connected.</em>
        </h1>
        <p>Official fellowship announcements, prayer notices, evangelism updates and unit programmes.</p>
      </section>
      {loading ? (
        <SkeletonSectionRows count={4} />
      ) : (
        <div className="announcement-list">
          {rows.map((n) => (
            <article className="announcement-card" key={n.id}>
              <span className="eyebrow">
                {n.published_at ? new Date(n.published_at).toLocaleDateString() : 'Fellowship update'}
              </span>
              <h2>{n.title}</h2>
              <RichContent value={n.body} />
            </article>
          ))}
        </div>
      )}
      {!loading && message && <p className="dash-status">{message}</p>}
      <FloatingTabBar active="home" />
    </main>
  );
}
