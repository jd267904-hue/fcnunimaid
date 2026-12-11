'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Archive,
  BookOpen,
  CalendarDays,
  Check,
  CheckSquare,
  Copy,
  DatabaseBackup,
  FileSpreadsheet,
  FileText,
  FolderArchive,
  Layers,
  Lock,
  Megaphone,
  RefreshCw,
  Repeat,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { FloatingTabBar } from '@/components/fcn-ui';
import { SkeletonBox, SkeletonDashboard } from '@/components/fcn-skeleton';
import { notifyFCN } from '@/components/fcn-toast';
import { supabase } from '@/lib/supabase';
import { getExcoContext, hasExcoPermission, type ExcoProfile } from '@/lib/exco-auth';
import { EXCO_PERMISSION_LABELS } from '@/lib/fcn-data';
import { FCN_SUPABASE_SYNC_SQL } from '@/lib/fcn-sql-sync';
import ThemeToggle from '@/components/theme-toggle';

type Stats = {
  totalReports: number;
  pendingReports: number;
  sessionsCount: number;
  unitsCount: number;
  pendingUnitRequests: number;
};

export default function ExcoPortalPage() {
  const [profile, setProfile] = useState<ExcoProfile | null>(null);
  const [isCentralAdmin, setIsCentralAdmin] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const [schemaReady, setSchemaReady] = useState(true);
  const [showSyncSql, setShowSyncSql] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);
  const [checkingSync, setCheckingSync] = useState(false);
  const [loading, setLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(Boolean(supabase));
  const [notice, setNotice] = useState('');
  const [stats, setStats] = useState<Stats>({ totalReports: 0, pendingReports: 0, sessionsCount: 3, unitsCount: 4, pendingUnitRequests: 0 });

  async function refreshSyncStatus() {
    if (!supabase) return;
    setCheckingSync(true);
    try {
      const ctx = await getExcoContext();
      if (ctx.state === 'authorized') {
        setSchemaReady(ctx.schemaReady);
        if (ctx.schemaReady) {
          const [repAll, repPending, sessRes, unitRes, unitReqRes] = await Promise.all([
            supabase.from('exco_reports').select('id', { count: 'exact', head: true }),
            supabase.from('exco_reports').select('id', { count: 'exact', head: true }).eq('approval_status', 'submitted'),
            supabase.from('academic_sessions').select('id', { count: 'exact', head: true }),
            supabase.from('fcn_units').select('id', { count: 'exact', head: true }),
            supabase.from('unit_members').select('id', { count: 'exact', head: true }).eq('membership_status', 'pending'),
          ]);
          setStats({
            totalReports: repAll.count ?? 0,
            pendingReports: repPending.count ?? 0,
            sessionsCount: sessRes.count ?? 3,
            unitsCount: unitRes.count ?? 4,
            pendingUnitRequests: unitReqRes.error ? 0 : (unitReqRes.count ?? 0),
          });
          notifyFCN('All EXCO portal tables and permissions are synced.', 'success', 'Database synced');
        } else {
          notifyFCN('Database tables are still pending. Run the copied SQL in Supabase SQL Editor first.', 'info', 'Sync pending');
        }
      }
    } finally {
      setCheckingSync(false);
    }
  }

  async function copySyncSql() {
    try {
      await navigator.clipboard.writeText(FCN_SUPABASE_SYNC_SQL);
      setCopiedSql(true);
      notifyFCN('SQL script copied. Paste and run it once in your Supabase SQL Editor.', 'success', 'SQL copied');
      setTimeout(() => setCopiedSql(false), 3000);
    } catch {
      setShowSyncSql(true);
      notifyFCN('Expand the SQL box below to copy the script manually.', 'info', 'Copy SQL');
    }
  }

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const ctx = await getExcoContext();
        if (!active) return;

        if (ctx.state === 'unauthenticated') {
          window.location.href = '/exco/login';
          return;
        }
        if (ctx.state === 'unconfigured') {
          setNotice(ctx.error);
          setStatsLoading(false);
          return;
        }
        if (ctx.state === 'unauthorized') {
          setProfile(ctx.profile);
          setNotice(ctx.reason);
          setStatsLoading(false);
          return;
        }

        setProfile(ctx.profile);
        setIsCentralAdmin(ctx.isCentralAdmin);
        setSchemaReady(ctx.schemaReady);
        setAuthorized(true);
        setLoading(false);

        if (supabase) {
          const [repAll, repPending, sessRes, unitRes, unitReqRes] = await Promise.all([
            supabase.from('exco_reports').select('id', { count: 'exact', head: true }),
            supabase.from('exco_reports').select('id', { count: 'exact', head: true }).eq('approval_status', 'submitted'),
            supabase.from('academic_sessions').select('id', { count: 'exact', head: true }),
            supabase.from('fcn_units').select('id', { count: 'exact', head: true }),
            supabase.from('unit_members').select('id', { count: 'exact', head: true }).eq('membership_status', 'pending'),
          ]);
          if (!active) return;
          setStats({
            totalReports: repAll.count ?? 0,
            pendingReports: repPending.count ?? 0,
            sessionsCount: sessRes.count ?? 3,
            unitsCount: unitRes.count ?? 4,
            pendingUnitRequests: unitReqRes.error ? 0 : (unitReqRes.count ?? 0),
          });
        }
      } finally {
        if (active) {
          setLoading(false);
          setStatsLoading(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <main className="member-page">
        <header className="topbar">
          <Link href="/" className="brand">
            <span className="brand-mark">FCN</span>
            <span>
              <b>FCN Unimaid</b>
              <small>EXCO Administration Portal</small>
            </span>
          </Link>
          <Link href="/" className="text-link">
            ← Public home
          </Link>
        </header>
        <div style={{ marginTop: 18 }}>
          <SkeletonDashboard />
        </div>
        <FloatingTabBar active="profile" />
      </main>
    );
  }

  if (!profile || !authorized) {
    return (
      <main className="member-page">
        <header className="topbar">
          <Link href="/" className="brand">
            <span className="brand-mark">FCN</span>
            <span>
              <b>FCN Unimaid</b>
              <small>EXCO Administration Portal</small>
            </span>
          </Link>
          <Link href="/" className="text-link">
            ← Public home
          </Link>
        </header>
        <section className="empty-state" style={{ marginTop: 28 }}>
          <span className="eyebrow">Restricted administrative area</span>
          <h2>EXCO ADMINISTRATION PORTAL</h2>
          <p>{notice}</p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 14 }}>
            <Link href="/exco/login" className="primary-btn">
              <Lock size={16} /> Sign in as EXCO →
            </Link>
            <Link href="/dashboard" className="text-link">
              Member dashboard
            </Link>
          </div>
        </section>
      </main>
    );
  }

  const canFinance = hasExcoPermission(profile, 'manage_financial_documents') || isCentralAdmin;
  const canBackups = hasExcoPermission(profile, 'manage_backups') || isCentralAdmin;

  const sections = [
    {
      title: 'Executive reports',
      purpose: 'Upload and manage chapter executive office reports',
      href: '/exco/reports?type=executive_report',
      icon: FileText,
      allowed: true,
    },
    {
      title: 'Semester reports',
      purpose: 'Arrange and inspect reports by First or Second Semester',
      href: '/exco/reports?view=semester',
      icon: CalendarDays,
      allowed: true,
    },
    {
      title: 'Session archives',
      purpose: 'Browse permanent records organized by academic session',
      href: '/archives',
      icon: FolderArchive,
      allowed: true,
    },
    {
      title: 'Unit reports',
      purpose: 'Receive and preserve Evangelism, Prayer, Holistic Voices & Academics reports',
      href: '/exco/reports?type=unit_report',
      icon: Layers,
      allowed: true,
    },
    {
      title: 'Financial reports',
      purpose: 'Store and review financial statements & stewardship records',
      href: '/exco/reports?type=financial_report',
      icon: FileSpreadsheet,
      allowed: canFinance,
    },
    {
      title: 'Meeting minutes',
      purpose: 'Preserve executive and general fellowship meeting minutes',
      href: '/exco/reports?type=meeting_minutes',
      icon: CheckSquare,
      allowed: true,
    },
    {
      title: 'Official documents',
      purpose: 'Letters, constitutional filings, and official correspondence',
      href: '/exco/reports?type=official_document',
      icon: Archive,
      allowed: true,
    },
    {
      title: 'Handover records',
      purpose: 'Preserve handover records and manage leadership transitions',
      href: '/exco/handover',
      icon: Repeat,
      allowed: true,
    },
    {
      title: 'Executive directory & accounts',
      purpose: 'Manage approved executives, offices, permissions, and password resets',
      href: '/exco/accounts',
      icon: UserCheck,
      allowed: true,
    },
  ];

  const operationalModules = [
    {
      title: 'Announcements & Events',
      purpose: 'Publish, edit, and remove fellowship announcements & programmes',
      href: '/admin/content',
      icon: Megaphone,
    },
    {
      title: 'Units & Departments',
      purpose: 'Create or modify fellowship units and publish unit activities',
      href: '/admin/units',
      icon: Layers,
    },
    {
      title: 'Members & Levels',
      purpose: 'Review member profiles, statuses, and promote nursing levels',
      href: '/admin/members',
      icon: Users,
    },
    {
      title: 'Resources, CBT & Gallery',
      purpose: 'Manage study publications, CBT quizzes, and session gallery albums',
      href: '/admin',
      icon: BookOpen,
    },
    ...(canBackups
      ? [
          {
            title: 'Backups & Audit Log',
            purpose: 'Export institutional JSON/CSV backups and inspect EXCO activity logs',
            href: '/exco/backups',
            icon: DatabaseBackup,
          },
        ]
      : []),
  ];

  return (
    <main className="member-page">
      <header className="topbar">
        <Link href="/dashboard" className="brand">
          <span className="brand-mark">FCN</span>
          <span>
            <b>FCN Unimaid</b>
            <small>EXCO ADMINISTRATION PORTAL</small>
          </span>
        </Link>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <ThemeToggle />
          <Link href="/archives" className="text-link">
            Digital Archives
          </Link>
          <Link href="/dashboard" className="text-link">
            ← Member Portal
          </Link>
        </div>
      </header>

      <section className="member-heading">
        <span className="eyebrow">
          <ShieldCheck size={13} style={{ marginRight: 5 }} /> EXCO ADMINISTRATION PORTAL
        </span>
        <h1>
          Stewardship &amp; <em>governance.</em>
        </h1>
        <p>
          Welcome, <strong>{profile.display_name}</strong> ({profile.exco_office ?? (isCentralAdmin ? 'Central Administrator' : 'Approved EXCO')}).
          All reports, minutes, finances, and session records are permanently preserved for present and future FCN administrations.
        </p>

        <div className="fcn-perm-strip">
          <span className="fcn-status-badge">{isCentralAdmin ? 'Full central admin' : 'Office-scoped EXCO'}</span>
          {isCentralAdmin
            ? <span className="fcn-chip">All administrative permissions active</span>
            : profile.exco_permissions.map((perm) => (
                <span key={perm} className="fcn-chip">
                  {EXCO_PERMISSION_LABELS.find((p) => p.key === perm)?.label ?? perm}
                </span>
              ))}
        </div>
      </section>

      {!schemaReady && (
        <section className="fcn-sql-sync-card" aria-label="Database synchronization">
          <div className="fcn-sql-sync-head">
            <div>
              <strong style={{ fontSize: 14, color: 'var(--fcn-ink)', display: 'block' }}>
                Complete EXCO Database Sync
              </strong>
              <span style={{ fontSize: 12, color: 'var(--fcn-muted)' }}>
                Run the one-time SQL sync in your Supabase SQL Editor to activate report tables, audit logs, and office permissions online.
              </span>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="text-link" onClick={() => void copySyncSql()}>
                {copiedSql ? <Check size={14} style={{ marginRight: 5 }} /> : <Copy size={14} style={{ marginRight: 5 }} />}
                {copiedSql ? 'Copied SQL' : 'Copy Sync SQL'}
              </button>
              <button type="button" className="text-link" onClick={() => setShowSyncSql((v) => !v)}>
                {showSyncSql ? 'Hide SQL' : 'View SQL'}
              </button>
              <button type="button" className="primary-btn" disabled={checkingSync} onClick={() => void refreshSyncStatus()} style={{ minHeight: 40, padding: '8px 16px' }}>
                <RefreshCw size={14} /> {checkingSync ? 'Checking…' : 'Verify Sync'}
              </button>
            </div>
          </div>
          {showSyncSql && <pre className="fcn-sql-pre">{FCN_SUPABASE_SYNC_SQL}</pre>}
        </section>
      )}

      <section
        aria-label="EXCO overview metrics"
        style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(145px,1fr))', gap: 12, marginBottom: 24 }}
      >
        <article className="fcn-glass-card">
          <small style={{ color: 'var(--fcn-muted)', fontWeight: 700 }}>Archived reports</small>
          {statsLoading ? (
            <SkeletonBox width={54} height={32} radius={8} style={{ margin: '6px 0' }} />
          ) : (
            <h2 style={{ fontSize: 30, margin: '6px 0', color: 'var(--fcn-primary-dark)' }}>{stats.totalReports}</h2>
          )}
          <p style={{ fontSize: 12, color: 'var(--fcn-muted)', margin: 0 }}>Across all offices &amp; sessions</p>
        </article>
        <article className="fcn-glass-card">
          <small style={{ color: 'var(--fcn-muted)', fontWeight: 700 }}>Awaiting review</small>
          {statsLoading ? (
            <SkeletonBox width={54} height={32} radius={8} style={{ margin: '6px 0' }} />
          ) : (
            <h2 style={{ fontSize: 30, margin: '6px 0', color: 'var(--fcn-primary-dark)' }}>{stats.pendingReports}</h2>
          )}
          <p style={{ fontSize: 12, color: 'var(--fcn-muted)', margin: 0 }}>Submitted reports pending approval</p>
        </article>
        <article className="fcn-glass-card">
          <small style={{ color: 'var(--fcn-muted)', fontWeight: 700 }}>Academic sessions</small>
          {statsLoading ? (
            <SkeletonBox width={54} height={32} radius={8} style={{ margin: '6px 0' }} />
          ) : (
            <h2 style={{ fontSize: 30, margin: '6px 0', color: 'var(--fcn-primary-dark)' }}>{stats.sessionsCount}</h2>
          )}
          <p style={{ fontSize: 12, color: 'var(--fcn-muted)', margin: 0 }}>Permanent session folders</p>
        </article>
        <article className="fcn-glass-card">
          <small style={{ color: 'var(--fcn-muted)', fontWeight: 700 }}>Active units</small>
          {statsLoading ? (
            <SkeletonBox width={54} height={32} radius={8} style={{ margin: '6px 0' }} />
          ) : (
            <h2 style={{ fontSize: 30, margin: '6px 0', color: 'var(--fcn-primary-dark)' }}>{stats.unitsCount}</h2>
          )}
          <p style={{ fontSize: 12, color: 'var(--fcn-muted)', margin: 0 }}>Evangelism, Prayer, Holistic Voices &amp; Academics</p>
        </article>
        <Link href="/admin/units" className="fcn-glass-card" style={{ display: 'block' }}>
          <small style={{ color: 'var(--fcn-muted)', fontWeight: 700 }}>Unit join requests</small>
          {statsLoading ? (
            <SkeletonBox width={54} height={32} radius={8} style={{ margin: '6px 0' }} />
          ) : (
            <h2 style={{ fontSize: 30, margin: '6px 0', color: 'var(--fcn-primary-dark)' }}>{stats.pendingUnitRequests}</h2>
          )}
          <p style={{ fontSize: 12, color: 'var(--fcn-muted)', margin: 0 }}>Pending unit member approvals ↗</p>
        </Link>
      </section>

      <h2 style={{ fontSize: 20, margin: '8px 0 14px' }}>EXCO Records &amp; Reporting Modules</h2>
      <div className="admin-module-grid">
        {sections.map(({ title, purpose, href, icon: Icon, allowed }) =>
          allowed ? (
            <Link key={title} href={href}>
              <article>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8, color: 'var(--fcn-primary-dark)' }}>
                  <Icon size={20} />
                  <h2 style={{ margin: 0 }}>{title}</h2>
                </div>
                <p>{purpose}</p>
                <span>Open section ↗</span>
              </article>
            </Link>
          ) : (
            <article key={title} className="fcn-glass-card" style={{ opacity: 0.6 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                <Lock size={18} />
                <h2 style={{ margin: 0, fontSize: 17 }}>{title}</h2>
              </div>
              <p style={{ fontSize: 12, color: 'var(--fcn-muted)' }}>{purpose}</p>
              <span style={{ fontSize: 12, fontWeight: 700 }}>Restricted · Requires office permission</span>
            </article>
          )
        )}
      </div>

      <h2 style={{ fontSize: 20, margin: '28px 0 14px' }}>Fellowship Operations &amp; Central Administration</h2>
      <div className="admin-module-grid">
        {operationalModules.map(({ title, purpose, href, icon: Icon }) => (
          <Link key={title} href={href}>
            <article>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8, color: 'var(--fcn-primary-dark)' }}>
                <Icon size={20} />
                <h2 style={{ margin: 0 }}>{title}</h2>
              </div>
              <p>{purpose}</p>
              <span>Manage ↗</span>
            </article>
          </Link>
        ))}
      </div>

      <FloatingTabBar active="profile" />
    </main>
  );
}
