'use client';
import { FloatingTabBar } from '@/components/fcn-ui';
import { SkeletonGallery } from '@/components/fcn-skeleton';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

type Album = {
  id: string;
  title: string;
  description: string | null;
  event_date: string | null;
  academic_session?: string | null;
  category?: string | null;
};
type Item = { id: string; album_id: string | null; media_url: string; caption: string | null; mime_type: string };

export default function GalleryPage() {
  const [albums, setAlbums] = useState<Album[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [sessionFilter, setSessionFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [loading, setLoading] = useState(Boolean(supabase));
  const [message, setMessage] = useState(supabase ? '' : 'Supabase is not configured.');

  useEffect(() => {
    if (!supabase) {
      return;
    }
    let alive = true;
    void (async () => {
      try {
        const primaryRes = await supabase
          .from('gallery_albums')
          .select('id,title,description,event_date,academic_session,category')
          .eq('status', 'published')
          .order('event_date', { ascending: false });
        if (!alive) return;
        let albumRows: Album[] = (primaryRes.data ?? []) as Album[];
        let loadError = primaryRes.error;
        if (loadError && /column/i.test(loadError.message)) {
          const fallbackRes = await supabase
            .from('gallery_albums')
            .select('id,title,description,event_date')
            .eq('status', 'published')
            .order('event_date', { ascending: false });
          if (!alive) return;
          albumRows = (fallbackRes.data ?? []) as Album[];
          loadError = fallbackRes.error;
        }
        if (loadError) {
          setMessage(loadError.message);
          return;
        }
        setAlbums(albumRows);
        if (albumRows.length) {
          const { data: i } = await supabase
            .from('gallery_items')
            .select('id,album_id,media_url,caption,mime_type')
            .in(
              'album_id',
              albumRows.map((x) => x.id)
            )
            .order('created_at', { ascending: false });
          if (!alive) return;
          setItems((i ?? []) as Item[]);
        }
        setMessage(albumRows.length ? '' : 'Gallery albums will appear when published.');
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const sessions = useMemo(
    () => Array.from(new Set(albums.map((a) => a.academic_session).filter(Boolean))) as string[],
    [albums]
  );

  const visibleAlbums = useMemo(
    () =>
      albums.filter(
        (a) =>
          (sessionFilter === 'all' || a.academic_session === sessionFilter) &&
          (categoryFilter === 'all' || (a.category ?? 'event') === categoryFilter)
      ),
    [albums, sessionFilter, categoryFilter]
  );

  return (
    <main className="member-page">
      <header className="topbar">
        <Link href="/" className="brand">
          <span className="brand-mark">FCN</span>
          <span>
            <b>FCN Unimaid</b>
            <small>Fellowship gallery</small>
          </span>
        </Link>
        <Link href="/" className="text-link">
          ← Home
        </Link>
      </header>
      <section className="member-heading">
        <span className="eyebrow">Our Shared Memories · Open access</span>
        <h1>
          Moments of <em>grace.</em>
        </h1>
        <p>
          Event photos and videos, evangelism outreaches, conferences, retreats, sendforth ceremonies, and historical
          fellowship records arranged by event, date, and academic session.
        </p>
        <div className="learning-tools" style={{ marginTop: 18 }}>
          <label>
            Academic session
            <select value={sessionFilter} onChange={(e) => setSessionFilter(e.target.value)}>
              <option value="all">All sessions</option>
              {sessions.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <label>
            Activity category
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
              <option value="all">All activities</option>
              <option value="event">Fellowship events</option>
              <option value="evangelism">Evangelism &amp; outreach</option>
              <option value="retreat">Retreats &amp; conferences</option>
              <option value="sendforth">Sendforth ceremonies</option>
              <option value="historical">Historical photos</option>
              <option value="special">Special activities</option>
            </select>
          </label>
        </div>
      </section>
      {loading ? (
        <SkeletonGallery albums={3} photos={6} />
      ) : (
        visibleAlbums.map((a) => (
          <section className="course-section gallery-album" key={a.id}>
            <div className="course-title">
              <span className="eyebrow">
                {a.academic_session ? `${a.academic_session} session` : 'Fellowship album'}
                {a.category ? ` · ${a.category.charAt(0).toUpperCase() + a.category.slice(1)}` : ''}
              </span>
              <h2>{a.title}</h2>
              {a.description && <p>{a.description}</p>}
              {a.event_date && <span className="file-meta">{a.event_date}</span>}
            </div>
            <div className="gallery-grid">
              {items
                .filter((i) => i.album_id === a.id)
                .map((i) =>
                  i.mime_type.startsWith('video/') ? (
                    <figure key={i.id}>
                      <video src={i.media_url} controls preload="metadata" style={{ width: '100%', aspectRatio: '1', objectFit: 'cover' }} />
                      {i.caption && <figcaption>{i.caption}</figcaption>}
                    </figure>
                  ) : (
                    <figure key={i.id}>
                      <img src={i.media_url} alt={i.caption ?? a.title} loading="lazy" />
                      {i.caption && <figcaption>{i.caption}</figcaption>}
                    </figure>
                  )
                )}
            </div>
          </section>
        ))
      )}
      {!loading && message && <p className="dash-status">{message}</p>}
      <FloatingTabBar active="home" />
    </main>
  );
}
