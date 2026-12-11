'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { MessageCircle, ShieldCheck, SlidersHorizontal, UserRound, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { notifyFCN } from '@/components/fcn-toast';
import { FloatingTabBar } from '@/components/fcn-ui';
import { SkeletonSectionRows } from '@/components/fcn-skeleton';
import MemberProfileModal from '@/components/member-profile-modal';
import { whatsappChatUrl } from '@/lib/fcn-contact';
import { EXCO_OFFICES, EXCO_PERMISSION_LABELS, type ExcoPermissionKey } from '@/lib/fcn-data';
import { logExcoAudit } from '@/lib/exco-auth';

type Member = {
  id: string;
  display_name: string;
  registration_number: string;
  phone: string | null;
  current_level: string;
  role: string;
  membership_status?: string | null;
  exco_office?: string | null;
  exco_approved?: boolean | null;
  exco_permissions?: string[] | null;
  exco_username?: string | null;
};

const MEMBERSHIP_STATUSES = [
  { value: 'active_member', label: 'Active member' },
  { value: 'alumni', label: 'Alumni' },
  { value: 'visitor', label: 'Visitor' },
  { value: 'suspended', label: 'Suspended' },
];

type RoleFilter = 'all' | 'exco' | 'non_exco' | 'admin';

export default function AdminMembers() {
  const [members, setMembers] = useState<Member[]>([]);
  const [filter, setFilter] = useState('');
  const [levelFilter, setLevelFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [loading, setLoading] = useState(Boolean(supabase));
  const [notice, setNotice] = useState(supabase ? '' : 'Supabase is not configured.');
  const [allowed, setAllowed] = useState(false);
  const [isCentralAdmin, setIsCentralAdmin] = useState(false);
  const [uid, setUid] = useState('');
  const [myName, setMyName] = useState('Administrator');
  const [hasStatusColumn, setHasStatusColumn] = useState(true);
  const [hasExcoColumns, setHasExcoColumns] = useState(true);
  const [busy, setBusy] = useState('');
  const [activeMemberId, setActiveMemberId] = useState<string | null>(null);

  // Inline EXCO assignment state
  const [editingExcoId, setEditingExcoId] = useState<string | null>(null);
  const [editRole, setEditRole] = useState<'student' | 'executive' | 'admin'>('executive');
  const [editOffice, setEditOffice] = useState<string>(EXCO_OFFICES[0]);
  const [editApproved, setEditApproved] = useState(true);
  const [editPerms, setEditPerms] = useState<ExcoPermissionKey[]>(['view_reports', 'upload_reports']);

  async function load() {
    if (!supabase) {
      setLoading(false);
      return;
    }
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        window.location.href = '/login';
        return;
      }
      setUid(user.id);
      const { data: me, error } = await supabase
        .from('profiles')
        .select('role,display_name,exco_permissions')
        .eq('id', user.id)
        .single();
      if (error || !me || !['executive', 'admin', 'super_admin'].includes(me.role)) {
        setNotice('This area is restricted to authorised fellowship administrators.');
        return;
      }
      setMyName(me.display_name ?? 'Administrator');
      const perms = Array.isArray(me.exco_permissions) ? (me.exco_permissions as string[]) : [];
      setIsCentralAdmin(['admin', 'super_admin'].includes(me.role) || perms.includes('manage_executive_accounts'));
      setAllowed(true);

      const fullSelect =
        'id,display_name,registration_number,phone,current_level,role,membership_status,exco_office,exco_approved,exco_permissions,exco_username';
      const midSelect = 'id,display_name,registration_number,phone,current_level,role,membership_status,exco_office';
      const baseSelect = 'id,display_name,registration_number,phone,current_level,role';

      let { data: memberRows, error: memberErr }: { data: Member[] | null; error: { message: string } | null } = await supabase
        .from('profiles')
        .select(fullSelect)
        .order('display_name');
      if (memberErr && /column/i.test(memberErr.message)) {
        setHasExcoColumns(false);
        const fallbackMid = await supabase.from('profiles').select(midSelect).order('display_name');
        memberRows = (fallbackMid.data ?? null) as Member[] | null;
        memberErr = fallbackMid.error;
      }
      if (memberErr && /column/i.test(memberErr.message)) {
        setHasStatusColumn(false);
        const fallbackBase = await supabase.from('profiles').select(baseSelect).order('display_name');
        memberRows = (fallbackBase.data ?? null) as Member[] | null;
        memberErr = fallbackBase.error;
      }
      if (memberErr) setNotice(memberErr.message);
      else {
        setMembers(memberRows ?? []);
        setNotice('');
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function changeLevel(id: string, level: string) {
    if (!supabase) return;
    setBusy(id);
    const { error } = await supabase.from('profiles').update({ current_level: level }).eq('id', id);
    if (error) {
      notifyFCN(error.message, 'error', 'Student level not changed');
    } else {
      setMembers((rows) => rows.map((m) => (m.id === id ? { ...m, current_level: level } : m)));
      notifyFCN(`Member level updated to ${level} Level.`, 'success', 'Student level saved');
    }
    setBusy('');
  }

  async function changeMembershipStatus(id: string, nextStatus: string) {
    if (!supabase) return;
    setBusy(id);
    const { error } = await supabase.from('profiles').update({ membership_status: nextStatus }).eq('id', id);
    if (error) {
      notifyFCN(error.message, 'error', 'Membership status not changed');
    } else {
      setMembers((rows) => rows.map((m) => (m.id === id ? { ...m, membership_status: nextStatus } : m)));
      notifyFCN(`Membership status set to ${nextStatus.replace('_', ' ')}.`, 'success', 'Status saved');
    }
    setBusy('');
  }

  function openExcoEditor(m: Member) {
    if (editingExcoId === m.id) {
      setEditingExcoId(null);
      return;
    }
    setEditingExcoId(m.id);
    const currentRole = m.role === 'admin' || m.role === 'super_admin' ? 'admin' : m.role === 'executive' ? 'executive' : 'student';
    setEditRole(currentRole === 'student' ? 'executive' : currentRole);
    setEditOffice(m.exco_office && EXCO_OFFICES.includes(m.exco_office as (typeof EXCO_OFFICES)[number]) ? m.exco_office : EXCO_OFFICES[0]);
    setEditApproved(m.exco_approved ?? true);
    setEditPerms(
      Array.isArray(m.exco_permissions) && m.exco_permissions.length > 0
        ? (m.exco_permissions as ExcoPermissionKey[])
        : ['view_reports', 'upload_reports']
    );
  }

  function togglePerm(key: ExcoPermissionKey) {
    setEditPerms((prev) => (prev.includes(key) ? prev.filter((p) => p !== key) : [...prev, key]));
  }

  async function saveExcoAssignment(m: Member) {
    if (!supabase || !isCentralAdmin) return;
    setBusy(m.id);
    const isRevoking = editRole === 'student';
    const nextApproved = isRevoking ? false : editApproved;
    const nextOffice = isRevoking ? null : editOffice;
    const nextPerms = isRevoking ? [] : editPerms;
    const nextUsername = isRevoking ? null : m.exco_username || m.display_name;

    try {
      const { data, error } = await supabase.functions.invoke('fcn-exco-auth', {
        body: {
          action: 'update_exco_access',
          target_user_id: m.id,
          role: editRole,
          exco_office: nextOffice,
          exco_username: nextUsername,
          exco_approved: nextApproved,
          exco_permissions: nextPerms,
        },
      });

      if (!error && data?.success) {
        setMembers((rows) =>
          rows.map((row) =>
            row.id === m.id
              ? {
                  ...row,
                  role: editRole,
                  exco_office: nextOffice,
                  exco_approved: nextApproved,
                  exco_permissions: nextPerms,
                  exco_username: nextUsername,
                }
              : row
          )
        );
        setEditingExcoId(null);
        notifyFCN(
          isRevoking
            ? `${m.display_name} is now a regular fellowship member.`
            : `${m.display_name} assigned to EXCO (${nextOffice}).`,
          'success',
          'EXCO status updated'
        );
        setBusy('');
        return;
      }

      // Direct authorized Supabase update fallback when Edge Function is not deployed
      const excoPayload = {
        role: editRole,
        exco_office: nextOffice,
        exco_approved: nextApproved,
        exco_permissions: nextPerms,
        exco_username: nextUsername,
      };
      let dbErr = (await supabase.from('profiles').update(excoPayload).eq('id', m.id)).error;
      if (dbErr && /column/i.test(dbErr.message)) {
        dbErr = (await supabase.from('profiles').update({ role: editRole }).eq('id', m.id)).error;
      }
      if (dbErr) throw dbErr;

      await logExcoAudit({ id: uid, display_name: myName }, 'updated_exco_assignment', 'profile', m.id, {
        role: editRole,
        office: nextOffice,
        approved: nextApproved,
      });

      setMembers((rows) =>
        rows.map((row) =>
          row.id === m.id
            ? {
                ...row,
                role: editRole,
                exco_office: nextOffice,
                exco_approved: nextApproved,
                exco_permissions: nextPerms,
                exco_username: nextUsername,
              }
            : row
        )
      );
      setEditingExcoId(null);
      notifyFCN(
        isRevoking
          ? `${m.display_name} is now a regular fellowship member.`
          : `${m.display_name} assigned as ${editRole === 'admin' ? 'Central Admin' : 'EXCO · ' + nextOffice}.`,
        'success',
        'EXCO access updated'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not update EXCO assignment.';
      notifyFCN(msg, 'error', 'EXCO update failed');
    } finally {
      setBusy('');
    }
  }

  const isExcoMember = (m: Member) => ['executive', 'admin', 'super_admin'].includes(m.role);

  const counts = useMemo(() => {
    const exco = members.filter((m) => isExcoMember(m)).length;
    const admins = members.filter((m) => ['admin', 'super_admin'].includes(m.role)).length;
    return {
      all: members.length,
      exco,
      nonExco: members.length - exco,
      admins,
    };
  }, [members]);

  const shown = members.filter((m) => {
    const matchText = [m.display_name, m.registration_number, m.exco_office ?? ''].join(' ').toLowerCase().includes(filter.toLowerCase());
    const matchLevel = levelFilter === 'all' || m.current_level === levelFilter;
    const matchStatus = statusFilter === 'all' || (m.membership_status ?? 'active_member') === statusFilter;
    const matchRole =
      roleFilter === 'all' ||
      (roleFilter === 'exco' && isExcoMember(m)) ||
      (roleFilter === 'non_exco' && !isExcoMember(m)) ||
      (roleFilter === 'admin' && ['admin', 'super_admin'].includes(m.role));
    return matchText && matchLevel && matchStatus && matchRole;
  });

  return (
    <main className="member-page">
      <header className="topbar">
        <Link href="/admin" className="brand">
          <span className="brand-mark">FCN</span>
          <span>
            <b>FCN Unimaid</b>
            <small>Admin · Members &amp; EXCO</small>
          </span>
        </Link>
        <div style={{ display: 'flex', gap: 8 }}>
          <Link href="/exco/accounts" className="text-link">
            EXCO Directory ↗
          </Link>
          <Link href="/dashboard" className="text-link">
            ← Member dashboard
          </Link>
        </div>
      </header>

      <section className="member-heading">
        <span className="eyebrow">Fellowship administration</span>
        <h1>
          Members &amp; <em>EXCO access.</em>
        </h1>
        <p>
          Filter EXCO and regular members, assign or revoke EXCO offices and permissions, update nursing levels, or reach members on WhatsApp.
        </p>
      </section>

      {loading ? (
        <SkeletonSectionRows count={5} />
      ) : (
        allowed && (
          <>
            <input
              className="member-search"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Search name, registration number, or EXCO office…"
            />

            <div className="fcn-filter-pills" role="tablist" aria-label="Filter by EXCO membership">
              <button
                type="button"
                className={`fcn-chip ${roleFilter === 'all' ? 'active' : ''}`}
                onClick={() => setRoleFilter('all')}
              >
                All members ({counts.all})
              </button>
              <button
                type="button"
                className={`fcn-chip ${roleFilter === 'exco' ? 'active' : ''}`}
                onClick={() => setRoleFilter('exco')}
              >
                EXCO members ({counts.exco})
              </button>
              <button
                type="button"
                className={`fcn-chip ${roleFilter === 'non_exco' ? 'active' : ''}`}
                onClick={() => setRoleFilter('non_exco')}
              >
                Regular members ({counts.nonExco})
              </button>
              <button
                type="button"
                className={`fcn-chip ${roleFilter === 'admin' ? 'active' : ''}`}
                onClick={() => setRoleFilter('admin')}
              >
                Central Admins ({counts.admins})
              </button>
            </div>

            <div className="admin-form-pair" style={{ marginTop: 8, marginBottom: 14 }}>
              <label>
                Filter nursing level
                <select value={levelFilter} onChange={(e) => setLevelFilter(e.target.value)}>
                  <option value="all">All levels</option>
                  {['100', '200', '300', '400', '500'].map((v) => (
                    <option key={v} value={v}>
                      {v} Level
                    </option>
                  ))}
                </select>
              </label>
              {hasStatusColumn && (
                <label>
                  Filter membership status
                  <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                    <option value="all">All statuses</option>
                    {MEMBERSHIP_STATUSES.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
              <span className="file-meta">
                Showing {shown.length} of {members.length} members
              </span>
              <button
                type="button"
                className="text-link"
                onClick={() => {
                  const csv = [
                    ['Name', 'Registration number', 'Phone', 'Level', 'Status', 'Role', 'EXCO Office'],
                    ...shown.map((m) => [
                      m.display_name,
                      m.registration_number,
                      m.phone ?? '',
                      m.current_level,
                      m.membership_status ?? 'active_member',
                      m.role,
                      m.exco_office ?? '',
                    ]),
                  ]
                    .map((row) => row.map((v) => '"' + String(v).replaceAll('"', '""') + '"').join(','))
                    .join('\r\n');
                  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = 'fcn-member-directory.csv';
                  a.click();
                  URL.revokeObjectURL(url);
                }}
              >
                Export filtered CSV ↓
              </button>
            </div>

            <div className="admin-member-list">
              {shown.map((m) => {
                const exco = isExcoMember(m);
                const roleLabel =
                  m.role === 'admin' || m.role === 'super_admin'
                    ? `Central Admin${m.exco_office ? ` · ${m.exco_office}` : ''}`
                    : m.role === 'executive'
                      ? `EXCO · ${m.exco_office || 'Executive'}${m.exco_approved === false ? ' (Pending)' : ''}`
                      : 'Regular member';
                const isEditing = editingExcoId === m.id;

                return (
                  <article className="admin-member" key={m.id}>
                    <div style={{ flex: '1 1 250px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                        <button type="button" className="fcn-clickable-name" onClick={() => setActiveMemberId(m.id)}>
                          <b>{m.display_name}</b>
                        </button>
                        <span className={`fcn-exco-role-pill ${exco ? '' : 'is-regular'}`}>
                          <ShieldCheck size={13} /> {roleLabel}
                        </span>
                      </div>
                      <span>{m.registration_number}</span>
                      <small>{m.phone ?? 'Phone not added'}</small>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                        <button type="button" className="text-link" onClick={() => setActiveMemberId(m.id)}>
                          <UserRound size={14} style={{ marginRight: 4 }} /> View profile
                        </button>
                        {m.phone && (
                          <a href={whatsappChatUrl(m.phone, m.display_name)} target="_blank" rel="noreferrer" className="text-link">
                            <MessageCircle size={14} style={{ marginRight: 4 }} /> WhatsApp
                          </a>
                        )}
                        {isCentralAdmin && (
                          <button type="button" className="text-link" onClick={() => openExcoEditor(m)}>
                            {isEditing ? (
                              <>
                                <X size={14} style={{ marginRight: 4 }} /> Close EXCO
                              </>
                            ) : (
                              <>
                                <SlidersHorizontal size={14} style={{ marginRight: 4 }} /> {exco ? 'Manage EXCO' : 'Assign EXCO'}
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="fcn-admin-member-controls">
                      <label>
                        Official level
                        <select
                          disabled={busy === m.id}
                          value={m.current_level}
                          onChange={(e) => void changeLevel(m.id, e.target.value)}
                        >
                          {['100', '200', '300', '400', '500'].map((v) => (
                            <option key={v}>{v}</option>
                          ))}
                        </select>
                      </label>
                      {hasStatusColumn && (
                        <label>
                          Status
                          <select
                            disabled={busy === m.id}
                            value={m.membership_status ?? 'active_member'}
                            onChange={(e) => void changeMembershipStatus(m.id, e.target.value)}
                          >
                            {MEMBERSHIP_STATUSES.map((s) => (
                              <option key={s.value} value={s.value}>
                                {s.label}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                    </div>

                    {isEditing && isCentralAdmin && (
                      <div className="fcn-inline-exco-editor">
                        <div className="admin-form-pair">
                          <label>
                            EXCO assignment role
                            <select value={editRole} onChange={(e) => setEditRole(e.target.value as typeof editRole)}>
                              <option value="executive">EXCO Member (Approved executive)</option>
                              <option value="admin">Central Administrator (Full EXCO &amp; Admin)</option>
                              <option value="student">Regular Member (Not EXCO / Revoke)</option>
                            </select>
                          </label>
                          {editRole !== 'student' && hasExcoColumns && (
                            <label>
                              EXCO office / unit title
                              <select value={editOffice} onChange={(e) => setEditOffice(e.target.value)}>
                                {EXCO_OFFICES.map((o) => (
                                  <option key={o} value={o}>
                                    {o}
                                  </option>
                                ))}
                              </select>
                            </label>
                          )}
                        </div>

                        {editRole !== 'student' && hasExcoColumns && (
                          <>
                            <label className="fcn-perm-check" style={{ padding: 10 }}>
                              <input type="checkbox" checked={editApproved} onChange={(e) => setEditApproved(e.target.checked)} />
                              <span>
                                <b>Approve for EXCO Portal login</b>
                                <small>Allows this member to sign in to the EXCO Administration Portal.</small>
                              </span>
                            </label>
                            {editRole === 'executive' && (
                              <div>
                                <small style={{ fontWeight: 700, color: 'var(--fcn-ink)', display: 'block', marginBottom: 8 }}>
                                  Office permissions
                                </small>
                                <div className="fcn-perm-grid">
                                  {EXCO_PERMISSION_LABELS.map((perm) => (
                                    <label key={perm.key} className="fcn-perm-check">
                                      <input
                                        type="checkbox"
                                        checked={editPerms.includes(perm.key)}
                                        onChange={() => togglePerm(perm.key)}
                                      />
                                      <span>
                                        <b>{perm.label}</b>
                                        <small>{perm.description}</small>
                                      </span>
                                    </label>
                                  ))}
                                </div>
                              </div>
                            )}
                          </>
                        )}

                        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="primary-btn"
                            disabled={busy === m.id}
                            onClick={() => void saveExcoAssignment(m)}
                          >
                            {busy === m.id ? 'Saving…' : 'Save EXCO assignment'}
                          </button>
                          <button type="button" className="text-link" onClick={() => setEditingExcoId(null)}>
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}

              {shown.length === 0 && (
                <div className="empty-state">
                  <h2>No matching members</h2>
                  <p>Adjust your search text or EXCO filter above to view fellowship members.</p>
                </div>
              )}
            </div>
          </>
        )
      )}

      {!loading && notice && <p className="dash-status">{notice}</p>}
      <MemberProfileModal memberId={activeMemberId} currentUserId={uid} onClose={() => setActiveMemberId(null)} />
      <FloatingTabBar active="profile" />
    </main>
  );
}
