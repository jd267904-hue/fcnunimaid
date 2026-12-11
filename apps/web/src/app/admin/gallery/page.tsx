'use client';
import { useCallback, useEffect, useState, FormEvent } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { notifyFCN } from '@/components/fcn-toast';
import { FloatingTabBar } from '@/components/fcn-ui';
import { SkeletonSectionRows } from '@/components/fcn-skeleton';
import { uploadCloudinaryFile } from '@/lib/cloudinary-upload';
import { optimizeMediaForUpload } from '@/lib/media-optimization';
import { DEFAULT_SESSIONS } from '@/lib/fcn-data';

type Album = {
  id: string;
  title: string;
  description: string | null;
  event_date: string | null;
  status: string;
  academic_session?: string | null;
  category?: string | null;
};
type Item = { id: string; album_id: string | null; caption: string | null; media_url: string; mime_type: string };

const GALLERY_CATEGORIES = [
  { value: 'event', label: 'Fellowship Event' },
  { value: 'evangelism', label: 'Evangelism & Outreach' },
  { value: 'retreat', label: 'Retreat & Conference' },
  { value: 'sendforth', label: 'Sendforth Ceremony' },
  { value: 'special', label: 'Special Fellowship Activity' },
  { value: 'historical', label: 'Historical Photographs' },
];

