'use client';
import { useEffect, useState, FormEvent } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { notifyFCN } from '@/components/fcn-toast';
import { FloatingTabBar } from '@/components/fcn-ui';
import { SkeletonSectionRows } from '@/components/fcn-skeleton';

type EventRow = {
  id: string;
  title: string;
  description: unknown;
  starts_at: string;
  ends_at: string | null;
  location: string | null;
  event_type: string;
  status: string;
};

export default function AdminEventsPage() {
  const [ok, setOk] = useState(false);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [rows, setRows] = useState<EventRow[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState('');
  const [location, setLocation] = useState('');
  const [kind, setKind] = useState('fellowship');
  const [status, setStatus] = useState('draft');
  const [busy, setBusy] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [notice, setNotice] = useState(supabase ? '' : 'Supabase is not configured.');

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
      const { data: p } = await supabase.from('profiles').select('role').eq('id', user.id).single();
      if (!p || !['executive', 'admin', 'super_admin'].includes(p.role)) {
        setNotice('Administrator access required.');
        return;
      }
      setOk(true);
      const { data, error } = await supabase
        .from('fellowship_events')
        .select('id,title,description,starts_at,ends_at,location,event_type,status')
        .order('starts_at', { ascending: false });
      if (error) setNotice(error.message);
      else setRows((data ?? []) as EventRow[]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !title.trim() || !date) return;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    setBusy(true);
    const { error } = await supabase.from('fellowship_events').insert({
      title: title.trim(),
      description: description.trim() ? { markdown: description.trim() } : null,
      starts_at: new Date(date).toISOString(),
      location: location.trim() || null,
      event_type: kind,
      status,
      created_by: user.id,
    });
    if (error) {
      setNotice(error.message);
      notifyFCN(error.message, 'error', 'Event not saved');
    } else {
      setTitle('');
      setDescription('');
      setDate('');
      setLocation('');
      notifyFCN('Event saved.', 'success', 'Fellowship calendar updated');
      await load();
    }
    setBusy(false);
  }

  async function patch(id: string, next: string) {
    if (!supabase) return;
    const { error } = await supabase.from('fellowship_events').update({ status: next }).eq('id', id);
    if (error) notifyFCN(error.message, 'error', 'Event not updated');
    else {
      notifyFCN('Event status updated.', 'success', 'Event updated');
      await load();
    }
  }

  async function remove(id: string) {
    if (!supabase) return;
    setBusy(true);
    const { error } = await supabase.from('fellowship_events').delete().eq('id', id);
    if (error) notifyFCN(error.message, 'error', 'Event not deleted');
    else {
      notifyFCN('Event deleted.', 'success', 'Event removed');
      setConfirmDeleteId(null);
      await load();
    }
    setBusy(false);
  }

  return (
    <main className="member-page">
      <header className="topbar">
        <Link href="/admin" className="brand">
          <span className="brand-mark">FCN</span>
          <span>
            <b>FCN Unimaid</b>
            <small>Admin · Events</small>
          </span>
        </Link>
        <Link href="/admin" className="text-link">
          ← Admin home
        </Link>
      </header>
      <section className="member-heading">
        <span className="eyebrow">Gather · Worship · Serve</span>
        <h1>
          Manage <em>events.</em>
        </h1>
        <p>Create, publish, archive and remove fellowship events.</p>
      </section>
      {loading ? (
        <SkeletonSectionRows count={4} />
      ) : (
        ok && (
          <>
            <form className="post-composer" onSubmit={save}>
              <h2>Create an event</h2>
              <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Event title" />
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Description and details"
              />
              <label>
                Start date and time
                <input required type="datetime-local" value={date} onChange={(e) => setDate(e.target.value)} />
              </label>
              <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Location" />
              <select value={kind} onChange={(e) => setKind(e.target.value)}>
                <option value="fellowship">Fellowship</option>
                <option value="worship">Worship</option>
                <option value="outreach">Outreach</option>
                <option value="academic">Academic</option>
                <option value="social">Social</option>
              </select>
              <select value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="draft">Draft</option>
                <option value="published">Publish now</option>
              </select>
              <button className="primary-btn" disabled={busy}>
                {busy ? 'Saving…' : 'Save event'}
              </button>
            </form>
            <h2>All events ({rows.length})</h2>
            <div className="admin-content-list">
              {rows.map((r) => (
                <article key={r.id}>
                  <div>
                    <b>{r.title}</b>
                    <p>
                      {new Date(r.starts_at).toLocaleString()} · {r.location ?? 'Location TBA'}
                    </p>
                    <small>{r.status}</small>
                  </div>
                  <select value={r.status} onChange={(e) => void patch(r.id, e.target.value)}>
                    <option value="draft">Draft</option>
                    <option value="published">Published</option>
                    <option value="archived">Archived</option>
                  </select>
                  {confirmDeleteId === r.id ? (
                    <div className="fcn-confirm-inline">
                      <button type="button" className="fcn-danger-btn" disabled={busy} onClick={() => void remove(r.id)}>
                        Confirm delete
                      </button>
                      <button type="button" className="text-link" disabled={busy} onClick={() => setConfirmDeleteId(null)}>
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button type="button" className="text-link" disabled={busy} onClick={() => setConfirmDeleteId(r.id)}>
                      Delete
                    </button>
                  )}
                </article>
              ))}
            </div>
          </>
        )
      )}
      {!loading && notice && <p className="dash-status">{notice}</p>}
      <FloatingTabBar active="profile" />
    </main>
  );
}