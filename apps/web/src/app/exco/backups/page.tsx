'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { DatabaseBackup, Download, History } from 'lucide-react';
import { FloatingTabBar, SectionHeader } from '@/components/fcn-ui';
import { SkeletonSectionRows } from '@/components/fcn-skeleton';
import { notifyFCN } from '@/components/fcn-toast';
import { supabase } from '@/lib/supabase';
import { getExcoContext, hasExcoPermission, logExcoAudit, type ExcoProfile } from '@/lib/exco-auth';

type AuditRow = {
  id: string;
  actor_name: string;
  action: string;
  target_type: string | null;
  target_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
};

export default function ExcoBackupsPage() {
  const [profile, setProfile] = useState<ExcoProfile | null>(null);
  const [allowed, setAllowed] = useState(false);
  const [logs, setLogs] = useState<AuditRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        const ctx = await getExcoContext();
        if (ctx.state === 'unauthenticated') {
          window.location.href = '/exco/login';
          return;
        }
        if (ctx.state !== 'authorized') {
          setNotice(ctx.state === 'unauthorized' ? ctx.reason : ctx.error);
          return;
        }
        if (!ctx.isCentralAdmin && !hasExcoPermission(ctx.profile, 'manage_backups')) {
          setNotice('Backup permission (`manage_backups`) or central administrator access is required.');
          return;
        }
        setProfile(ctx.profile);
        setAllowed(true);

        if (supabase) {
          const { data, error } = await supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(100);
          if (error) setNotice('Audit log table awaits migration: ' + error.message);
          else {
            setLogs((data ?? []) as AuditRow[]);
            setNotice('');
          }
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function downloadJsonSnapshot() {
    if (!supabase || !profile) return;
    setBusy(true);
    try {
      const [sessions, reports, units, leadership, announcements, events, albums, members] = await Promise.all([
        supabase.from('academic_sessions').select('*'),
        supabase.from('exco_reports').select('*'),
        supabase.from('fcn_units').select('*'),
        supabase.from('leadership_history').select('*'),
        supabase.from('announcements').select('id,title,status,published_at,created_at'),
        supabase.from('fellowship_events').select('id,title,starts_at,location,event_type,status'),
        supabase.from('gallery_albums').select('*'),
        supabase.from('profiles').select('id,display_name,registration_number,current_level,role'),
      ]);

      const snapshot = {
        exported_at: new Date().toISOString(),
        exported_by: profile.display_name,
        chapter: 'Fellowship of Christian Nurses (FCN) — University of Maiduguri Chapter',
        academic_sessions: sessions.data ?? [],
        exco_reports: reports.data ?? [],
        fcn_units: units.data ?? [],
        leadership_history: leadership.data ?? [],
        announcements: announcements.data ?? [],
        fellowship_events: events.data ?? [],
        gallery_albums: albums.data ?? [],
        members_summary: members.data ?? [],
      };

      const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fcn-unimaid-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);

      await logExcoAudit(profile, 'exported_institutional_backup', 'system', 'json_snapshot');
      notifyFCN('Full institutional backup snapshot downloaded.', 'success', 'Backup complete');
    } catch {
      notifyFCN('Could not compile backup snapshot.', 'error', 'Backup failed');
    }
    setBusy(false);
  }

  async function downloadReportsCsv() {
    if (!supabase || !profile) return;
    setBusy(true);
    const { data, error } = await supabase.from('exco_reports').select('*').order('submitted_at', { ascending: false });
    if (error) {
      notifyFCN(error.message, 'error', 'CSV export failed');
      setBusy(false);
      return;
    }
    const rows = (data ?? []) as Record<string, unknown>[];
    const header = ['Session', 'Semester', 'Office/Unit', 'Type', 'Title', 'Status', 'Submitted By', 'Submitted At', 'File Name'];
    const csv = [
      header,
      ...rows.map((r) => [
        r.academic_session,
        r.semester,
        r.office_or_unit,
        r.report_type,
        r.title,
        r.approval_status,
        r.submitted_by_name,
        r.submitted_at,
        r.file_name ?? '',
      ]),
    ]
      .map((line) => line.map((cell) => '"' + String(cell ?? '').replaceAll('"', '""') + '"').join(','))
      .join('\r\n');

    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `fcn-exco-reports-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    await logExcoAudit(profile, 'exported_reports_csv', 'exco_report', 'csv');
    notifyFCN('EXCO reports index exported as CSV.', 'success', 'CSV ready');
    setBusy(false);
  }

  return (
    <main className="member-page">
      <header className="topbar">
        <Link href="/exco" className="brand">
          <span className="brand-mark">FCN</span>
          <span>
            <b>FCN Unimaid</b>
            <small>EXCO · Backups &amp; Activity Audit Log</small>
          </span>
        </Link>
        <Link href="/exco" className="text-link">
          ← EXCO Portal
        </Link>
      </header>

      <section className="member-heading">
        <span className="eyebrow">DATA BACKUP &amp; ACCOUNTABILITY</span>
        <h1>
          Backups &amp; <em>audit logs.</em>
        </h1>
        <p>Export permanent institutional records for offline preservation and review all executive administrative actions.</p>
      </section>

      {loading ? (
        <SkeletonSectionRows count={4} />
      ) : allowed && (
        <>
          <div className="fcn-about-grid" style={{ marginBottom: 24 }}>
            <article className="fcn-glass-card">
              <DatabaseBackup size={22} style={{ color: 'var(--fcn-primary-dark)' }} />
              <h2 style={{ margin: '10px 0 6px' }}>Full Institutional Snapshot (JSON)</h2>
              <p style={{ fontSize: 13, color: 'var(--fcn-muted)' }}>
                Downloads academic sessions, executive reports metadata, units, leadership history, events, announcements, and member summary.
              </p>
              <button type="button" className="primary-btn" disabled={busy} onClick={() => void downloadJsonSnapshot()}>
                <Download size={16} /> Export JSON backup
              </button>
            </article>
            <article className="fcn-glass-card">
              <Download size={22} style={{ color: 'var(--fcn-primary-dark)' }} />
              <h2 style={{ margin: '10px 0 6px' }}>EXCO Reports Register (CSV)</h2>
              <p style={{ fontSize: 13, color: 'var(--fcn-muted)' }}>
                Exports a spreadsheet-ready register of all submitted executive, unit, financial, minutes, and handover records.
              </p>
              <button type="button" className="primary-btn" disabled={busy} onClick={() => void downloadReportsCsv()}>
                <Download size={16} /> Export CSV register
              </button>
            </article>
          </div>

          <SectionHeader title={`Activity Audit Log (${logs.length})`} />
          <div className="admin-content-list">
            {logs.map((log) => (
              <article key={log.id}>
                <div>
                  <span className="fcn-status-badge">
                    <History size={12} /> {log.action.replaceAll('_', ' ').toUpperCase()}
                  </span>
                  <h3>{log.actor_name}</h3>
                  <p>
                    {log.target_type ? `${log.target_type} · ` : ''}
                    {new Date(log.created_at).toLocaleString()}
                  </p>
                </div>
              </article>
            ))}
            {logs.length === 0 && (
              <div className="empty-state">
                <h2>No audit entries recorded yet</h2>
                <p>Executive report submissions, approvals, unit updates, and account changes will appear here.</p>
              </div>
            )}
          </div>
        </>
      )}

      {!loading && notice && <p className="dash-status">{notice}</p>}
      <FloatingTabBar active="profile" />
    </main>
  );
}
