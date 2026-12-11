'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { GraduationCap, MessageCircle, Search, ShieldCheck, UserRound } from 'lucide-react';
import { FloatingTabBar } from '@/components/fcn-ui';
import { SkeletonBox, SkeletonCardGrid } from '@/components/fcn-skeleton';
import { supabase } from '@/lib/supabase';
import { optimizeCloudinaryImage, whatsappChatUrl } from '@/lib/fcn-contact';

type AlumniRow = {
  id: string;
  display_name: string;
  graduation_session: string | null;
  workplace_or_specialty: string | null;
  bio: string | null;
  avatar_url: string | null;
  phone: string | null;
  allow_whatsapp_contact: boolean;
};

export default function AlumniPage() {
  const [alumni, setAlumni] = useState<AlumniRow[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(Boolean(supabase));
  const [status, setStatus] = useState(supabase ? '' : 'Connect Supabase to browse live alumni profiles.');

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    let alive = true;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const { data, error } = await supabase!.rpc('get_alumni_directory', {
          p_query: query.trim() || null,
        });
        if (!alive) return;
        if (error) {
          setStatus('Alumni directory will populate once graduates opt in.');
          return;
        }
        const rows = (data ?? []) as AlumniRow[];
        setAlumni(rows);
        setStatus(rows.length ? `${rows.length} alumni connected` : 'No alumni profiles listed yet.');
      } finally {
        if (alive) setLoading(false);
      }
    }, 220);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [query]);

  return (
    <main className="member-page">
      <header className="topbar">
        <Link href="/" className="brand">
          <span className="brand-mark">FCN</span>
          <span>
            <b>FCN Unimaid</b>
            <small>Alumni platform</small>
          </span>
        </Link>
        <div style={{ display: 'flex', gap: 8 }}>
          <Link href="/profile" className="text-link">
            My alumni profile
          </Link>
          <Link href="/" className="text-link">
            ← Home
          </Link>
        </div>
      </header>

      <section className="member-heading">
        <span className="eyebrow">Across Generations</span>
        <h1>
          FCN <em>Alumni Platform.</em>
        </h1>
        <p>
          Keeping graduated Christian nurses connected with the UNIMAID chapter for mentorship, fellowship updates,
          support, and enduring relationships.
        </p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 18 }}>
          <Link href="/register?status=alumni" className="primary-btn">
            <GraduationCap size={16} /> Register as Alumni
          </Link>
          <Link href="/announcements" className="text-link">
            Approved announcements ↗
          </Link>
          <Link href="/events" className="text-link">
            Fellowship events ↗
          </Link>
        </div>
      </section>

      <section className="directory-toolbar" style={{ gridTemplateColumns: '1fr' }}>
        <label className="directory-search">
          <Search size={18} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search alumni by name, graduation session, or nursing specialty…"
          />
        </label>
      </section>

      <div className="directory-count">
        <GraduationCap size={15} /> {loading ? <SkeletonBox width={160} height={13} radius={6} /> : status}
      </div>

      {loading ? (
        <SkeletonCardGrid count={6} columns={3} />
      ) : (
        <section className="directory-grid">
          {alumni.map((a) => (
            <article className="directory-card fcn-member-social-card" key={a.id}>
              <div className="directory-card-top">
                <Link href={`/members/${a.id}`} className="directory-avatar" aria-label={`View ${a.display_name}'s profile`}>
                  {a.avatar_url ? <img src={optimizeCloudinaryImage(a.avatar_url, 160, true)} alt={a.display_name} loading="lazy" /> : <UserRound size={24} />}
                </Link>
                {a.graduation_session && (
                  <span className="directory-level-pill">
                    <GraduationCap size={13} /> Class of {a.graduation_session}
                  </span>
                )}
              </div>
              <h2>
                <Link href={`/members/${a.id}`}>{a.display_name}</Link>
              </h2>
              <p>
                {a.workplace_or_specialty ? `${a.workplace_or_specialty} · ` : ''}
                {a.bio || 'FCN UNIMAID Alumnus serving in healthcare and ministry.'}
              </p>
              <div className="directory-card-actions">
                <Link className="directory-view-profile" href={`/members/${a.id}`}>
                  <UserRound size={15} /> View profile
                </Link>
                {a.phone && a.allow_whatsapp_contact ? (
                  <a
                    className="directory-whatsapp"
                    href={whatsappChatUrl(a.phone, a.display_name)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <MessageCircle size={16} /> Chat on WhatsApp
                  </a>
                ) : (
                  <span className="directory-private">
                    <ShieldCheck size={15} /> Contact kept private
                  </span>
                )}
              </div>
            </article>
          ))}
        </section>
      )}

      <FloatingTabBar active="home" />
    </main>
  );
}
