'use client';
import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { Repeat, ShieldCheck, CalendarPlus, UserPlus } from 'lucide-react';
import { FloatingTabBar, SectionHeader } from '@/components/fcn-ui';
import { SkeletonSectionRows } from '@/components/fcn-skeleton';
import { notifyFCN } from '@/components/fcn-toast';
import { supabase } from '@/lib/supabase';
import { getExcoContext, hasExcoPermission, logExcoAudit, type ExcoProfile } from '@/lib/exco-auth';
import { DEFAULT_LEADERSHIP, DEFAULT_SESSIONS, EXCO_OFFICES, type LeadershipEntry } from '@/lib/fcn-data';

type AcademicSessionRow = {
  id: string;
  session_label: string;
  theme: string | null;
  president_name: string | null;
  is_current: boolean;
};

type AdminCandidate = {
  id: string;
  display_name: string;
  role: string;
  exco_office?: string | null;
};

export default function ExcoHandoverPage() {
  const [profile, setProfile] = useState<ExcoProfile | null>(null);
  const [isCentralAdmin, setIsCentralAdmin] = useState(false);
  const [allowed, setAllowed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [sessions, setSessions] = useState<AcademicSessionRow[]>([]);
  const [leaders, setLeaders] = useState<LeadershipEntry[]>([]);
  const [candidates, setCandidates] = useState<AdminCandidate[]>([]);
  const [busy, setBusy] = useState(false);

  // New session form
  const [sessionLabel, setSessionLabel] = useState('2027/2028');
  const [sessionTheme, setSessionTheme] = useState('');
  const [presidentName, setPresidentName] = useState('');
  const [markCurrent, setMarkCurrent] = useState(true);

  // Leadership history entry
  const [leadSession, setLeadSession] = useState(DEFAULT_SESSIONS[0]);
  const [leadOffice, setLeadOffice] = useState<string>(EXCO_OFFICES[0]);
  const [leadName, setLeadName] = useState('');
  const [leadLevel, setLeadLevel] = useState('500 Level');
  const [leadBio, setLeadBio] = useState('');
  const [leadCurrent, setLeadCurrent] = useState(true);

  // Central admin handover transfer
  const [incomingAdminId, setIncomingAdminId] = useState('');
  const [confirmTransfer, setConfirmTransfer] = useState(false);
  const [confirmDeleteLeaderId, setConfirmDeleteLeaderId] = useState<string | null>(null);

  async function loadAll() {
    if (!supabase) return;
    const [sessRes, leadRes, candRes] = await Promise.all([
      supabase.from('academic_sessions').select('*').order('session_label', { ascending: false }),
      supabase.from('leadership_history').select('*').order('academic_session', { ascending: false }).order('sort_order'),
      supabase.from('profiles').select('id,display_name,role,exco_office').in('role', ['executive', 'admin', 'super_admin']).order('display_name'),
    ]);
    if (sessRes.data) setSessions(sessRes.data as AcademicSessionRow[]);
    if (leadRes.data) setLeaders(leadRes.data as LeadershipEntry[]);
    else setLeaders(DEFAULT_LEADERSHIP);
    if (candRes.data) {
      const list = candRes.data as AdminCandidate[];
      setCandidates(list);
      if (list.length) setIncomingAdminId(list[0].id);
    }
    setNotice('');
  }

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
        setProfile(ctx.profile);
        setIsCentralAdmin(ctx.isCentralAdmin);
        setAllowed(true);
        await loadAll();
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const canManageArchives = profile && (isCentralAdmin || hasExcoPermission(profile, 'manage_archives'));

  async function createSession(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !profile || !canManageArchives || !sessionLabel.trim()) return;
    setBusy(true);
    if (markCurrent) {
      await supabase.from('academic_sessions').update({ is_current: false }).neq('session_label', '');
    }
    const { error } = await supabase.from('academic_sessions').upsert(
      {
        session_label: sessionLabel.trim(),
        theme: sessionTheme.trim() || null,
        president_name: presidentName.trim() || null,
        is_current: markCurrent,
      },
      { onConflict: 'session_label' }
    );
    if (error) notifyFCN(error.message, 'error', 'Session not saved');
    else {
      await logExcoAudit(profile, 'saved_academic_session', 'academic_session', sessionLabel.trim(), { markCurrent });
      notifyFCN(`Academic session ${sessionLabel} recorded.`, 'success', 'Session saved');
      setSessionTheme('');
      setPresidentName('');
      await loadAll();
    }
    setBusy(false);
  }

  async function addLeadershipEntry(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !profile || !canManageArchives || !leadName.trim()) return;
    setBusy(true);
    const { error } = await supabase.from('leadership_history').insert({
      academic_session: leadSession,
      office_title: leadOffice,
      full_name: leadName.trim(),
      level_or_status: leadLevel.trim() || null,
      bio: leadBio.trim() || null,
      is_current: leadCurrent,
      sort_order: leaders.length + 1,
    });
    if (error) notifyFCN(error.message, 'error', 'Leadership entry not saved');
    else {
      await logExcoAudit(profile, 'added_leadership_history', 'leadership_history', leadSession, { office: leadOffice, name: leadName.trim() });
      notifyFCN('Executive recorded in institutional leadership history.', 'success', 'Leadership updated');
      setLeadName('');
      setLeadBio('');
      await loadAll();
    }
    setBusy(false);
  }

  async function deleteLeaderEntry(id: string) {
    if (!supabase || !profile || !canManageArchives) return;
    setBusy(true);
    const { error } = await supabase.from('leadership_history').delete().eq('id', id);
    if (error) {
      notifyFCN(error.message, 'error', 'Entry not deleted');
    } else {
      await logExcoAudit(profile, 'deleted_leadership_history', 'leadership_history', id);
      setLeaders((prev) => prev.filter((item) => item.id !== id));
      setConfirmDeleteLeaderId(null);
      notifyFCN('Leadership entry removed.', 'success', 'Entry deleted');
    }
    setBusy(false);
  }

  async function transferCentralAdmin(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !profile || !isCentralAdmin || !incomingAdminId) return;
    if (!confirmTransfer) {
      setConfirmTransfer(true);
      return;
    }
    setBusy(true);
    const permsPayload = [
      'view_reports',
      'upload_reports',
      'edit_reports',
      'approve_submissions',
      'manage_members',
      'manage_announcements',
      'manage_financial_documents',
      'manage_executive_accounts',
      'manage_units',
      'manage_archives',
      'manage_backups',
    ];
    const { data, error } = await supabase.functions.invoke('fcn-exco-auth', {
      body: {
        action: 'update_exco_access',
        target_user_id: incomingAdminId,
        role: 'admin',
        exco_approved: true,
        exco_office: 'Central Administrator / Incoming Executive',
        exco_permissions: permsPayload,
      },
    });
    if (!error && data?.success) {
      await logExcoAudit(profile, 'transferred_central_admin_control', 'profile', incomingAdminId);
      notifyFCN('Incoming administrator granted full control without altering preserved session archives.', 'success', 'Handover recorded');
      setConfirmTransfer(false);
      await loadAll();
      setBusy(false);
      return;
    }

    // Fallback direct profile update when Edge Function isn't deployed
    const { error: dbErr } = await supabase
      .from('profiles')
      .update({
        role: 'admin',
        exco_approved: true,
        exco_office: 'Central Administrator / Incoming Executive',
        exco_permissions: permsPayload,
      })
      .eq('id', incomingAdminId);

    if (dbErr) {
      notifyFCN(dbErr.message, 'error', 'Transfer not completed');
    } else {
      await logExcoAudit(profile, 'transferred_central_admin_control', 'profile', incomingAdminId);
      notifyFCN('Incoming administrator granted full control without altering preserved session archives.', 'success', 'Handover recorded');
      setConfirmTransfer(false);
      await loadAll();
    }
    setBusy(false);
  }

  return (
    <main className="member-page">
      <header className="topbar">
        <Link href="/exco" className="brand">
          <span className="brand-mark">FCN</span>
          <span>
            <b>FCN Unimaid</b>
            <small>EXCO · Handover &amp; Leadership Transition</small>
          </span>
        </Link>
        <div style={{ display: 'flex', gap: 10 }}>
          <Link href="/exco/reports?type=handover_record" className="text-link">
            Upload Handover File ↗
          </Link>
          <Link href="/exco" className="text-link">
            ← EXCO Portal
          </Link>
        </div>
      </header>

      <section className="member-heading">
        <span className="eyebrow">PERMANENT INSTITUTIONAL CONTINUITY</span>
        <h1>
          Handover &amp; <em>transition.</em>
        </h1>
        <p>
          Establish new academic sessions, preserve outgoing and incoming leadership rosters, and smoothly transfer administrative control
          without losing a single fellowship record.
        </p>
      </section>

      {loading ? (
        <SkeletonSectionRows count={4} />
      ) : allowed && (
        <>
          {canManageArchives && (
            <>
              <form className="admin-content-form" onSubmit={createSession} style={{ marginBottom: 22 }}>
                <span className="eyebrow">
                  <CalendarPlus size={13} style={{ marginRight: 4 }} /> ACADEMIC SESSION FOLDER MANAGEMENT
                </span>
                <div className="admin-form-pair">
                  <label>
                    Academic session label
                    <input value={sessionLabel} onChange={(e) => setSessionLabel(e.target.value)} required placeholder="e.g. 2027/2028" />
                  </label>
                  <label>
                    Incoming Chapter President
                    <input value={presidentName} onChange={(e) => setPresidentName(e.target.value)} placeholder="Full name of session president" />
                  </label>
                </div>
                <label>
                  Session theme / watchword
                  <input value={sessionTheme} onChange={(e) => setSessionTheme(e.target.value)} placeholder="e.g. Stewards of Christ's Compassion" />
                </label>
                <label className="fcn-perm-check" style={{ padding: 12 }}>
                  <input type="checkbox" checked={markCurrent} onChange={(e) => setMarkCurrent(e.target.checked)} />
                  <span>
                    <b>Set as active current academic session</b>
                    <small>Previous sessions remain permanently archived in Digital Archives.</small>
                  </span>
                </label>
                <button className="primary-btn" disabled={busy}>
                  Save academic session →
                </button>
              </form>

              <form className="admin-content-form" onSubmit={addLeadershipEntry} style={{ marginBottom: 22 }}>
                <span className="eyebrow">
                  <UserPlus size={13} style={{ marginRight: 4 }} /> RECORD LEADERSHIP DIRECTORY &amp; HISTORY
                </span>
                <div className="admin-form-pair">
                  <label>
                    Academic session
                    <select value={leadSession} onChange={(e) => setLeadSession(e.target.value)}>
                      {(sessions.length ? sessions.map((s) => s.session_label) : DEFAULT_SESSIONS).map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Office title
                    <select value={leadOffice} onChange={(e) => setLeadOffice(e.target.value)}>
                      {EXCO_OFFICES.map((o) => (
                        <option key={o} value={o}>
                          {o}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="admin-form-pair">
                  <label>
                    Executive full name
                    <input value={leadName} onChange={(e) => setLeadName(e.target.value)} required placeholder="Full name" />
                  </label>
                  <label>
                    Level or status
                    <input value={leadLevel} onChange={(e) => setLeadLevel(e.target.value)} placeholder="e.g. 500 Level or Alumni" />
                  </label>
                </div>
                <label>
                  Office note / bio (optional)
                  <input value={leadBio} onChange={(e) => setLeadBio(e.target.value)} placeholder="Brief note on stewardship during the session" />
                </label>
                <label className="fcn-perm-check" style={{ padding: 12 }}>
                  <input type="checkbox" checked={leadCurrent} onChange={(e) => setLeadCurrent(e.target.checked)} />
                  <span>
                    <b>Display as current administration</b>
                    <small>Uncheck for historical / past executive records.</small>
                  </span>
                </label>
                <button className="primary-btn" disabled={busy}>
                  Save to leadership history →
                </button>
              </form>
            </>
          )}

          {isCentralAdmin && (
            <form className="admin-content-form" onSubmit={transferCentralAdmin} style={{ marginBottom: 24 }}>
              <span className="eyebrow">
                <Repeat size={13} style={{ marginRight: 4 }} /> CENTRAL ADMINISTRATOR HANDOVER CONTROL
              </span>
              <p style={{ fontSize: 13, color: 'var(--fcn-muted)', margin: 0 }}>
                Transfer full Central Administrator credentials to the incoming President, General Secretary, or designated System Custodian.
                All historical reports, units, and archives remain locked in institutional memory.
              </p>
              <label>
                Select incoming executive
                <select
                  value={incomingAdminId}
                  onChange={(e) => {
                    setIncomingAdminId(e.target.value);
                    setConfirmTransfer(false);
                  }}
                >
                  {candidates.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.display_name} ({c.exco_office ?? c.role})
                    </option>
                  ))}
                </select>
              </label>
              {confirmTransfer ? (
                <div className="fcn-confirm-inline">
                  <button type="submit" className="fcn-danger-btn" disabled={busy || !incomingAdminId}>
                    {busy ? 'Transferring…' : 'Confirm Central Admin handover'}
                  </button>
                  <button type="button" className="text-link" disabled={busy} onClick={() => setConfirmTransfer(false)}>
                    Cancel
                  </button>
                </div>
              ) : (
                <button type="submit" className="primary-btn" disabled={busy || !incomingAdminId}>
                  <ShieldCheck size={16} /> Grant incoming Central Admin handover →
                </button>
              )}
            </form>
          )}

          <SectionHeader title="Recorded academic sessions" />
          <div className="admin-content-list" style={{ marginBottom: 24 }}>
            {sessions.map((s) => (
              <article key={s.id}>
                <div>
                  <span className="fcn-status-badge">{s.is_current ? 'Current session' : 'Archived session'}</span>
                  <h3>{s.session_label}</h3>
                  <p>
                    {s.theme || 'Fellowship of Christian Nurses UNIMAID'} {s.president_name ? `· President: ${s.president_name}` : ''}
                  </p>
                </div>
                <Link href={`/archives?session=${encodeURIComponent(s.session_label)}`} className="text-link">
                  Open archive folder ↗
                </Link>
              </article>
            ))}
          </div>

          <SectionHeader title={`Leadership history (${leaders.length})`} />
          <div className="admin-content-list">
            {leaders.map((l) => (
              <article key={l.id}>
                <div>
                  <span className="fcn-status-badge">
                    {l.academic_session} · {l.office_title}
                  </span>
                  <h3>{l.full_name}</h3>
                  <p>
                    {l.level_or_status ?? 'Executive'} {l.bio ? `· ${l.bio}` : ''}
                  </p>
                </div>
                {canManageArchives && !l.id.startsWith('l-') && (
                  confirmDeleteLeaderId === l.id ? (
                    <div className="fcn-confirm-inline">
                      <button type="button" className="fcn-danger-btn" disabled={busy} onClick={() => void deleteLeaderEntry(l.id)}>
                        Confirm remove
                      </button>
                      <button type="button" className="text-link" onClick={() => setConfirmDeleteLeaderId(null)}>
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button type="button" className="text-link" onClick={() => setConfirmDeleteLeaderId(l.id)}>
                      Remove
                    </button>
                  )
                )}
              </article>
            ))}
          </div>
        </>
      )}

      {!loading && notice && <p className="dash-status">{notice}</p>}
      <FloatingTabBar active="profile" />
    </main>
  );
}
