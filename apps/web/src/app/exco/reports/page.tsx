'use client';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Download, FileText, Lock, Pencil, Trash2, Upload } from 'lucide-react';
import { FloatingTabBar, SectionHeader } from '@/components/fcn-ui';
import { SkeletonSectionRows } from '@/components/fcn-skeleton';
import { notifyFCN } from '@/components/fcn-toast';
import { supabase } from '@/lib/supabase';
import { getExcoContext, hasExcoPermission, logExcoAudit, type ExcoProfile } from '@/lib/exco-auth';
import { DEFAULT_SESSIONS, EXCO_OFFICES, REPORT_TYPES } from '@/lib/fcn-data';
import { uploadCloudinaryFile } from '@/lib/cloudinary-upload';
import { safeExternalHttpUrl } from '@/lib/fcn-contact';

type ExcoReport = {
  id: string;
  title: string;
  academic_session: string;
  semester: string;
  office_or_unit: string;
  report_type: string;
  summary: string | null;
  file_url: string | null;
  file_name: string | null;
  mime_type: string | null;
  cloudinary_delivery_type: string | null;
  approval_status: string;
  submitted_by?: string | null;
  submitted_by_name: string;
  submitted_at: string;
};

export default function ExcoReportsPage() {
  const [profile, setProfile] = useState<ExcoProfile | null>(null);
  const [isCentralAdmin, setIsCentralAdmin] = useState(false);
  const [allowed, setAllowed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [listLoading, setListLoading] = useState(false);
  const [notice, setNotice] = useState('');
  const [reports, setReports] = useState<ExcoReport[]>([]);
  const [sessions, setSessions] = useState<string[]>(DEFAULT_SESSIONS);

  // Submission form
  const [title, setTitle] = useState('');
  const [academicSession, setAcademicSession] = useState(DEFAULT_SESSIONS[0]);
  const [semester, setSemester] = useState<'First Semester' | 'Second Semester' | 'Full Session'>('First Semester');
  const [officeOrUnit, setOfficeOrUnit] = useState<string>(EXCO_OFFICES[0]);
  const [reportType, setReportType] = useState<string>('executive_report');
  const [summary, setSummary] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  // Inline edit & delete confirmation
  const [editingReportId, setEditingReportId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editSession, setEditSession] = useState(DEFAULT_SESSIONS[0]);
  const [editSemester, setEditSemester] = useState<'First Semester' | 'Second Semester' | 'Full Session'>('First Semester');
  const [editOffice, setEditOffice] = useState<string>(EXCO_OFFICES[0]);
  const [editType, setEditType] = useState<string>('executive_report');
  const [editSummary, setEditSummary] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Filters
  const [filterSession, setFilterSession] = useState('all');
  const [filterSemester, setFilterSemester] = useState('all');
  const [filterType, setFilterType] = useState('all');
  const [filterOffice, setFilterOffice] = useState('all');
  const [search, setSearch] = useState('');

  async function loadReports() {
    if (!supabase) return;
    setListLoading(true);
    try {
      const [repRes, sessRes] = await Promise.all([
        supabase.from('exco_reports').select('*').order('submitted_at', { ascending: false }).limit(200),
        supabase.from('academic_sessions').select('session_label').order('session_label', { ascending: false }),
      ]);
      if (sessRes.data && sessRes.data.length > 0) {
        setSessions((sessRes.data as { session_label: string }[]).map((s) => s.session_label));
      }
      if (repRes.error) {
        setNotice('EXCO reports will appear here as soon as your Supabase EXCO sync script is run.');
        setReports([]);
      } else {
        setReports((repRes.data ?? []) as ExcoReport[]);
        setNotice('');
      }
    } finally {
      setListLoading(false);
    }
  }

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const t = params.get('type');
      if (t && REPORT_TYPES.some((r) => r.value === t)) {
        setReportType(t);
        setFilterType(t);
      }
      const view = params.get('view');
      if (view === 'semester') {
        setFilterSemester('First Semester');
      }
    }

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
        if (ctx.profile.exco_office && EXCO_OFFICES.includes(ctx.profile.exco_office as (typeof EXCO_OFFICES)[number])) {
          setOfficeOrUnit(ctx.profile.exco_office);
        }
        setAllowed(true);
        setLoading(false);
        await loadReports();
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const canUpload =
    profile &&
    (isCentralAdmin || hasExcoPermission(profile, 'upload_reports') || hasExcoPermission(profile, 'manage_financial_documents'));
  const canEditAny = profile && (isCentralAdmin || hasExcoPermission(profile, 'edit_reports'));
  const canApprove = profile && (isCentralAdmin || hasExcoPermission(profile, 'approve_submissions'));
  const canFinance = profile && (isCentralAdmin || hasExcoPermission(profile, 'manage_financial_documents'));

  async function submitReport(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase || !profile || !canUpload || !title.trim()) return;
    if (reportType === 'financial_report' && !canFinance) {
      notifyFCN('Financial document permission is required to upload financial statements.', 'error', 'Permission required');
      return;
    }
    setBusy(true);
    try {
      let fileUrl: string | null = null;
      let fileName: string | null = null;
      let mimeType: string | null = null;
      let fileSize: number | null = null;
      let assetId: string | null = null;
      let publicId: string | null = null;
      let resourceType: string | null = null;
      let deliveryType: string | null = null;

      if (file) {
        const { data: sign, error: signErr } = await supabase.functions.invoke('cloudinary-upload-signature', {
          body: { category: 'admin-records', mime_type: file.type || 'application/pdf', file_size_bytes: file.size },
        });
        if (signErr || !sign?.signature) {
          throw new Error(sign?.error ?? signErr?.message ?? 'Document upload signature failed.');
        }
        const asset = await uploadCloudinaryFile(file, sign);
        fileUrl = asset.secure_url;
        fileName = file.name;
        mimeType = file.type || 'application/octet-stream';
        fileSize = file.size;
        assetId = asset.asset_id;
        publicId = asset.public_id;
        resourceType = asset.resource_type;
        deliveryType = asset.type;
      }

      const { data: inserted, error } = await supabase
        .from('exco_reports')
        .insert({
          title: title.trim(),
          academic_session: academicSession,
          semester,
          office_or_unit: officeOrUnit,
          report_type: reportType,
          summary: summary.trim() || null,
          file_url: fileUrl,
          file_name: fileName,
          mime_type: mimeType,
          file_size_bytes: fileSize,
          cloudinary_asset_id: assetId,
          cloudinary_public_id: publicId,
          cloudinary_resource_type: resourceType,
          cloudinary_delivery_type: deliveryType,
          approval_status: 'submitted',
          submitted_by: profile.id,
          submitted_by_name: profile.display_name,
        })
        .select('id')
        .single();

      if (error) throw new Error(error.message);

      await logExcoAudit(profile, 'submitted_exco_report', 'exco_report', inserted?.id, {
        title: title.trim(),
        session: academicSession,
        semester,
        office: officeOrUnit,
        type: reportType,
      });

      notifyFCN('Report archived and categorized under ' + academicSession + ' · ' + semester + '.', 'success', 'Report submitted');
      setTitle('');
      setSummary('');
      setFile(null);
      e.currentTarget.reset();
      await loadReports();
    } catch (err) {
      notifyFCN(err instanceof Error ? err.message : 'Report submission failed.', 'error', 'Not submitted');
    }
    setBusy(false);
  }

  function startEditReport(r: ExcoReport) {
    setEditingReportId(r.id);
    setEditTitle(r.title);
    setEditSession(r.academic_session);
    setEditSemester(r.semester as typeof editSemester);
    setEditOffice(r.office_or_unit);
    setEditType(r.report_type);
    setEditSummary(r.summary ?? '');
  }

  async function saveEditedReport(id: string) {
    if (!supabase || !profile || !editTitle.trim()) return;
    setBusy(true);
    const { error } = await supabase
      .from('exco_reports')
      .update({
        title: editTitle.trim(),
        academic_session: editSession,
        semester: editSemester,
        office_or_unit: editOffice,
        report_type: editType,
        summary: editSummary.trim() || null,
      })
      .eq('id', id);

    if (error) {
      notifyFCN(error.message, 'error', 'Report not updated');
    } else {
      await logExcoAudit(profile, 'edited_exco_report', 'exco_report', id, { title: editTitle.trim() });
      setReports((rows) =>
        rows.map((r) =>
          r.id === id
            ? {
                ...r,
                title: editTitle.trim(),
                academic_session: editSession,
                semester: editSemester,
                office_or_unit: editOffice,
                report_type: editType,
                summary: editSummary.trim() || null,
              }
            : r
        )
      );
      setEditingReportId(null);
      notifyFCN('Report updated successfully.', 'success', 'Report saved');
    }
    setBusy(false);
  }

  async function deleteReport(id: string) {
    if (!supabase || !profile) return;
    setBusy(true);
    const { error } = await supabase.from('exco_reports').delete().eq('id', id);
    if (error) {
      notifyFCN(error.message, 'error', 'Delete failed');
    } else {
      await logExcoAudit(profile, 'deleted_exco_report', 'exco_report', id);
      setReports((rows) => rows.filter((r) => r.id !== id));
      setConfirmDeleteId(null);
      notifyFCN('Report removed from records.', 'success', 'Report deleted');
    }
    setBusy(false);
  }

  async function updateApproval(report: ExcoReport, status: string) {
    if (!supabase || !profile || !canApprove) return;
    const { error } = await supabase
      .from('exco_reports')
      .update({
        approval_status: status,
        approved_by: status === 'approved' ? profile.id : null,
      })
      .eq('id', report.id);
    if (error) {
      notifyFCN(error.message, 'error', 'Status update failed');
    } else {
      await logExcoAudit(profile, 'updated_report_status', 'exco_report', report.id, { status });
      setReports((rows) => rows.map((r) => (r.id === report.id ? { ...r, approval_status: status } : r)));
      notifyFCN(`Report marked as ${status}.`, 'success', 'Status saved');
    }
  }

  async function openReportFile(report: ExcoReport) {
    if (!supabase) return;
    if (report.cloudinary_delivery_type === 'authenticated' || report.cloudinary_delivery_type === 'private') {
      const { data, error } = await supabase.functions.invoke('fcn-private-file-link', {
        body: { table: 'exco_reports', id: report.id },
      });
      if (!error && data?.url) {
        window.location.assign(data.url);
        return;
      }
      notifyFCN(data?.error ?? error?.message ?? 'Deploy the updated fcn-private-file-link function to download private EXCO documents.', 'error', 'Download error');
      return;
    }
    const safeUrl = safeExternalHttpUrl(report.file_url);
    if (safeUrl) {
      window.location.assign(safeUrl);
    }
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reports.filter((r) => {
      if (filterSession !== 'all' && r.academic_session !== filterSession) return false;
      if (filterSemester !== 'all' && r.semester !== filterSemester) return false;
      if (filterType !== 'all' && r.report_type !== filterType) return false;
      if (filterOffice !== 'all' && r.office_or_unit !== filterOffice) return false;
      if (!q) return true;
      return [r.title, r.summary ?? '', r.office_or_unit, r.submitted_by_name, r.academic_session].join(' ').toLowerCase().includes(q);
    });
  }, [reports, filterSession, filterSemester, filterType, filterOffice, search]);

  return (
    <main className="member-page">
      <header className="topbar">
        <Link href="/exco" className="brand">
          <span className="brand-mark">FCN</span>
          <span>
            <b>FCN Unimaid</b>
            <small>EXCO · Reports &amp; Records</small>
          </span>
        </Link>
        <div style={{ display: 'flex', gap: 10 }}>
          <Link href="/archives" className="text-link">
            Session Folders ↗
          </Link>
          <Link href="/exco" className="text-link">
            ← EXCO Portal
          </Link>
        </div>
      </header>

      <section className="member-heading">
        <span className="eyebrow">EXECUTIVE REPORT SUBMISSION &amp; PRESERVATION</span>
        <h1>
          EXCO &amp; unit <em>reports.</em>
        </h1>
        <p>Submit, categorize, approve, and permanently preserve reports by academic session, semester, office, and report type.</p>
      </section>

      {loading ? (
        <SkeletonSectionRows count={4} />
      ) : allowed && (
        <>
          {canUpload ? (
            <form className="admin-content-form" onSubmit={submitReport}>
              <span className="eyebrow">SUBMIT NEW REPORT / OFFICIAL RECORD</span>
              <div className="admin-form-pair">
                <label>
                  Report title
                  <input value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="e.g. First Semester Prayer Unit Activity Report" />
                </label>
                <label>
                  Report type
                  <select value={reportType} onChange={(e) => setReportType(e.target.value)}>
                    {REPORT_TYPES.map((rt) => (
                      <option key={rt.value} value={rt.value}>
                        {rt.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="admin-form-pair">
                <label>
                  Academic session
                  <select value={academicSession} onChange={(e) => setAcademicSession(e.target.value)}>
                    {sessions.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Semester
                  <select value={semester} onChange={(e) => setSemester(e.target.value as typeof semester)}>
                    <option value="First Semester">First Semester</option>
                    <option value="Second Semester">Second Semester</option>
                    <option value="Full Session">Full Session</option>
                  </select>
                </label>
              </div>
              <label>
                Office or Unit submitting
                <select value={officeOrUnit} onChange={(e) => setOfficeOrUnit(e.target.value)}>
                  {EXCO_OFFICES.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Executive summary / key highlights
                <textarea value={summary} onChange={(e) => setSummary(e.target.value)} rows={4} placeholder="Summary of activities, figures, resolutions, or recommendations…" />
              </label>
              <label>
                Attach PDF, Word, Excel, or document (optional)
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
              </label>
              {file && (
                <p className="file-meta">
                  {file.name} · {(file.size / 1024 / 1024).toFixed(2)} MB
                </p>
              )}
              <button className="primary-btn" disabled={busy}>
                <Upload size={16} /> {busy ? 'Submitting report…' : 'Submit & archive report →'}
              </button>
            </form>
          ) : (
            <div className="fcn-security-note" style={{ marginBottom: 20 }}>
              <Lock size={16} />
              <span>Your account has read-only report access. Contact the Central Administrator to enable report upload permission.</span>
            </div>
          )}

          <SectionHeader title="Archived & submitted reports" />
          <div className="admin-content-form" style={{ marginBottom: 16 }}>
            <div className="admin-form-pair">
              <label>
                Search reports
                <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search title, office, author…" />
              </label>
              <label>
                Academic session
                <select value={filterSession} onChange={(e) => setFilterSession(e.target.value)}>
                  <option value="all">All sessions</option>
                  {sessions.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="admin-form-pair">
              <label>
                Semester
                <select value={filterSemester} onChange={(e) => setFilterSemester(e.target.value)}>
                  <option value="all">All semesters</option>
                  <option value="First Semester">First Semester</option>
                  <option value="Second Semester">Second Semester</option>
                  <option value="Full Session">Full Session</option>
                </select>
              </label>
              <label>
                Report type
                <select value={filterType} onChange={(e) => setFilterType(e.target.value)}>
                  <option value="all">All report types</option>
                  {REPORT_TYPES.map((rt) => (
                    <option key={rt.value} value={rt.value}>
                      {rt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              Office / Unit
              <select value={filterOffice} onChange={(e) => setFilterOffice(e.target.value)}>
                <option value="all">All offices &amp; units</option>
                {EXCO_OFFICES.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {listLoading ? (
            <SkeletonSectionRows count={3} />
          ) : (
            <div className="admin-content-list">
              {filtered.map((r) => {
                const canEditThis = Boolean(canEditAny || (r.submitted_by && r.submitted_by === profile?.id));
                const canDeleteThis = Boolean(
                  isCentralAdmin ||
                    canEditAny ||
                    (r.submitted_by && r.submitted_by === profile?.id && ['draft', 'submitted'].includes(r.approval_status))
                );
                return (
                  <article key={r.id}>
                    {editingReportId === r.id ? (
                      <div className="fcn-inline-exco-editor" style={{ marginTop: 0, paddingTop: 0, borderTop: 0 }}>
                        <span className="eyebrow">EDIT REPORT</span>
                        <div className="admin-form-pair">
                          <label>
                            Report title
                            <input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} required />
                          </label>
                          <label>
                            Report type
                            <select value={editType} onChange={(e) => setEditType(e.target.value)}>
                              {REPORT_TYPES.map((rt) => (
                                <option key={rt.value} value={rt.value}>
                                  {rt.label}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>
                        <div className="admin-form-pair">
                          <label>
                            Academic session
                            <select value={editSession} onChange={(e) => setEditSession(e.target.value)}>
                              {sessions.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label>
                            Semester
                            <select value={editSemester} onChange={(e) => setEditSemester(e.target.value as typeof editSemester)}>
                              <option value="First Semester">First Semester</option>
                              <option value="Second Semester">Second Semester</option>
                              <option value="Full Session">Full Session</option>
                            </select>
                          </label>
                        </div>
                        <label>
                          Office or Unit
                          <select value={editOffice} onChange={(e) => setEditOffice(e.target.value)}>
                            {EXCO_OFFICES.map((o) => (
                              <option key={o} value={o}>
                                {o}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Executive summary
                          <textarea value={editSummary} onChange={(e) => setEditSummary(e.target.value)} rows={3} />
                        </label>
                        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                          <button type="button" className="primary-btn" disabled={busy || !editTitle.trim()} onClick={() => void saveEditedReport(r.id)}>
                            {busy ? 'Saving…' : 'Save changes'}
                          </button>
                          <button type="button" className="text-link" disabled={busy} onClick={() => setEditingReportId(null)}>
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div style={{ flex: 1, minWidth: 220 }}>
                          <span className="fcn-status-badge">
                            <FileText size={12} /> {r.academic_session} · {r.semester} · {r.approval_status.toUpperCase()}
                          </span>
                          <h3>{r.title}</h3>
                          <p>
                            <strong>{r.office_or_unit}</strong> · {REPORT_TYPES.find((t) => t.value === r.report_type)?.label ?? r.report_type} · Submitted by{' '}
                            {r.submitted_by_name} on {new Date(r.submitted_at).toLocaleDateString()}
                          </p>
                          {r.summary && <p style={{ marginTop: 6 }}>{r.summary}</p>}
                        </div>
                        <div className="fcn-exco-report-actions">
                          {(r.file_url || r.file_name) && (
                            <button type="button" className="text-link" onClick={() => void openReportFile(r)}>
                              <Download size={14} style={{ marginRight: 5 }} /> Download document
                            </button>
                          )}
                          {canApprove && (
                            <label className="admin-status-control">
                              Approval status
                              <select value={r.approval_status} onChange={(e) => void updateApproval(r, e.target.value)}>
                                <option value="submitted">Submitted</option>
                                <option value="approved">Approved</option>
                                <option value="archived">Archived</option>
                              </select>
                            </label>
                          )}
                          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                            {canEditThis && (
                              <button type="button" className="text-link" disabled={busy} onClick={() => startEditReport(r)}>
                                <Pencil size={13} style={{ marginRight: 5 }} /> Edit
                              </button>
                            )}
                            {canDeleteThis &&
                              (confirmDeleteId === r.id ? (
                                <span className="fcn-confirm-inline">
                                  <button type="button" className="fcn-danger-btn" disabled={busy} onClick={() => void deleteReport(r.id)}>
                                    Confirm delete
                                  </button>
                                  <button type="button" className="text-link" disabled={busy} onClick={() => setConfirmDeleteId(null)}>
                                    Cancel
                                  </button>
                                </span>
                              ) : (
                                <button type="button" className="text-link" disabled={busy} onClick={() => setConfirmDeleteId(r.id)}>
                                  <Trash2 size={13} style={{ marginRight: 5 }} /> Delete
                                </button>
                              ))}
                          </div>
                          {r.approval_status === 'approved' && (
                            <span className="fcn-chip active">
                              <CheckCircle2 size={12} /> Verified &amp; Preserved
                            </span>
                          )}
                        </div>
                      </>
                    )}
                  </article>
                );
              })}
              {filtered.length === 0 && (
                <div className="empty-state">
                  <h2>No matching reports</h2>
                  <p>Use the form above to submit the first report for this session, semester, or office.</p>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {!loading && notice && <p className="dash-status">{notice}</p>}
      <FloatingTabBar active="profile" />
    </main>
  );
}
