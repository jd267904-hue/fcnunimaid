'use client';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { KeyRound, ShieldCheck, UserPlus, Users } from 'lucide-react';
import { FloatingTabBar, SectionHeader } from '@/components/fcn-ui';
import { SkeletonSectionRows } from '@/components/fcn-skeleton';
import { notifyFCN } from '@/components/fcn-toast';
import { supabase } from '@/lib/supabase';
import { getExcoContext, hasExcoPermission, type ExcoProfile } from '@/lib/exco-auth';
import { EXCO_OFFICES, EXCO_PERMISSION_LABELS, type ExcoPermissionKey } from '@/lib/fcn-data';

type DirectoryRow = {
  id: string;
  display_name: string;
  registration_number: string;
  role: string;
  phone: string | null;
  exco_office?: string | null;
  exco_username?: string | null;
  exco_approved?: boolean;
  exco_permissions?: string[];
};

async function readEdgeError(error: unknown, data: unknown, fallback: string): Promise<string> {
  if (data && typeof data === 'object' && 'error' in data && typeof (data as { error?: unknown }).error === 'string') {
    return (data as { error: string }).error;
  }
  const ctx = (error as { context?: Response } | null)?.context;
  if (ctx) {
    try {
      const parsed = (await ctx.clone().json()) as { error?: string };
      if (parsed?.error) return parsed.error;
    } catch {
      // ignore non-JSON body
    }
  }
  return error instanceof Error ? error.message : fallback;
}

