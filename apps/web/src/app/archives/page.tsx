'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Archive, CalendarDays, Download, Folder, Lock, Search } from 'lucide-react';
import { FloatingTabBar, ScreenHeader } from '@/components/fcn-ui';
import { SkeletonCardGrid, SkeletonSectionRows } from '@/components/fcn-skeleton';
import { supabase } from '@/lib/supabase';
import { DEFAULT_LEADERSHIP, DEFAULT_SESSIONS, REPORT_TYPES, type LeadershipEntry } from '@/lib/fcn-data';

type ArchiveReport = {
  id: string;
  title: string;
  academic_session: string;
  semester: string;
  office_or_unit: string;
  report_type: string;
  summary: string | null;
  file_url: string | null;
  file_name: string | null;
  cloudinary_delivery_type: string | null;
  approval_status: string;
  submitted_by_name: string;
  submitted_at: string;
};

type AlbumSummary = {
  id: string;
  title: string;
  event_date: string | null;
  academic_session?: string | null;
  category?: string | null;
};

export default function DigitalArchivesPage() {
  const [sessions, setSessions] = useState<string[]>(DEFAULT_SESSIONS);
  const [selectedSession, setSelectedSession] = useState<string>(DEFAULT_SESSIONS[0]);
  const [selectedSemester, setSelectedSemester] = useState<'All' | 'First Semester' | 'Second Semester' | 'Full Session'>('All');
  const [search, setSearch] = useState('');
  const [isExco, setIsExco] = useState(false);
  const [reports, setReports] = useState<ArchiveReport[]>([]);
  const [leadership, setLeadership] = useState<LeadershipEntry[]>(DEFAULT_LEADERSHIP);
  const [albums, setAlbums] = useState<AlbumSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const paramSession = new URLSearchParams(window.location.search).get('session');
      if (paramSession) setSelectedSession(paramSession);
    }

    if (!supabase) {
      setLoading(false);
      return;
    }

    let alive = true;
    void (async () => {
      const {
        data: { user },
      } = await supabase!.auth.getUser();

      let excoAuthorized = false;
      if (user) {
        const profRes = await supabase!.from('profiles').select('role,exco_approved').eq('id', user.id).single();
        if (!profRes.error && profRes.data) {
          const r = profRes.data as { role: string; exco_approved?: boolean };
          excoAuthorized = ['admin', 'super_admin'].includes(r.role) || (r.role === 'executive' && r.exco_approved !== false);
        }
      }

      const [sessRes, leadRes, albumRes] = await Promise.all([
        supabase!.from('academic_sessions').select('session_label').order('session_label', { ascending: false }),
        supabase!.from('leadership_history').select('*').order('academic_session', { ascending: false }).order('sort_order'),
        supabase!.from('gallery_albums').select('id,title,event_date,academic_session,category').eq('status', 'published').order('event_date', { ascending: false }),
      ]);

      let repData: ArchiveReport[] = [];
      if (excoAuthorized) {
        const repRes = await supabase!.from('exco_reports').select('*').order('submitted_at', { ascending: false }).limit(200);
        if (!repRes.error && repRes.data) repData = repRes.data as ArchiveReport[];
      }

      if (!alive) return;
      setIsExco(excoAuthorized);
      if (!sessRes.error && sessRes.data && sessRes.data.length > 0) {
        const labels = (sessRes.data as { session_label: string }[]).map((s) => s.session_label);
        setSessions(labels);
      }
      if (!leadRes.error && leadRes.data && leadRes.data.length > 0) {
        setLeadership(leadRes.data as LeadershipEntry[]);
      }
      if (!albumRes.error && albumRes.data) {
        setAlbums(albumRes.data as AlbumSummary[]);
      }
      setReports(repData);
      setLoading(false);
    })();

    return () => {
      alive = false;
    };
  }, []);

  const sessionReports = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reports.filter((r) => {
      if (r.academic_session !== selectedSession) return false;
      if (selectedSemester !== 'All' && r.semester !== selectedSemester) return false;
      if (!q) return true;
      return [r.title, r.office_or_unit, r.summary ?? '', r.submitted_by_name].join(' ').toLowerCase().includes(q);
    });
  }, [reports, selectedSession, selectedSemester, search]);

  const sessionLeaders = useMemo(
    () => leadership.filter((l) => l.academic_session === selectedSession),
    [leadership, selectedSession]
  );

  const sessionAlbums = useMemo(
    () => albums.filter((a) => !a.academic_session || a.academic_session === selectedSession),
    [albums, selectedSession]
  );

  async function downloadReport(report: ArchiveReport) {
    if (!supabase) return;
    if (report.cloudinary_delivery_type === 'authenticated' || report.cloudinary_delivery_type === 'private') {
      const { data } = await supabase.functions.invoke('fcn-private-file-link', {
        body: { table: 'exco_reports', id: report.id },
      });
      if (data?.url) {
        window.location.assign(data.url);
        return;
      }
    }
    if (report.file_url) window.location.assign(report.file_url);
  }

  return (
    <main className="fcn-member-layout">
      <ScreenHeader title="Digital Archives" back="/" />

      <section className="fcn-glass-card" style={{ marginBottom: 18 }}>
        <span className="eyebrow">Permanent Institutional Memory</span>
        <h1 style={{ fontSize: 'clamp(26px,5vw,38px)', margin: '10px 0 8px' }}>FCN Digital Archives</h1>
        <p style={{ color: 'var(--fcn-muted)', fontSize: 14, lineHeight: 1.7 }}>
          Preserving FCN UNIMAID leadership history, session &amp; semester reports, unit activities, minutes, and visual memories across
          changing administrations.
        </p>

        <div className="fcn-home-search" style={{ marginTop: 14, marginBottom: 12 }}>
          <Search size={17} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search archives by title, office, or keyword…"
          />
        </div>

        <strong style={{ fontSize: 13, color: 'var(--fcn-muted)', fontWeight: 600 }}>Select academic session folder</strong>
        <div className="fcn-session-folders" style={{ marginTop: 8 }}>
          {sessions.map((s) => (
            <button
              key={s}
              type="button"
              className={'fcn-folder-btn' + (selectedSession === s ? ' active' : '')}
              onClick={() => setSelectedSession(s)}
            >
              <Folder size={16} />
              <span>{s}</span>
            </button>
          ))}
        </div>
      </section>

      <div className="cbt-filter-row" style={{ marginBottom: 18 }}>
        {(['All', 'First Semester', 'Second Semester', 'Full Session'] as const).map((sem) => (
          <button
            key={sem}
            type="button"
            className={'cbt-filter-pill' + (selectedSemester === sem ? ' active' : '')}
            onClick={() => setSelectedSemester(sem)}
          >
            {sem === 'All' ? 'All Folders' : sem}
          </button>
        ))}
      </div>

      <section className="fcn-glass-card" style={{ marginBottom: 16 }}>
        <span className="eyebrow">Session leadership ({selectedSession})</span>
        <h2 style={{ margin: '8px 0 12px' }}>Chapter Executives</h2>
        {loading ? (
          <SkeletonCardGrid count={4} columns={2} withBadge={false} lines={2} />
        ) : sessionLeaders.length > 0 ? (
          <div className="fcn-about-grid">
            {sessionLeaders.map((l) => (
              <article key={l.id} style={{ padding: 12, borderRadius: 14, border: '1px solid var(--fcn-border)', background: 'var(--fcn-card)' }}>
                <small style={{ color: 'var(--fcn-primary-dark)', fontWeight: 800 }}>{l.office_title}</small>
                <b style={{ display: 'block', margin: '4px 0' }}>{l.full_name}</b>
                <small style={{ color: 'var(--fcn-muted)' }}>{l.level_or_status}</small>
              </article>
            ))}
          </div>
        ) : (
          <p style={{ fontSize: 13, color: 'var(--fcn-muted)' }}>No leadership roster recorded for {selectedSession} yet.</p>
        )}
      </section>

      <section className="fcn-glass-card" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <span className="eyebrow">Executive &amp; Unit Archive Records</span>
            <h2 style={{ margin: '6px 0' }}>
              {selectedSession} · {selectedSemester === 'All' ? 'Semester Folders' : selectedSemester}
            </h2>
          </div>
          {isExco && (
            <Link href="/exco/reports" className="text-link">
              Submit or manage reports →
            </Link>
          )}
        </div>

        {loading ? (
          <div style={{ marginTop: 12 }}>
            <SkeletonSectionRows count={3} />
          </div>
        ) : !isExco ? (
          <div className="fcn-security-note" style={{ marginTop: 10 }}>
            <Lock size={16} />
            <span>
              Internal executive reports, financial statements, and meeting minutes are restricted to the{' '}
              <Link href="/exco/login" style={{ fontWeight: 800, color: 'var(--fcn-primary-dark)' }}>
                EXCO Administration Portal
              </Link>
              . Members can also view published <Link href="/files">Fellowship Documents</Link>.
            </span>
          </div>
        ) : sessionReports.length > 0 ? (
          <div style={{ display: 'grid', gap: 10, marginTop: 12 }}>
            {sessionReports.map((r) => (
              <article
                key={r.id}
                style={{
                  padding: 14,
                  borderRadius: 16,
                  border: '1px solid var(--fcn-border)',
                  background: 'var(--fcn-card)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 12,
                  flexWrap: 'wrap',
                  alignItems: 'center',
                }}
              >
                <div>
                  <span className="fcn-status-badge">
                    <Archive size={12} /> {r.semester} · {REPORT_TYPES.find((t) => t.value === r.report_type)?.label ?? r.report_type}
                  </span>
                  <h3 style={{ margin: '6px 0 4px', fontSize: 15 }}>{r.title}</h3>
                  <p style={{ margin: 0, fontSize: 12, color: 'var(--fcn-muted)' }}>
                    {r.office_or_unit} · By {r.submitted_by_name} · {new Date(r.submitted_at).toLocaleDateString()}
                  </p>
                </div>
                {(r.file_url || r.file_name) && (
                  <button type="button" className="text-link" onClick={() => void downloadReport(r)}>
                    <Download size={14} style={{ marginRight: 5 }} /> Open
                  </button>
                )}
              </article>
            ))}
          </div>
        ) : (
          <p style={{ fontSize: 13, color: 'var(--fcn-muted)', marginTop: 10 }}>
            No reports filed under {selectedSession} ({selectedSemester}) yet.
          </p>
        )}
      </section>

      <section className="fcn-glass-card">
        <span className="eyebrow">Visual &amp; Event Archive</span>
        <h2 style={{ margin: '8px 0 12px' }}>Gallery albums ({selectedSession})</h2>
        {loading ? (
          <SkeletonSectionRows count={2} />
        ) : sessionAlbums.length > 0 ? (
          <div style={{ display: 'grid', gap: 10 }}>
            {sessionAlbums.map((a) => (
              <Link
                key={a.id}
                href="/gallery"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: 12,
                  borderRadius: 14,
                  border: '1px solid var(--fcn-border)',
                  background: 'var(--fcn-card)',
                }}
              >
                <div>
                  <b>{a.title}</b>
                  <small style={{ display: 'block', color: 'var(--fcn-muted)' }}>
                    <CalendarDays size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                    {a.event_date ? new Date(a.event_date).toLocaleDateString() : 'Session memory'}
                    {a.category ? ` · ${a.category}` : ''}
                  </small>
                </div>
                <span style={{ fontSize: 12, fontWeight: 800, color: 'var(--fcn-primary-dark)' }}>Open gallery ↗</span>
              </Link>
            ))}
          </div>
        ) : (
          <p style={{ fontSize: 13, color: 'var(--fcn-muted)' }}>Published session gallery albums appear here.</p>
        )}
      </section>

      <FloatingTabBar active="home" />
    </main>
  );
}