export default function AdminGalleryPage() {
  const [ok, setOk] = useState(false);
  const [albums, setAlbums] = useState<Album[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [academicSession, setAcademicSession] = useState(DEFAULT_SESSIONS[0]);
  const [category, setCategory] = useState('event');
  const [album, setAlbum] = useState('');
  const [caption, setCaption] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [notice, setNotice] = useState(supabase ? '' : 'Supabase is not configured.');

  const load = useCallback(async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        location.href = '/login';
        return;
      }
      const { data: p } = await supabase.from('profiles').select('role').eq('id', user.id).single();
      if (!p || !['executive', 'admin', 'super_admin'].includes(p.role)) {
        setNotice('Administrator access required.');
        return;
      }
      setOk(true);

      const primaryRes = await supabase
        .from('gallery_albums')
        .select('id,title,description,event_date,status,academic_session,category')
        .order('created_at', { ascending: false });
      let albumData: Album[] = (primaryRes.data ?? []) as Album[];
      let albumError = primaryRes.error;
      if (albumError && /column/i.test(albumError.message)) {
        const fallbackRes = await supabase
          .from('gallery_albums')
          .select('id,title,description,event_date,status')
          .order('created_at', { ascending: false });
        albumData = (fallbackRes.data ?? []) as Album[];
        albumError = fallbackRes.error;
      }
      const { data: i } = await supabase
        .from('gallery_items')
        .select('id,album_id,caption,media_url,mime_type')
        .order('created_at', { ascending: false });

      if (albumError) setNotice(albumError.message);
      else {
        setAlbums(albumData);
        setAlbum((x) => x || albumData[0]?.id || '');
        setItems((i ?? []) as Item[]);
        setNotice('');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function createAlbum(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !title.trim()) return;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    setBusy(true);
    let { error } = await supabase.from('gallery_albums').insert({
      title: title.trim(),
      description: description.trim() || null,
      event_date: eventDate || null,
      academic_session: academicSession,
      category,
      status: 'draft',
      created_by: user.id,
    });
    if (error && /column/i.test(error.message)) {
      ({ error } = await supabase.from('gallery_albums').insert({
        title: title.trim(),
        description: description.trim() || null,
        event_date: eventDate || null,
        status: 'draft',
        created_by: user.id,
      }));
    }
    if (error) {
      notifyFCN(error.message, 'error', 'Album not created');
    } else {
      setTitle('');
      setDescription('');
      setEventDate('');
      notifyFCN('Album created as draft.', 'success', 'Gallery album ready');
      await load();
    }
    setBusy(false);
  }

  async function addMedia(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !album || !file) return;
    setBusy(true);
    try {
      const optimizedFile = await optimizeMediaForUpload(file);
      const { data: sign, error } = await supabase.functions.invoke('cloudinary-upload-signature', {
        body: { category: 'gallery', mime_type: optimizedFile.type, file_size_bytes: optimizedFile.size },
      });
      if (error || !sign?.signature) throw new Error(sign?.error ?? error?.message ?? 'Upload signing failed');
      const asset = await uploadCloudinaryFile(optimizedFile, sign);
      const { error: dbError } = await supabase.from('gallery_items').insert({
        album_id: album,
        media_url: asset.secure_url,
        caption: caption.trim() || null,
        mime_type: file.type || 'application/octet-stream',
        cloudinary_asset_id: asset.asset_id,
        cloudinary_public_id: asset.public_id,
        cloudinary_resource_type: asset.resource_type,
        cloudinary_delivery_type: asset.type,
        cloudinary_version: asset.version,
        upload_status: 'uploaded',
      });
      if (dbError) throw new Error(dbError.message);
      setFile(null);
      setCaption('');
      notifyFCN('Media uploaded to the selected album.', 'success', 'Gallery updated');
      await load();
    } catch (err) {
      notifyFCN(err instanceof Error ? err.message : 'Upload failed', 'error', 'Gallery upload failed');
    }
    setBusy(false);
  }

  async function patchAlbum(id: string, status: string) {
    if (!supabase) return;
    const { error } = await supabase.from('gallery_albums').update({ status }).eq('id', id);
    if (error) notifyFCN(error.message, 'error', 'Album not updated');
    else {
      notifyFCN('Album status updated.', 'success', 'Gallery updated');
      await load();
    }
  }

  async function deleteItem(id: string) {
    if (!supabase) return;
    setBusy(true);
    const { error } = await supabase.from('gallery_items').delete().eq('id', id);
    if (error) notifyFCN(error.message, 'error', 'Item not removed');
    else {
      notifyFCN('Gallery item removed.', 'success', 'Gallery updated');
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
            <small>Admin · Gallery</small>
          </span>
        </Link>
        <Link href="/admin" className="text-link">
          ← Admin home
        </Link>
      </header>
      <section className="member-heading">
        <span className="eyebrow">Our shared memories</span>
        <h1>
          Manage the <em>gallery.</em>
        </h1>
        <p>Arrange event photographs and videos by academic session, activity category, and date.</p>
      </section>
      {loading ? (
        <SkeletonSectionRows count={4} />
      ) : (
        ok && (
        <>
          <form className="post-composer admin-content-form" onSubmit={createAlbum}>
            <h2>Create album</h2>
            <label>
              Album title
              <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. 2025/2026 Hospital Evangelism Outreach" />
            </label>
            <label>
              Album description
              <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Highlights from this fellowship event" />
            </label>
            <div className="admin-form-pair">
              <label>
                Academic session
                <select value={academicSession} onChange={(e) => setAcademicSession(e.target.value)}>
                  {DEFAULT_SESSIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Activity category
                <select value={category} onChange={(e) => setCategory(e.target.value)}>
                  {GALLERY_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              Event date
              <input type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} />
            </label>
            <button className="primary-btn" disabled={busy}>
              Create draft album
            </button>
          </form>

          <form className="post-composer admin-content-form" onSubmit={addMedia}>
            <h2>Add gallery photo or video</h2>
            <select required value={album} onChange={(e) => setAlbum(e.target.value)}>
              <option value="">Choose album</option>
              {albums.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title} {a.academic_session ? `(${a.academic_session})` : ''}
                </option>
              ))}
            </select>
            <input value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Caption" />
            <input
              required
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
            <button className="primary-btn" disabled={busy || !file || !album}>
              {busy ? 'Working…' : 'Upload media'}
            </button>
          </form>

          <h2>Albums</h2>
          <div className="admin-content-list">
            {albums.map((a) => (
              <article key={a.id}>
                <div>
                  <span className="fcn-status-badge">
                    {a.status.charAt(0).toUpperCase() + a.status.slice(1)} {a.academic_session ? `· ${a.academic_session}` : ''} {a.category ? `· ${a.category.charAt(0).toUpperCase() + a.category.slice(1)}` : ''}
                  </span>
                  <h3>{a.title}</h3>
                  <p>{a.description ?? ''}</p>
                </div>
                <label className="admin-status-control">
                  Status
                  <select value={a.status} onChange={(e) => void patchAlbum(a.id, e.target.value)}>
                    <option value="draft">Draft</option>
                    <option value="published">Published</option>
                    <option value="archived">Archived</option>
                  </select>
                </label>
              </article>
            ))}
          </div>

          <h2 style={{ marginTop: 24 }}>Media ({items.length})</h2>
          <div className="admin-content-list">
            {items.map((i) => (
              <article key={i.id}>
                <div>
                  <b>{i.caption ?? i.mime_type}</b>
                  <p>{albums.find((a) => a.id === i.album_id)?.title ?? 'Unassigned album'}</p>
                  <a href={i.media_url} target="_blank" rel="noreferrer">
                    Preview media ↗
                  </a>
                </div>
                {confirmDeleteId === i.id ? (
                  <div className="fcn-confirm-inline">
                    <button type="button" className="fcn-danger-btn" disabled={busy} onClick={() => void deleteItem(i.id)}>
                      Confirm remove
                    </button>
                    <button type="button" className="text-link" disabled={busy} onClick={() => setConfirmDeleteId(null)}>
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button type="button" className="text-link" disabled={busy} onClick={() => setConfirmDeleteId(i.id)}>
                    Remove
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