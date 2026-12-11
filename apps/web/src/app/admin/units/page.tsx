'use client';
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Film,
  Layers,
  PlusCircle,
  RefreshCw,
  Trash2,
  UserRound,
  Users,
  XCircle,
} from 'lucide-react';
import { FloatingTabBar, SectionHeader } from '@/components/fcn-ui';
import { SkeletonSectionRows } from '@/components/fcn-skeleton';
import { notifyFCN } from '@/components/fcn-toast';
import MemberProfileModal from '@/components/member-profile-modal';
import { supabase } from '@/lib/supabase';
import { getExcoContext, hasExcoPermission, logExcoAudit, type ExcoProfile } from '@/lib/exco-auth';
import { DEFAULT_UNITS, type FcnUnit } from '@/lib/fcn-data';
import { FCN_SUPABASE_SYNC_SQL } from '@/lib/fcn-sql-sync';
import { uploadCloudinaryFile } from '@/lib/cloudinary-upload';
import { optimizeMediaForUpload } from '@/lib/media-optimization';
import { isVideoMediaUrl, safeExternalHttpUrl } from '@/lib/fcn-contact';

type UnitMemberRow = {
  id: string;
  unit_id: string;
  member_id: string;
  member_name: string;
  unit_role: string;
  membership_status?: 'pending' | 'approved' | 'rejected';
  request_note?: string | null;
  joined_at: string;
};

type UnitUpdateRow = {
  id: string;
  unit_id: string;
  kind: string;
  title: string;
  body: string | null;
  media_url: string | null;
  media_type?: string | null;
  created_by_name?: string | null;
  created_at: string;
};

