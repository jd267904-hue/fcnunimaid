'use client';
import { notifyFCN } from '@/components/fcn-toast';
import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { FloatingTabBar, SectionHeader } from '@/components/fcn-ui';
import { SkeletonSectionRows } from '@/components/fcn-skeleton';
import { uploadCloudinaryFile, type CloudinaryUploadResult } from '@/lib/cloudinary-upload';

type FileRow = {
  id: string;
  title: string;
  file_name: string;
  mime_type: string;
  visibility: string;
  status: string;
  created_at: string;
  file_size_bytes: number | null;
};
type StorageUsage = {
  plan?: string;
  storage?: { usage?: number; limit?: number };
  media_limits?: { video_max_size_bytes?: number; raw_max_size_bytes?: number };
};

export default function AdminFilesPage() {
  const [allowed, setAllowed] = useState(false);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [rows, setRows] = useState<FileRow[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState('members');
  const [status, setStatus] = useState('published');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [notice, setNotice] = useState(supabase ? '' : 'Supabase is not configured.');
  const [storage, setStorage] = useState<StorageUsage | null>(null);

  async function load() {
    if (!supabase) {
      setNotice('Supabase is not configured.');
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
      const { data: profile, error: authError } = await supabase.from('profiles').select('role').eq('id', user.id).single();
      if (authError || !profile || !['executive', 'admin', 'super_admin'].includes(profile.role)) {
        setNotice('Administrator access required.');
        return;
      }
      setAllowed(true);
      const { data: usage } = await supabase.functions.invoke('cloudinary-storage-admin', { body: { action: 'usage' } });
      if (usage?.usage) setStorage(usage.usage);
      const { data, error } = await supabase
        .from('file_records')
        .select('id,title,file_name,mime_type,visibility,status,created_at,file_size_bytes')
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) setNotice(error.message);
      else {
        setRows((data ?? []) as FileRow[]);
        setNotice('');
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formElement = e.currentTarget;
    if (!supabase || !allowed || !file) return;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    setBusy(true);
    setNotice('Requesting secure upload signature…');
    const { data: sign, error: signError } = await supabase.functions.invoke('cloudinary-upload-signature', {
      body: {
        category: 'fellowship-archive',
        mime_type: file.type || 'application/octet-stream',
        file_size_bytes: file.size,
      },
    });
    if (signError || !sign?.signature) {
      setNotice(sign?.error ?? signError?.message ?? 'Upload signing is not configured.');
      setBusy(false);
      return;
    }
    try {
      setNotice('Uploading securely in resumable chunks…');
      const asset: CloudinaryUploadResult = await uploadCloudinaryFile(file, sign);
      const { error } = await supabase.from('file_records').insert({
        title: title.trim(),
        description: description.trim() || null,
        file_url: asset.secure_url,
        file_name: file.name,
        mime_type: file.type || 'application/octet-stream',
        file_size_bytes: file.size,
        visibility,
        status,
        uploaded_by: user.id,
        cloudinary_asset_id: asset.asset_id,
        cloudinary_public_id: asset.public_id,
        cloudinary_resource_type: asset.resource_type,
        cloudinary_delivery_type: asset.type,
        cloudinary_version: asset.version,
        cloudinary_folder: sign.folder,
        upload_status: 'uploaded',
      });
      if (error) throw new Error('Asset uploaded, but metadata could not be saved: ' + error.message);
      setNotice('File uploaded and registered in the FCN archive.');
      notifyFCN(
        'File uploaded to the archive and ' + (status === 'published' ? 'published' : 'saved as a draft') + '.',
        'success',
        'Archive upload complete'
      );
      setTitle('');
      setDescription('');
      setFile(null);
      formElement.reset();
      await load();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Upload could not be completed.');
      notifyFCN(error instanceof Error ? error.message : 'Upload could not be completed.', 'error', 'Upload incomplete');
    }
    setBusy(false);
  }

  async function removeAsset(row: FileRow) {
    if (!supabase) return;
    setBusy(true);
    const { data, error } = await supabase.functions.invoke('cloudinary-storage-admin', {
      body: { action: 'delete', table: 'file_records', id: row.id },
    });
    if (error || !data?.success) {
      setNotice(data?.error ?? error?.message ?? 'Could not delete this asset.');
      setBusy(false);
      return;
    }
    setRows((items) => items.map((x) => (x.id === row.id ? { ...x, status: 'archived' } : x)));
    setConfirmDeleteId(null);
    setNotice('');
    notifyFCN(data.message ?? 'The asset has been deleted and its archive record updated.', 'success', 'Asset removed');
    setBusy(false);
  }

  async function updateStatus(row: FileRow, value: string) {
    if (!supabase) return;
    const { error } = await supabase.from('file_records').update({ status: value }).eq('id', row.id);
    if (error) {
      setNotice(error.message);
      notifyFCN(error.message, 'error', 'File status not changed');
    } else {
      setRows((items) => items.map((x) => (x.id === row.id ? { ...x, status: value } : x)));
      setNotice('');
      notifyFCN('Archive file is now ' + value + '.', 'success', 'File status updated');
    }
  }

  return (
    <main className="member-page">
      <header className="topbar">
        <Link href="/admin" className="brand">
          <span className="brand-mark">FCN</span>
          <span>
            <b>FCN Unimaid</b>
            <small>Admin · File archive</small>
          </span>
        </Link>
        <Link href="/admin" className="text-link">
          ← Admin home
        </Link>
      </header>
      <section className="member-heading">
        <span className="eyebrow">Secure documents</span>
        <h1>
          Fellowship <em>archive.</em>
        </h1>
        <p>
          Storage manager: authenticated Cloudinary delivery, file metadata and publication controls. Videos/audio accept up
          to 150 MB; documents accept up to 50 MB (images remain 10 MB). Large files upload in resumable 20 MB chunks.
        </p>
      </section>
      {loading ? (
        <SkeletonSectionRows count={4} />
      ) : (
        <>
          {allowed && storage && (
            <section className="admin-storage-summary">
              <h2>Cloud storage overview</h2>
              <p>
                Plan: {storage.plan ?? 'Connected Cloudinary plan'} · Used:{' '}
                {storage.storage?.usage ? (storage.storage.usage / 1024 / 1024).toFixed(1) + ' MB' : 'usage reported by provider'}
                {storage.storage?.limit ? ' / ' + (storage.storage.limit / 1024 / 1024).toFixed(0) + ' MB' : ''}
              </p>
              <p>
                Configured app limits: video/audio 150 MB · documents 50 MB · images 10 MB. Provider enforcement: video{' '}
                {storage.media_limits?.video_max_size_bytes
                  ? Math.round(storage.media_limits.video_max_size_bytes / 1024 / 1024) + ' MB'
                  : '—'}{' '}
                · raw files{' '}
                {storage.media_limits?.raw_max_size_bytes
                  ? Math.round(storage.media_limits.raw_max_size_bytes / 1024 / 1024) + ' MB'
                  : '—'}
                . Provider plan limits take precedence; upgrade/change storage plan to unlock the full app caps.
              </p>
            </section>
          )}
          {allowed && (
            <>
              <form className="admin-content-form" onSubmit={submit}>
                <span className="eyebrow">Upload new file</span>
                <label>
                  Document title
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                    minLength={3}
                    maxLength={180}
                    placeholder="Annual fellowship report"
                  />
                </label>
                <label>
                  Description
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={3}
                    placeholder="What should members know about this file?"
                  />
                </label>
                <label>
                  Access level
                  <select value={visibility} onChange={(e) => setVisibility(e.target.value)}>
                    <option value="public">Public</option>
                    <option value="members">Signed-in members</option>
                    <option value="authorized">Authorised executives/admins</option>
                  </select>
                </label>
                <label>
                  Publication
                  <select value={status} onChange={(e) => setStatus(e.target.value)}>
                    <option value="draft">Draft</option>
                    <option value="published">Publish now</option>
                  </select>
                </label>
                <label>
                  Choose file
                  <input
                    type="file"
                    required
                    accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,audio/*"
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  />
                </label>
                {file && (
                  <p className="file-meta">
                    {file.name} · {(file.size / 1024 / 1024).toFixed(2)} MB · Secure upload
                  </p>
                )}
                <button className="primary-btn" disabled={busy || !file || !title.trim()}>
                  {busy ? 'Uploading…' : 'Upload to archive →'}
                </button>
              </form>
              <SectionHeader title="Recent archive records" />
              <div className="admin-content-list">
                {rows.map((row) => (
                  <article key={row.id}>
                    <div>
                      <span className="fcn-status-badge">
                        {row.status.charAt(0).toUpperCase() + row.status.slice(1)} · {row.visibility.charAt(0).toUpperCase() + row.visibility.slice(1)}
                      </span>
                      <h3>{row.title}</h3>
                      <p>
                        {row.file_name} · {row.mime_type} ·{' '}
                        {row.file_size_bytes ? (row.file_size_bytes / 1024 / 1024).toFixed(1) + ' MB' : ''}
                      </p>
                    </div>
                    <label className="admin-status-control">
                      Status
                      <select value={row.status} onChange={(e) => void updateStatus(row, e.target.value)}>
                        <option value="draft">Draft</option>
                        <option value="published">Published</option>
                        <option value="archived">Archived</option>
                      </select>
                    </label>
                    {confirmDeleteId === row.id ? (
                      <div className="fcn-confirm-inline">
                        <button type="button" className="fcn-danger-btn" disabled={busy} onClick={() => void removeAsset(row)}>
                          Confirm delete
                        </button>
                        <button type="button" className="text-link" disabled={busy} onClick={() => setConfirmDeleteId(null)}>
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="text-link"
                        disabled={busy || row.status === 'archived'}
                        onClick={() => setConfirmDeleteId(row.id)}
                      >
                        Delete asset
                      </button>
                    )}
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

