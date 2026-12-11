'use client';
import { notifyFCN } from '@/components/fcn-toast';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { FloatingTabBar, SectionHeader } from '@/components/fcn-ui';
import { SkeletonSectionRows } from '@/components/fcn-skeleton';

type Kind = 'announcement' | 'event' | 'course';
type RecordRow = {
  id: string;
  title: string;
  status: string;
  created_at: string;
  published_at?: string | null;
  starts_at?: string;
  location?: string | null;
  level?: string;
  course_code?: string | null;
};

const levels = ['100', '200', '300', '400', '500'];
const tables = { announcement: 'announcements', event: 'fellowship_events', course: 'courses' } as const;

export default function AdminContentPage() {
  const [kind, setKind] = useState<Kind>('announcement');
  const [rows, setRows] = useState<RecordRow[]>([]);
  const [allowed, setAllowed] = useState(false);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [listLoading, setListLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(supabase ? '' : 'Supabase is not configured.');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [status, setStatus] = useState('draft');
  const [level, setLevel] = useState('100');
  const [code, setCode] = useState('');
  const [date, setDate] = useState('');
  const [location, setLocation] = useState('');
  const [eventType, setEventType] = useState('fellowship');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const load = useCallback(async (k: Kind) => {
    if (!supabase) {
      setNotice('Supabase is not configured.');
      setLoading(false);
      return;
    }
    setListLoading(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        window.location.href = '/login';
        return;
      }
      const { data: profile, error: authError } = await supabase.from('profiles').select('role').eq('id', user.id).single();
      if (authError || !profile || !['executive', 'admin', 'super_admin'].includes(profile.role)) {
        setNotice('Only authorised fellowship administrators can manage content.');
        return;
      }
      setAllowed(true);
      setLoading(false);
      const { data, error } = await supabase
        .from(tables[k])
        .select('id,title,status,created_at,published_at,starts_at,location,level,course_code')
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) setNotice(error.message);
      else {
        setRows((data ?? []) as RecordRow[]);
        setNotice('');
      }
    } finally {
      setLoading(false);
      setListLoading(false);
    }
  }, []);

  useEffect(() => {
    void load('announcement');
  }, [load]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase || !allowed) return;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    setBusy(true);
    setNotice('');
    const payload: Record<string, unknown> = { title: title.trim(), status, created_by: user.id };
    if (kind === 'announcement') {
      payload.body = { markdown: body.trim() };
      payload.published_at = status === 'published' ? new Date().toISOString() : null;
    }
    if (kind === 'event') {
      if (!date) {
        setNotice('Choose an event date and time.');
        setBusy(false);
        return;
      }
      payload.description = { markdown: body.trim() };
      payload.starts_at = new Date(date).toISOString();
      payload.location = location.trim() || null;
      payload.event_type = eventType;
    }
    if (kind === 'course') {
      payload.level = level;
      payload.course_code = code.trim() || null;
      payload.description = body.trim() || null;
    }
    const { error } = await supabase.from(tables[kind]).insert(payload);
    if (error) {
      setNotice('Could not save: ' + error.message);
      notifyFCN(error.message, 'error', 'Content was not saved');
    } else {
      setTitle('');
      setBody('');
      setCode('');
      setDate('');
      setLocation('');
      notifyFCN(
        (kind === 'announcement' ? 'Notice' : kind === 'event' ? 'Event' : 'Course') +
          ' saved ' +
          (status === 'published' ? 'and published' : 'as a draft') +
          '.',
        'success',
        'Content saved'
      );
      await load(kind);
    }
    setBusy(false);
  }

  async function changeStatus(row: RecordRow, next: string) {
    if (!supabase) return;
    const patch: Record<string, unknown> = { status: next };
    if (kind === 'announcement') patch.published_at = next === 'published' ? new Date().toISOString() : null;
    const { error } = await supabase.from(tables[kind]).update(patch).eq('id', row.id);
    if (error) {
      setNotice('Status update failed: ' + error.message);
      notifyFCN(error.message, 'error', 'Publication status not changed');
    } else {
      setRows((x) => x.map((r) => (r.id === row.id ? { ...r, status: next } : r)));
      notifyFCN('This item is now ' + next + '.', 'success', 'Publication status updated');
    }
  }

  async function deleteRow(row: RecordRow) {
    if (!supabase || !allowed) return;
    const { error } = await supabase.from(tables[kind]).delete().eq('id', row.id);
    if (error) {
      setNotice('Delete failed: ' + error.message);
      notifyFCN(error.message, 'error', 'Could not delete item');
      return;
    }
    setConfirmDeleteId(null);
    setRows((x) => x.filter((r) => r.id !== row.id));
    notifyFCN('The item was removed.', 'success', 'Deleted');
  }

  return (
    <main className="member-page">
      <header className="topbar">
        <Link href="/admin" className="brand">
          <span className="brand-mark">FCN</span>
          <span>
            <b>FCN Unimaid</b>
            <small>Admin · Content studio</small>
          </span>
        </Link>
        <Link href="/admin" className="text-link">
          ← Admin home
        </Link>
      </header>
      <section className="member-heading">
        <span className="eyebrow">Fellowship content tools</span>
        <h1>
          Publish with <em>purpose.</em>
        </h1>
        <p>
          Create and publish fellowship notices, event listings and academic courses. All changes use your authenticated
          administrator account.
        </p>
      </section>
      {loading ? (
        <SkeletonSectionRows count={4} />
      ) : (
        allowed && (
          <>
            <div className="admin-content-tabs">
              {(['announcement', 'event', 'course'] as Kind[]).map((k) => (
                <button
                  key={k}
                  className={kind === k ? 'active' : ''}
                  onClick={() => {
                    setKind(k);
                    void load(k);
                  }}
                >
                  {k === 'announcement' ? 'Notices' : k === 'event' ? 'Events' : 'Courses'}
                </button>
              ))}
            </div>
            <form className="admin-content-form" onSubmit={submit}>
              <span className="eyebrow">Create {kind}</span>
              <label>
                Title
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  maxLength={180}
                  placeholder={
                    kind === 'event'
                      ? 'Fellowship gathering'
                      : kind === 'course'
                        ? 'Fundamentals of Nursing'
                        : 'Fellowship announcement'
                  }
                />
              </label>
              {kind === 'course' && (
                <div className="admin-form-pair">
                  <label>
                    Level
                    <select value={level} onChange={(e) => setLevel(e.target.value)}>
                      {levels.map((l) => (
                        <option key={l}>{l}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Course code
                    <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="NUR 101" />
                  </label>
                </div>
              )}
              {kind === 'event' && (
                <>
                  <label>
                    Date and time
                    <input type="datetime-local" value={date} onChange={(e) => setDate(e.target.value)} required />
                  </label>
                  <div className="admin-form-pair">
                    <label>
                      Location
                      <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="UNIMAID campus" />
                    </label>
                    <label>
                      Type
                      <select value={eventType} onChange={(e) => setEventType(e.target.value)}>
                        <option value="fellowship">Fellowship</option>
                        <option value="worship">Worship</option>
                        <option value="outreach">Evangelism &amp; outreach</option>
                        <option value="academic">Academic</option>
                        <option value="social">Social</option>
                      </select>
                    </label>
                  </div>
                </>
              )}
              <label>
                {kind === 'course' ? 'Course description' : 'Details'}
                <textarea
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  rows={5}
                  placeholder="Write clear, useful fellowship information…"
                />
              </label>
              <label>
                Publication status
                <select value={status} onChange={(e) => setStatus(e.target.value)}>
                  <option value="draft">Save draft</option>
                  <option value="published">Publish now</option>
                </select>
              </label>
              <button className="primary-btn" disabled={busy || !title.trim()}>
                {busy ? 'Saving…' : 'Save ' + kind + ' →'}
              </button>
            </form>
            <SectionHeader title="Recent content" />
            {listLoading ? (
              <SkeletonSectionRows count={3} />
            ) : (
              <div className="admin-content-list">
                {rows.map((row) => (
                  <article key={row.id}>
                    <div>
                      <span className="fcn-status-badge">{row.status.charAt(0).toUpperCase() + row.status.slice(1)}</span>
                      <h3>{row.title}</h3>
                      <p>
                        {kind === 'event' && row.starts_at
                          ? new Date(row.starts_at).toLocaleString() + ' · ' + (row.location ?? 'Location to be announced')
                          : kind === 'course'
                            ? row.level + ' Level · ' + (row.course_code ?? 'Course')
                            : new Date(row.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap' }}>
                      <label className="admin-status-control">
                        Status
                        <select value={row.status} onChange={(e) => void changeStatus(row, e.target.value)}>
                          <option value="draft">Draft</option>
                          <option value="published">Published</option>
                          <option value="archived">Archived</option>
                        </select>
                      </label>
                      {confirmDeleteId === row.id ? (
                        <>
                          <button type="button" className="fcn-danger-btn" onClick={() => void deleteRow(row)}>
                            Confirm delete
                          </button>
                          <button type="button" className="text-link" onClick={() => setConfirmDeleteId(null)}>
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button type="button" className="text-link" onClick={() => setConfirmDeleteId(row.id)}>
                          Delete
                        </button>
                      )}
                    </div>
                  </article>
                ))}
                {rows.length === 0 && (
                  <div className="empty-state">
                    <h2>No {kind === 'announcement' ? 'notices' : kind === 'event' ? 'events' : 'courses'} yet</h2>
                    <p>Create the first record using the form above. Drafts stay unpublished until you change their status.</p>
                  </div>
                )}
              </div>
            )}
          </>
        )
      )}
      {!loading && notice && <p className="dash-status">{notice}</p>}
      <FloatingTabBar active="profile" />
    </main>
  );
}