type RequestTab = 'pending' | 'approved' | 'rejected';

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export default function AdminUnitsPage() {
  const [allowed, setAllowed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<ExcoProfile | null>(null);
  const [units, setUnits] = useState<FcnUnit[]>([]);
  const [memberRows, setMemberRows] = useState<UnitMemberRow[]>([]);
  const [recentUpdates, setRecentUpdates] = useState<UnitUpdateRow[]>([]);
  const [hasApprovalSchema, setHasApprovalSchema] = useState(true);
  const [showSyncSql, setShowSyncSql] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);
  const [checkingSync, setCheckingSync] = useState(false);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [activeMemberId, setActiveMemberId] = useState<string | null>(null);

  // Unit membership approval queue filters
  const [requestTab, setRequestTab] = useState<RequestTab>('pending');
  const [unitFilter, setUnitFilter] = useState('all');
  const [confirmRemoveMemberId, setConfirmRemoveMemberId] = useState<string | null>(null);
  const [confirmDeleteUpdateId, setConfirmDeleteUpdateId] = useState<string | null>(null);

  // Create / Edit unit form
  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [objectivesText, setObjectivesText] = useState('');
  const [coordinatorName, setCoordinatorName] = useState('');
  const [schedule, setSchedule] = useState('');
  const [editingUnit, setEditingUnit] = useState<FcnUnit | null>(null);

  // Unit update / announcement / activity form (with optional photo/video upload)
  const [targetUnitId, setTargetUnitId] = useState('');
  const [updateKind, setUpdateKind] = useState<'announcement' | 'activity' | 'resource' | 'media' | 'post'>('announcement');
  const [updateTitle, setUpdateTitle] = useState('');
  const [updateBody, setUpdateBody] = useState('');
  const [updateMediaUrl, setUpdateMediaUrl] = useState('');
  const [updateFile, setUpdateFile] = useState<File | null>(null);
  const [uploadPct, setUploadPct] = useState<number | null>(null);

  const loadUnits = useCallback(async () => {
    if (!supabase) return;
    let schemaOk = true;

    const { data, error } = await supabase.from('fcn_units').select('*').order('sort_order');
    if (error) {
      setUnits(DEFAULT_UNITS);
      setNotice('Units table requires the latest database sync. Showing default FCN units.');
      schemaOk = false;
    } else {
      const list = (data ?? []) as FcnUnit[];
      setUnits(list);
      if (list.length) setTargetUnitId((prev) => prev || list[0].id);
      setNotice('');
    }

    // Load unit membership requests & approved members
    const primaryMem = await supabase
      .from('unit_members')
      .select('id,unit_id,member_id,member_name,unit_role,membership_status,request_note,joined_at')
      .order('joined_at', { ascending: false })
      .limit(200);
    if (primaryMem.error && /column|does not exist|schema cache/i.test(primaryMem.error.message)) {
      schemaOk = false;
      const fallbackMem = await supabase
        .from('unit_members')
        .select('id,unit_id,member_id,member_name,unit_role,joined_at')
        .order('joined_at', { ascending: false })
        .limit(200);
      setMemberRows(
        ((fallbackMem.data ?? []) as UnitMemberRow[]).map((m) => ({
          ...m,
          membership_status: 'approved',
        }))
      );
    } else if (!primaryMem.error) {
      setMemberRows((primaryMem.data ?? []) as UnitMemberRow[]);
    }

    // Load recent unit updates/posts
    const primaryUpd = await supabase
      .from('unit_updates')
      .select('id,unit_id,kind,title,body,media_url,media_type,created_by_name,created_at')
      .order('created_at', { ascending: false })
      .limit(30);
    if (primaryUpd.error && /column|does not exist|schema cache/i.test(primaryUpd.error.message)) {
      schemaOk = false;
      const fallbackUpd = await supabase
        .from('unit_updates')
        .select('id,unit_id,kind,title,body,media_url,created_at')
        .order('created_at', { ascending: false })
        .limit(30);
      setRecentUpdates((fallbackUpd.data ?? []) as UnitUpdateRow[]);
    } else if (!primaryUpd.error) {
      setRecentUpdates((primaryUpd.data ?? []) as UnitUpdateRow[]);
    }

    setHasApprovalSchema(schemaOk);
  }, []);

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
        if (!hasExcoPermission(ctx.profile, 'manage_units') && !ctx.isCentralAdmin) {
          setNotice('Unit management permission (`manage_units`) or central administrator access is required.');
          return;
        }
        setProfile(ctx.profile);
        setAllowed(true);
        await loadUnits();
      } finally {
        setLoading(false);
      }
    })();
  }, [loadUnits]);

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

  async function verifySync() {
    setCheckingSync(true);
    try {
      await loadUnits();
      notifyFCN('Checked unit approval and media posting tables.', 'info', 'Sync check complete');
    } finally {
      setCheckingSync(false);
    }
  }

  function startEdit(unit: FcnUnit) {
    setEditingUnit(unit);
    setName(unit.name);
    setTagline(unit.tagline ?? '');
    setDescription(unit.description);
    setObjectivesText(Array.isArray(unit.objectives) ? unit.objectives.join('\n') : '');
    setCoordinatorName(unit.coordinator_name ?? '');
    setSchedule(unit.meeting_schedule ?? '');
  }

  function resetUnitForm() {
    setEditingUnit(null);
    setName('');
    setTagline('');
    setDescription('');
    setObjectivesText('');
    setCoordinatorName('');
    setSchedule('');
  }

  async function saveUnit(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !profile || !name.trim() || !description.trim()) return;
    setBusy(true);
    const objectives = objectivesText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    if (editingUnit) {
      const { error } = await supabase
        .from('fcn_units')
        .update({
          name: name.trim(),
          tagline: tagline.trim() || null,
          description: description.trim(),
          objectives,
          coordinator_name: coordinatorName.trim() || null,
          meeting_schedule: schedule.trim() || null,
        })
        .eq('id', editingUnit.id);
      if (error) {
        notifyFCN(error.message, 'error', 'Unit not updated');
      } else {
        await logExcoAudit(profile, 'updated_unit', 'fcn_unit', editingUnit.id, { name: name.trim() });
        notifyFCN('Unit details updated.', 'success', 'Unit saved');
        resetUnitForm();
        await loadUnits();
      }
    } else {
      const slug = slugify(name);
      const { error } = await supabase.from('fcn_units').insert({
        slug,
        name: name.trim(),
        tagline: tagline.trim() || null,
        description: description.trim(),
        objectives,
        coordinator_name: coordinatorName.trim() || null,
        meeting_schedule: schedule.trim() || null,
        status: 'active',
        sort_order: units.length + 1,
      });
      if (error) {
        notifyFCN(error.message, 'error', 'Unit not created');
      } else {
        await logExcoAudit(profile, 'created_unit', 'fcn_unit', slug, { name: name.trim() });
        notifyFCN('New fellowship unit created.', 'success', 'Unit created');
        resetUnitForm();
        await loadUnits();
      }
    }
    setBusy(false);
  }

  async function toggleStatus(unit: FcnUnit) {
    if (!supabase || !profile) return;
    const next = unit.status === 'active' ? 'archived' : 'active';
    const { error } = await supabase.from('fcn_units').update({ status: next }).eq('id', unit.id);
    if (error) notifyFCN(error.message, 'error', 'Status not changed');
    else {
      await logExcoAudit(profile, 'toggled_unit_status', 'fcn_unit', unit.id, { status: next });
      notifyFCN(`${unit.name} is now ${next}.`, 'success', 'Unit status updated');
      await loadUnits();
    }
  }

  async function reviewJoinRequest(row: UnitMemberRow, nextStatus: 'approved' | 'rejected') {
    if (!supabase || !profile) return;
    setBusy(true);
    try {
      const { error } = await supabase
        .from('unit_members')
        .update({
          membership_status: nextStatus,
          reviewed_by: profile.id,
          reviewed_at: new Date().toISOString(),
        })
        .eq('id', row.id);
      if (error) throw error;
      await logExcoAudit(profile, `unit_request_${nextStatus}`, 'unit_member', row.id, {
        unit_id: row.unit_id,
        member_id: row.member_id,
        member_name: row.member_name,
      });
      notifyFCN(
        nextStatus === 'approved'
          ? `${row.member_name} is now an approved member and can post in the unit.`
          : `${row.member_name}'s join request was declined.`,
        nextStatus === 'approved' ? 'success' : 'info',
        nextStatus === 'approved' ? 'Member approved' : 'Request declined'
      );
      await loadUnits();
    } catch (err) {
      notifyFCN(err instanceof Error ? err.message : 'Could not review request.', 'error', 'Review failed');
    } finally {
      setBusy(false);
    }
  }

  async function updateUnitMemberRole(row: UnitMemberRow, nextRole: string) {
    if (!supabase || !profile) return;
    setBusy(true);
    try {
      const { error } = await supabase.from('unit_members').update({ unit_role: nextRole }).eq('id', row.id);
      if (error) throw error;
      await logExcoAudit(profile, 'updated_unit_member_role', 'unit_member', row.id, { role: nextRole });
      notifyFCN(`${row.member_name}'s unit role set to ${nextRole}.`, 'success', 'Role updated');
      await loadUnits();
    } catch (err) {
      notifyFCN(err instanceof Error ? err.message : 'Could not change unit role.', 'error', 'Update failed');
    } finally {
      setBusy(false);
    }
  }

  async function removeUnitMember(row: UnitMemberRow) {
    if (!supabase || !profile) return;
    setBusy(true);
    try {
      const { error } = await supabase.from('unit_members').delete().eq('id', row.id);
      if (error) throw error;
      await logExcoAudit(profile, 'removed_unit_member', 'unit_member', row.id, { member_name: row.member_name });
      setConfirmRemoveMemberId(null);
      notifyFCN(`${row.member_name} removed from unit.`, 'info', 'Member removed');
      await loadUnits();
    } catch (err) {
      notifyFCN(err instanceof Error ? err.message : 'Could not remove member.', 'error', 'Remove failed');
    } finally {
      setBusy(false);
    }
  }

  async function postUnitUpdate(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !profile || !targetUnitId || !updateTitle.trim()) return;
    const cleanLink = updateMediaUrl.trim() ? safeExternalHttpUrl(updateMediaUrl.trim()) : null;
    if (updateMediaUrl.trim() && !cleanLink) {
      notifyFCN('Enter a valid https:// or http:// link.', 'error', 'Invalid URL');
      return;
    }

    setBusy(true);
    setUploadPct(null);
    try {
      let mediaUrl: string | null = cleanLink;
      let mediaType: 'image' | 'video' | 'link' | null = cleanLink ? 'link' : null;

      if (updateFile) {
        const optimized = await optimizeMediaForUpload(updateFile);
        const { data: sign, error: signErr } = await supabase.functions.invoke('cloudinary-upload-signature', {
          body: { category: 'community-posts', mime_type: optimized.type, file_size_bytes: optimized.size },
        });
        if (signErr || !sign?.signature) {
          throw new Error(sign?.error ?? signErr?.message ?? 'Media upload signing failed.');
        }
        const asset = await uploadCloudinaryFile(optimized, sign, (pct) => setUploadPct(pct));
        mediaUrl = asset.secure_url;
        mediaType = optimized.type.startsWith('video/') || asset.resource_type === 'video' ? 'video' : 'image';
      }

      const kindToInsert = hasApprovalSchema
        ? updateKind
        : updateKind === 'post'
          ? mediaUrl
            ? 'media'
            : 'activity'
          : updateKind;

      const payload: Record<string, unknown> = {
        unit_id: targetUnitId,
        kind: kindToInsert,
        title: updateTitle.trim(),
        body: updateBody.trim() || null,
        media_url: mediaUrl,
        created_by: profile.id,
      };
      if (hasApprovalSchema) {
        payload.created_by_name = profile.display_name;
        payload.media_type = mediaType;
      }

      const { error } = await supabase.from('unit_updates').insert(payload);
      if (error) throw error;

      await logExcoAudit(profile, 'posted_unit_update', 'unit_update', targetUnitId, {
        title: updateTitle.trim(),
        kind: kindToInsert,
      });
      notifyFCN('Unit post published to the unit page.', 'success', 'Unit update posted');
      setUpdateTitle('');
      setUpdateBody('');
      setUpdateMediaUrl('');
      setUpdateFile(null);
      await loadUnits();
    } catch (err) {
      notifyFCN(err instanceof Error ? err.message : 'Update not posted.', 'error', 'Post failed');
    } finally {
      setBusy(false);
      setUploadPct(null);
    }
  }

  async function deleteUnitUpdate(id: string) {
    if (!supabase || !profile) return;
    setBusy(true);
    try {
      const { error } = await supabase.from('unit_updates').delete().eq('id', id);
      if (error) throw error;
      await logExcoAudit(profile, 'deleted_unit_update', 'unit_update', id);
      setConfirmDeleteUpdateId(null);
      notifyFCN('Unit post deleted.', 'info', 'Post removed');
      await loadUnits();
    } catch (err) {
      notifyFCN(err instanceof Error ? err.message : 'Could not delete post.', 'error', 'Delete failed');
    } finally {
      setBusy(false);
    }
  }

  const unitNameMap = useMemo(() => {
    const map: Record<string, { name: string; slug: string }> = {};
    units.forEach((u) => {
      map[u.id] = { name: u.name, slug: u.slug };
    });
    return map;
  }, [units]);

  const counts = useMemo(() => {
    const pending = memberRows.filter((m) => (m.membership_status ?? 'approved') === 'pending').length;
    const approved = memberRows.filter((m) => (m.membership_status ?? 'approved') === 'approved').length;
    const rejected = memberRows.filter((m) => (m.membership_status ?? 'approved') === 'rejected').length;
    return { pending, approved, rejected };
  }, [memberRows]);

  const filteredRequests = useMemo(() => {
    return memberRows.filter((m) => {
      const st = m.membership_status ?? 'approved';
      const matchesTab = st === requestTab;
      const matchesUnit = unitFilter === 'all' || m.unit_id === unitFilter;
      return matchesTab && matchesUnit;
    });
  }, [memberRows, requestTab, unitFilter]);

  return (
    <main className="member-page">
      <header className="topbar">
        <Link href="/exco" className="brand">
          <span className="brand-mark">FCN</span>
          <span>
            <b>FCN Unimaid</b>
            <small>EXCO · Units &amp; Departments</small>
          </span>
        </Link>
        <div style={{ display: 'flex', gap: 10 }}>
          <Link href="/units" className="text-link">
            Public units ↗
          </Link>
          <Link href="/exco" className="text-link">
            ← EXCO Portal
          </Link>
        </div>
      </header>

      <section className="member-heading">
        <span className="eyebrow">Units &amp; departments administration</span>
        <h1>
          Manage fellowship <em>units.</em>
        </h1>
        <p>
          Approve member join requests so approved members can publish written posts, photos, and videos inside their units,
          manage unit coordinators, and post unit activities.
        </p>
      </section>

      {loading ? (
        <SkeletonSectionRows count={4} />
      ) : (
        allowed && (
          <>
            {!hasApprovalSchema && (
              <section className="fcn-sql-sync-card" aria-label="Unit approval database sync">
                <div className="fcn-sql-sync-head">
                  <div>
                    <strong style={{ fontSize: 14, color: 'var(--fcn-ink)', display: 'block' }}>
                      Sync Unit Join Approvals &amp; Media Posts
                    </strong>
                    <span style={{ fontSize: 12, color: 'var(--fcn-muted)' }}>
                      Run the latest SQL sync once in your Supabase SQL Editor to enable join request approvals and member photo/video posting inside units.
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
                    <button
                      type="button"
                      className="primary-btn"
                      disabled={checkingSync}
                      onClick={() => void verifySync()}
                      style={{ minHeight: 40, padding: '8px 16px' }}
                    >
                      <RefreshCw size={14} /> {checkingSync ? 'Checking…' : 'Verify Sync'}
                    </button>
                  </div>
                </div>
                {showSyncSql && <pre className="fcn-sql-pre">{FCN_SUPABASE_SYNC_SQL}</pre>}
              </section>
            )}

            <SectionHeader title="Unit membership requests & members" />
            <div className="fcn-filter-pills" role="tablist" aria-label="Filter unit membership requests">
              <button
                type="button"
                className={`fcn-chip ${requestTab === 'pending' ? 'active' : ''}`}
                onClick={() => setRequestTab('pending')}
              >
                <Clock size={13} /> Pending ({counts.pending})
              </button>
              <button
                type="button"
                className={`fcn-chip ${requestTab === 'approved' ? 'active' : ''}`}
                onClick={() => setRequestTab('approved')}
              >
                <CheckCircle2 size={13} /> Approved members ({counts.approved})
              </button>
              <button
                type="button"
                className={`fcn-chip ${requestTab === 'rejected' ? 'active' : ''}`}
                onClick={() => setRequestTab('rejected')}
              >
                <XCircle size={13} /> Declined ({counts.rejected})
              </button>
            </div>

            <div className="admin-form-pair" style={{ marginBottom: 14 }}>
              <label>
                Filter by unit
                <select value={unitFilter} onChange={(e) => setUnitFilter(e.target.value)}>
                  <option value="all">All units</option>
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="admin-content-list" style={{ marginBottom: 28 }}>
              {filteredRequests.map((m) => {
                const uInfo = unitNameMap[m.unit_id];
                const isConfirmingRemove = confirmRemoveMemberId === m.id;
                return (
                  <article key={m.id}>
                    <div style={{ flex: '1 1 240px' }}>
                      <span className="fcn-status-badge">
                        <Users size={12} /> {uInfo?.name ?? 'Fellowship Unit'} · {(m.membership_status ?? 'approved').toUpperCase()}
                      </span>
                      <div style={{ marginTop: 8 }}>
                        <button type="button" className="fcn-clickable-name" onClick={() => setActiveMemberId(m.member_id)}>
                          <b style={{ fontSize: 15 }}>{m.member_name}</b>
                        </button>
                      </div>
                      {m.request_note && <p style={{ marginTop: 4 }}>Note: “{m.request_note}”</p>}
                      <p style={{ marginTop: 4 }}>
                        Role: {m.unit_role} · Requested {new Date(m.joined_at).toLocaleDateString()}
                      </p>
                    </div>

                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                      <button type="button" className="text-link" onClick={() => setActiveMemberId(m.member_id)}>
                        <UserRound size={14} style={{ marginRight: 4 }} /> Profile
                      </button>

                      {requestTab === 'pending' && (
                        <>
                          <button
                            type="button"
                            className="primary-btn"
                            disabled={busy}
                            style={{ minHeight: 40, padding: '8px 16px' }}
                            onClick={() => void reviewJoinRequest(m, 'approved')}
                          >
                            <CheckCircle2 size={15} /> Approve
                          </button>
                          <button
                            type="button"
                            className="text-link"
                            disabled={busy}
                            onClick={() => void reviewJoinRequest(m, 'rejected')}
                          >
                            Decline
                          </button>
                        </>
                      )}

                      {requestTab === 'approved' && (
                        <>
                          <label className="admin-status-control">
                            Unit role
                            <select
                              value={m.unit_role}
                              disabled={busy}
                              onChange={(e) => void updateUnitMemberRole(m, e.target.value)}
                            >
                              <option value="member">Member</option>
                              <option value="assistant">Assistant coordinator</option>
                              <option value="secretary">Unit secretary</option>
                              <option value="coordinator">Coordinator</option>
                            </select>
                          </label>
                          {isConfirmingRemove ? (
                            <span className="fcn-confirm-inline">
                              <button
                                type="button"
                                className="fcn-danger-btn"
                                disabled={busy}
                                onClick={() => void removeUnitMember(m)}
                              >
                                Confirm remove
                              </button>
                              <button type="button" className="text-link" onClick={() => setConfirmRemoveMemberId(null)}>
                                Cancel
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              className="text-link"
                              disabled={busy}
                              onClick={() => setConfirmRemoveMemberId(m.id)}
                            >
                              Remove
                            </button>
                          )}
                        </>
                      )}

                      {requestTab === 'rejected' && (
                        <button
                          type="button"
                          className="primary-btn"
                          disabled={busy}
                          style={{ minHeight: 40, padding: '8px 16px' }}
                          onClick={() => void reviewJoinRequest(m, 'approved')}
                        >
                          <CheckCircle2 size={15} /> Approve now
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}

              {filteredRequests.length === 0 && (
                <div className="empty-state">
                  <h2>No {requestTab} requests</h2>
                  <p>
                    {requestTab === 'pending'
                      ? 'New unit join requests from members will appear here for your approval.'
                      : `No ${requestTab} unit memberships match the selected unit filter.`}
                  </p>
                </div>
              )}
            </div>

            <form className="admin-content-form" onSubmit={(e) => void saveUnit(e)}>
              <span className="eyebrow">{editingUnit ? `Editing ${editingUnit.name}` : 'Add new fellowship unit'}</span>
              <div className="admin-form-pair">
                <label>
                  Unit name
                  <input value={name} onChange={(e) => setName(e.target.value)} required placeholder="e.g. Media & Technical Unit" />
                </label>
                <label>
                  Coordinator name
                  <input value={coordinatorName} onChange={(e) => setCoordinatorName(e.target.value)} placeholder="e.g. Bro. Samuel Danladi" />
                </label>
              </div>
              <div className="admin-form-pair">
                <label>
                  Tagline
                  <input value={tagline} onChange={(e) => setTagline(e.target.value)} placeholder="Short ministry summary" />
                </label>
                <label>
                  Meeting schedule
                  <input value={schedule} onChange={(e) => setSchedule(e.target.value)} placeholder="e.g. Thursdays · 5:00 PM" />
                </label>
              </div>
              <label>
                Unit description
                <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} required placeholder="Describe the unit's mission and service areas…" />
              </label>
              <label>
                Objectives (one per line)
                <textarea value={objectivesText} onChange={(e) => setObjectivesText(e.target.value)} rows={4} placeholder="Objective 1&#10;Objective 2" />
              </label>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button className="primary-btn" disabled={busy}>
                  <PlusCircle size={16} /> {busy ? 'Saving…' : editingUnit ? 'Save unit changes' : 'Create fellowship unit'}
                </button>
                {editingUnit && (
                  <button type="button" className="text-link" onClick={resetUnitForm}>
                    Cancel edit
                  </button>
                )}
              </div>
            </form>

            <SectionHeader title="Publish unit post, announcement, or media" />
            <form className="admin-content-form" onSubmit={(e) => void postUnitUpdate(e)}>
              <div className="admin-form-pair">
                <label>
                  Target unit
                  <select value={targetUnitId} onChange={(e) => setTargetUnitId(e.target.value)} required>
                    {units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Update type
                  <select value={updateKind} onChange={(e) => setUpdateKind(e.target.value as typeof updateKind)}>
                    <option value="announcement">Announcement</option>
                    <option value="activity">Activity / Outreach</option>
                    <option value="post">Unit Post</option>
                    <option value="resource">Unit Resource</option>
                    <option value="media">Media</option>
                  </select>
                </label>
              </div>
              <label>
                Title
                <input value={updateTitle} onChange={(e) => setUpdateTitle(e.target.value)} required placeholder="e.g. Ward Evangelism Schedule — This Wednesday" />
              </label>
              <label>
                Details
                <textarea value={updateBody} onChange={(e) => setUpdateBody(e.target.value)} rows={3} placeholder="Share venue, preparation notes, or unit update details…" />
              </label>
              <div className="admin-form-pair">
                <label>
                  Attach image or video (optional)
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
                    onChange={(e) => setUpdateFile(e.target.files?.[0] ?? null)}
                  />
                </label>
                <label>
                  Or external link URL (optional)
                  <input value={updateMediaUrl} onChange={(e) => setUpdateMediaUrl(e.target.value)} type="url" placeholder="https://..." />
                </label>
              </div>
              {updateFile && (
                <p className="file-meta">
                  <Film size={14} style={{ marginRight: 5 }} /> Selected media: {updateFile.name} ({(updateFile.size / 1024 / 1024).toFixed(1)} MB)
                </p>
              )}
              {uploadPct !== null && (
                <div className="upload-progress">
                  <span>Uploading media… {uploadPct}%</span>
                  <progress value={uploadPct} max={100} />
                </div>
              )}
              <button className="primary-btn" disabled={busy}>
                Publish unit post →
              </button>
            </form>

            <SectionHeader title="Recent unit posts & updates" />
            <div className="admin-content-list" style={{ marginBottom: 26 }}>
              {recentUpdates.map((u) => {
                const uInfo = unitNameMap[u.unit_id];
                const isConfirmDel = confirmDeleteUpdateId === u.id;
                const safeMedia = safeExternalHttpUrl(u.media_url);
                return (
                  <article key={u.id}>
                    <div>
                      <span className="fcn-status-badge">
                        {uInfo?.name ?? 'Unit'} · {u.kind.toUpperCase()} {u.created_by_name ? `· ${u.created_by_name}` : ''}
                      </span>
                      <h3>{u.title}</h3>
                      {u.body && <p>{u.body}</p>}
                      <p style={{ marginTop: 4 }}>
                        {new Date(u.created_at).toLocaleDateString()}
                        {safeMedia ? ` · ${isVideoMediaUrl(safeMedia) || u.media_type === 'video' ? 'Video attached' : 'Media/Link attached'}` : ''}
                      </p>
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {uInfo?.slug && (
                        <Link href={`/units/${uInfo.slug}`} className="text-link">
                          View in unit ↗
                        </Link>
                      )}
                      {isConfirmDel ? (
                        <span className="fcn-confirm-inline">
                          <button type="button" className="fcn-danger-btn" disabled={busy} onClick={() => void deleteUnitUpdate(u.id)}>
                            Confirm delete
                          </button>
                          <button type="button" className="text-link" onClick={() => setConfirmDeleteUpdateId(null)}>
                            Cancel
                          </button>
                        </span>
                      ) : (
                        <button type="button" className="text-link" onClick={() => setConfirmDeleteUpdateId(u.id)}>
                          <Trash2 size={14} style={{ marginRight: 4 }} /> Delete
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
              {recentUpdates.length === 0 && (
                <div className="empty-state">
                  <h2>No unit posts yet</h2>
                  <p>Posts published by approved unit members and coordinators will appear here.</p>
                </div>
              )}
            </div>

            <SectionHeader title="Existing units" />
            <div className="admin-content-list">
              {units.map((u) => (
                <article key={u.id}>
                  <div>
                    <span className="fcn-status-badge">
                      <Layers size={12} /> {u.status.charAt(0).toUpperCase() + u.status.slice(1)} · {u.coordinator_name || 'Coordinator TBD'}
                    </span>
                    <h3>{u.name}</h3>
                    <p>{u.description}</p>
                    {u.meeting_schedule && <p style={{ fontWeight: 700 }}>{u.meeting_schedule}</p>}
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <Link href={`/units/${u.slug}`} className="text-link">
                      Open page ↗
                    </Link>
                    <button type="button" className="text-link" onClick={() => startEdit(u)}>
                      Edit
                    </button>
                    <button type="button" className="text-link" onClick={() => void toggleStatus(u)}>
                      {u.status === 'active' ? 'Archive' : 'Activate'}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </>
        )
      )}

      {!loading && notice && <p className="dash-status">{notice}</p>}
      <MemberProfileModal memberId={activeMemberId} currentUserId={profile?.id} onClose={() => setActiveMemberId(null)} />
      <FloatingTabBar active="profile" />
    </main>
  );
}