export default function ExcoAccountsPage() {
  const [profile, setProfile] = useState<ExcoProfile | null>(null);
  const [canManage, setCanManage] = useState(false);
  const [members, setMembers] = useState<DirectoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [memberTypeFilter, setMemberTypeFilter] = useState<'all' | 'exco' | 'non_exco'>('all');
  const [busy, setBusy] = useState(false);

  // Create new EXCO account form
  const [newName, setNewName] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newOffice, setNewOffice] = useState<string>(EXCO_OFFICES[0]);
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<'executive' | 'admin'>('executive');
  const [newPerms, setNewPerms] = useState<ExcoPermissionKey[]>(['view_reports', 'upload_reports']);

  // Edit existing member's EXCO access
  const [editing, setEditing] = useState<DirectoryRow | null>(null);
  const [editOffice, setEditOffice] = useState<string>(EXCO_OFFICES[0]);
  const [editUsername, setEditUsername] = useState('');
  const [editRole, setEditRole] = useState('executive');
  const [editApproved, setEditApproved] = useState(true);
  const [editPerms, setEditPerms] = useState<ExcoPermissionKey[]>([]);
  const [resetPw, setResetPw] = useState('');

  async function loadDirectory() {
    if (!supabase) return;
    const primary = await supabase
      .from('profiles')
      .select('id,display_name,registration_number,role,phone,exco_office,exco_username,exco_approved,exco_permissions')
      .order('display_name');
    let rows: DirectoryRow[] = (primary.data ?? []) as DirectoryRow[];
    let err = primary.error;
    if (err && /column/i.test(err.message)) {
      const fallback = await supabase.from('profiles').select('id,display_name,registration_number,role,phone').order('display_name');
      rows = (fallback.data ?? []) as DirectoryRow[];
      err = fallback.error;
    }
    if (err) setNotice(err.message);
    else {
      setMembers(rows);
      setNotice('');
    }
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
        setCanManage(ctx.isCentralAdmin || hasExcoPermission(ctx.profile, 'manage_executive_accounts'));
        await loadDirectory();
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const executives = useMemo(
    () => members.filter((m) => ['executive', 'admin', 'super_admin'].includes(m.role)),
    [members]
  );

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter((m) => {
      const isExco = ['executive', 'admin', 'super_admin'].includes(m.role);
      if (memberTypeFilter === 'exco' && !isExco) return false;
      if (memberTypeFilter === 'non_exco' && isExco) return false;
      return !q ? true : [m.display_name, m.registration_number, m.exco_office ?? '', m.role].join(' ').toLowerCase().includes(q);
    });
  }, [members, search, memberTypeFilter]);

  function togglePerm(list: ExcoPermissionKey[], setList: (next: ExcoPermissionKey[]) => void, key: ExcoPermissionKey) {
    setList(list.includes(key) ? list.filter((p) => p !== key) : [...list, key]);
  }

  async function createExcoAccount(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !canManage) return;
    setBusy(true);
    const { data, error } = await supabase.functions.invoke('fcn-exco-auth', {
      body: {
        action: 'create_exco_account',
        display_name: newName.trim(),
        exco_username: (newUsername || newName).trim(),
        exco_office: newOffice,
        email: newEmail.trim() || undefined,
        phone: newPhone.trim() || undefined,
        password: newPassword,
        role: newRole,
        exco_permissions: newPerms,
      },
    });
    if (error || !data?.success) {
      notifyFCN(await readEdgeError(error, data, 'Could not create EXCO account.'), 'error', 'Creation failed');
    } else {
      notifyFCN(data.message ?? 'Executive account created.', 'success', 'EXCO account ready');
      setNewName('');
      setNewUsername('');
      setNewEmail('');
      setNewPhone('');
      setNewPassword('');
      await loadDirectory();
    }
    setBusy(false);
  }

  function startEdit(m: DirectoryRow) {
    setEditing(m);
    setEditOffice(m.exco_office || EXCO_OFFICES[0]);
    setEditUsername(m.exco_username || m.display_name);
    setEditRole(m.role === 'student' ? 'executive' : m.role);
    setEditApproved(m.exco_approved ?? true);
    setEditPerms(Array.isArray(m.exco_permissions) ? (m.exco_permissions as ExcoPermissionKey[]) : ['view_reports', 'upload_reports']);
    setResetPw('');
  }

  async function saveAccess(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !editing || !canManage) return;
    setBusy(true);
    const isRevoking = editRole === 'student';
    const nextOffice = isRevoking ? null : editOffice;
    const nextUsername = isRevoking ? null : editUsername.trim() || editing.display_name;
    const nextApproved = isRevoking ? false : editApproved;
    const nextPerms = isRevoking ? [] : editPerms;

    const { data, error } = await supabase.functions.invoke('fcn-exco-auth', {
      body: {
        action: 'update_exco_access',
        target_user_id: editing.id,
        role: editRole,
        exco_office: nextOffice,
        exco_username: nextUsername,
        exco_approved: nextApproved,
        exco_permissions: nextPerms,
      },
    });
    if (!error && data?.success) {
      notifyFCN('Executive office and permissions updated.', 'success', 'Access updated');
      setEditing(null);
      await loadDirectory();
      setBusy(false);
      return;
    }

    // Fallback direct profile update when Edge Function isn't deployed
    let dbErr = (
      await supabase
        .from('profiles')
        .update({
          role: editRole,
          exco_office: nextOffice,
          exco_username: nextUsername,
          exco_approved: nextApproved,
          exco_permissions: nextPerms,
        })
        .eq('id', editing.id)
    ).error;
    if (dbErr && /column/i.test(dbErr.message)) {
      dbErr = (await supabase.from('profiles').update({ role: editRole }).eq('id', editing.id)).error;
    }
    if (dbErr) {
      notifyFCN(dbErr.message, 'error', 'Update failed');
    } else {
      notifyFCN(isRevoking ? 'EXCO access revoked.' : 'Executive office and permissions updated.', 'success', 'Access updated');
      setEditing(null);
      await loadDirectory();
    }
    setBusy(false);
  }

  async function resetMemberPassword() {
    if (!supabase || !editing || !canManage || resetPw.length < 8) {
      notifyFCN('Enter a new password of at least 8 characters.', 'error', 'Invalid password');
      return;
    }
    setBusy(true);
    const { data, error } = await supabase.functions.invoke('fcn-exco-auth', {
      body: {
        action: 'reset_password',
        target_user_id: editing.id,
        new_password: resetPw,
      },
    });
    if (error || !data?.success) {
      notifyFCN(await readEdgeError(error, data, 'Could not reset password.'), 'error', 'Reset failed');
    } else {
      notifyFCN(`Password updated for ${editing.display_name}.`, 'success', 'Password reset');
      setResetPw('');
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
            <small>EXCO · Executive Directory &amp; Accounts</small>
          </span>
        </Link>
        <Link href="/exco" className="text-link">
          ← EXCO Portal
        </Link>
      </header>

      <section className="member-heading">
        <span className="eyebrow">Executive directory &amp; access control</span>
        <h1>
          Executive <em>accounts.</em>
        </h1>
        <p>
          Manage approved executives, assign office titles and granular permissions, approve registered members onto the EXCO, and handle
          central password recovery.
        </p>
      </section>

      {loading ? (
        <SkeletonSectionRows count={4} />
      ) : profile && (
        <>
          <SectionHeader title={`Current Executive Directory (${executives.length})`} />
          <div className="admin-content-list" style={{ marginBottom: 24 }}>
            {executives.map((ex) => (
              <article key={ex.id}>
                <div>
                  <span className="fcn-status-badge">
                    <ShieldCheck size={12} /> {ex.exco_office ?? (ex.role === 'admin' ? 'Administrator' : 'Executive')} ·{' '}
                    {ex.exco_approved === false ? 'Pending approval' : 'Approved'}
                  </span>
                  <h3>{ex.display_name}</h3>
                  <p>
                    Login username: <strong>{ex.exco_username || ex.display_name}</strong> · Role: {ex.role}
                  </p>
                  {Array.isArray(ex.exco_permissions) && ex.exco_permissions.length > 0 && (
                    <div className="fcn-perm-strip" style={{ marginTop: 8 }}>
                      {ex.exco_permissions.map((p) => (
                        <span key={p} className="fcn-chip">
                          {EXCO_PERMISSION_LABELS.find((l) => l.key === p)?.label ?? p}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                {canManage && (
                  <button type="button" className="text-link" onClick={() => startEdit(ex)}>
                    Edit permissions / password
                  </button>
                )}
              </article>
            ))}
          </div>

          {canManage && (
            <>
              {editing && (
                <form className="admin-content-form" onSubmit={saveAccess} style={{ marginBottom: 26 }}>
                  <span className="eyebrow">Manage executive access · {editing.display_name}</span>
                  <div className="admin-form-pair">
                    <label>
                      Office title
                      <select value={editOffice} onChange={(e) => setEditOffice(e.target.value)}>
                        {EXCO_OFFICES.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Executive login name (username)
                      <input value={editUsername} onChange={(e) => setEditUsername(e.target.value)} required />
                    </label>
                  </div>
                  <div className="admin-form-pair">
                    <label>
                      Portal role
                      <select value={editRole} onChange={(e) => setEditRole(e.target.value)}>
                        <option value="executive">Executive (Permission-scoped)</option>
                        <option value="admin">Central Administrator (Full access)</option>
                        <option value="student">Revoke EXCO (Regular member)</option>
                      </select>
                    </label>
                    <label>
                      EXCO approval status
                      <select value={editApproved ? 'yes' : 'no'} onChange={(e) => setEditApproved(e.target.value === 'yes')}>
                        <option value="yes">Approved for EXCO Portal</option>
                        <option value="no">Suspended / Not approved</option>
                      </select>
                    </label>
                  </div>

                  <div>
                    <strong style={{ fontSize: 12, display: 'block', marginBottom: 8 }}>Office permissions</strong>
                    <div className="fcn-perm-grid">
                      {EXCO_PERMISSION_LABELS.map((perm) => (
                        <label key={perm.key} className="fcn-perm-check">
                          <input
                            type="checkbox"
                            checked={editPerms.includes(perm.key)}
                            onChange={() => togglePerm(editPerms, setEditPerms, perm.key)}
                          />
                          <span>
                            <b>{perm.label}</b>
                            <small>{perm.description}</small>
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <button className="primary-btn" disabled={busy}>
                      Save executive permissions
                    </button>
                    <button type="button" className="text-link" onClick={() => setEditing(null)}>
                      Cancel
                    </button>
                  </div>

                  <div style={{ borderTop: '1px solid var(--fcn-border)', paddingTop: 14, marginTop: 6 }}>
                    <span className="eyebrow">
                      <KeyRound size={12} style={{ marginRight: 4 }} /> Password recovery / reset
                    </span>
                    <div className="admin-form-pair" style={{ marginTop: 8 }}>
                      <label>
                        New individual password (8+ chars)
                        <input
                          type="password"
                          value={resetPw}
                          onChange={(e) => setResetPw(e.target.value)}
                          placeholder="Set replacement password"
                        />
                      </label>
                      <div style={{ display: 'flex', alignItems: 'end' }}>
                        <button type="button" className="text-link" disabled={busy} onClick={() => void resetMemberPassword()}>
                          Reset password now
                        </button>
                      </div>
                    </div>
                  </div>
                </form>
              )}

              <SectionHeader title="Create new approved EXCO account" />
              <form className="admin-content-form" onSubmit={createExcoAccount}>
                <div className="admin-form-pair">
                  <label>
                    Full name
                    <input value={newName} onChange={(e) => setNewName(e.target.value)} required placeholder="e.g. Comfort Yohanna" />
                  </label>
                  <label>
                    Executive login name (optional, defaults to full name)
                    <input value={newUsername} onChange={(e) => setNewUsername(e.target.value)} placeholder="e.g. Comfort Yohanna" />
                  </label>
                </div>
                <div className="admin-form-pair">
                  <label>
                    Office
                    <select value={newOffice} onChange={(e) => setNewOffice(e.target.value)}>
                      {EXCO_OFFICES.map((o) => (
                        <option key={o} value={o}>
                          {o}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Portal level
                    <select value={newRole} onChange={(e) => setNewRole(e.target.value as 'executive' | 'admin')}>
                      <option value="executive">Approved Executive</option>
                      <option value="admin">Central Administrator</option>
                    </select>
                  </label>
                </div>
                <div className="admin-form-pair">
                  <label>
                    Email (recommended for password recovery)
                    <input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="exco@example.com" />
                  </label>
                  <label>
                    Phone number (optional)
                    <input type="tel" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} placeholder="+234..." />
                  </label>
                </div>
                <label>
                  Individual password (at least 8 characters)
                  <input type="password" required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
                </label>

                <div>
                  <strong style={{ fontSize: 12, display: 'block', marginBottom: 8 }}>Assign granular permissions</strong>
                  <div className="fcn-perm-grid">
                    {EXCO_PERMISSION_LABELS.map((perm) => (
                      <label key={perm.key} className="fcn-perm-check">
                        <input
                          type="checkbox"
                          checked={newPerms.includes(perm.key)}
                          onChange={() => togglePerm(newPerms, setNewPerms, perm.key)}
                        />
                        <span>
                          <b>{perm.label}</b>
                          <small>{perm.description}</small>
                        </span>
                      </label>
                    ))}
                  </div>
                </div>

                <button className="primary-btn" disabled={busy}>
                  <UserPlus size={16} /> {busy ? 'Creating…' : 'Create & approve executive account →'}
                </button>
              </form>

              <SectionHeader title="Promote or manage existing fellowship members" />
              <div className="fcn-filter-pills" role="tablist" aria-label="Filter fellowship members">
                <button
                  type="button"
                  className={`fcn-chip ${memberTypeFilter === 'all' ? 'active' : ''}`}
                  onClick={() => setMemberTypeFilter('all')}
                >
                  All members ({members.length})
                </button>
                <button
                  type="button"
                  className={`fcn-chip ${memberTypeFilter === 'exco' ? 'active' : ''}`}
                  onClick={() => setMemberTypeFilter('exco')}
                >
                  EXCO members ({executives.length})
                </button>
                <button
                  type="button"
                  className={`fcn-chip ${memberTypeFilter === 'non_exco' ? 'active' : ''}`}
                  onClick={() => setMemberTypeFilter('non_exco')}
                >
                  Non-EXCO members ({members.length - executives.length})
                </button>
              </div>
              <input
                className="member-search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search members by name, registration number, or office…"
              />
              <div className="admin-content-list">
                {filteredMembers.slice(0, 40).map((m) => (
                  <article key={m.id}>
                    <div>
                      <b>{m.display_name}</b>
                      <p>
                        {m.registration_number} · Role: {m.role} {m.exco_office ? `· ${m.exco_office}` : ''}
                      </p>
                    </div>
                    <button type="button" className="text-link" onClick={() => startEdit(m)}>
                      <Users size={14} style={{ marginRight: 4 }} /> Configure EXCO access
                    </button>
                  </article>
                ))}
              </div>
            </>
          )}
        </>
      )}

      {!loading && notice && <p className="dash-status">{notice}</p>}
      <FloatingTabBar active="profile" />
    </main>
  );
}
