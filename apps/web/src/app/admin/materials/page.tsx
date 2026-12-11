'use client';
import { notifyFCN } from '@/components/fcn-toast';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { FloatingTabBar, SectionHeader } from '@/components/fcn-ui';
import { SkeletonSectionRows } from '@/components/fcn-skeleton';
import { uploadCloudinaryFile } from '@/lib/cloudinary-upload';
import { optimizeMediaForUpload } from '@/lib/media-optimization';

type Course = { id: string; title: string; level: string; course_code: string | null };
type Material = {
  id: string;
  title: string;
  description: string | null;
  file_name: string;
  mime_type: string;
  status: string;
  course_id: string;
  created_at: string;
  category: string;
};
type MaterialPatch = { status?: string; category?: string };
type StorageUsage = { plan?: string; media_limits?: { video_max_size_bytes?: number; raw_max_size_bytes?: number; image_max_size_bytes?: number } };

const categories = [
  { value: 'bible-study', label: 'Bible study materials' },
  { value: 'christian-articles', label: 'Christian articles & publications' },
  { value: 'spiritual-growth', label: 'Spiritual growth resources' },
  { value: 'nursing-resources', label: 'Nursing & professional resources' },
  { value: 'teaching-materials', label: 'Teaching materials' },
  { value: 'lecture-notes', label: 'Lecture notes' },
  { value: 'textbooks', label: 'Textbooks' },
  { value: 'past-questions', label: 'Past questions' },
  { value: 'presentations', label: 'Presentations' },
  { value: 'videos', label: 'Videos' },
  { value: 'audio', label: 'Audio' },
  { value: 'practical-guides', label: 'Practical guides' },
  { value: 'other', label: 'Other resources' },
];

export default function AdminMaterialsPage() {
  const [allowed, setAllowed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [courses, setCourses] = useState<Course[]>([]);
  const [rows, setRows] = useState<Material[]>([]);
  const [course, setCourse] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('lecture-notes');
  const [status, setStatus] = useState('published');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [notice, setNotice] = useState('');
  const [storage, setStorage] = useState<StorageUsage | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editCourse, setEditCourse] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  async function load() {
    if (!supabase) {
      setNotice('Supabase is not configured.');
      setLoading(false);
      return;
    }
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      window.location.href = '/login';
      return;
    }
    const { data: profile, error: pe } = await supabase.from('profiles').select('role').eq('id', user.id).single();
    if (pe || !profile || !['executive', 'admin', 'super_admin'].includes(profile.role)) {
      setNotice('Administrator access required.');
      setLoading(false);
      return;
    }
    setAllowed(true);
    const { data: usage } = await supabase.functions.invoke('cloudinary-storage-admin', { body: { action: 'usage' } });
    if (usage?.usage) setStorage(usage.usage as StorageUsage);
    const { data: c, error: ce } = await supabase.from('courses').select('id,title,level,course_code').order('level').order('title');
    if (ce) setNotice(ce.message);
    const courseRows = (c ?? []) as Course[];
    setCourses(courseRows);
    if (courseRows.length) setCourse((current) => current || courseRows[0].id);
    const { data: m, error: me } = await supabase
      .from('study_materials')
      .select('id,title,description,file_name,mime_type,status,course_id,created_at,category')
      .order('created_at', { ascending: false })
      .limit(100);
    if (me) setNotice(me.message);
    else setRows((m ?? []) as Material[]);
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter(
      (m) => (categoryFilter === 'all' || m.category === categoryFilter) && (!q || [m.title, m.file_name, m.mime_type].join(' ').toLowerCase().includes(q))
    );
  }, [rows, search, categoryFilter]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formElement = e.currentTarget;
    if (!supabase || !allowed || !file || !course) return;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    setBusy(true);
    setNotice('Optimizing supported image and requesting secure upload signature…');
    const optimizedFile = await optimizeMediaForUpload(file);
    const { data: sign, error: signError } = await supabase.functions.invoke('cloudinary-upload-signature', {
      body: { category: 'study-materials', mime_type: optimizedFile.type, file_size_bytes: optimizedFile.size },
    });
    if (signError || !sign?.signature) {
      setNotice(sign?.error ?? signError?.message ?? 'Secure upload is not configured.');
      setBusy(false);
      return;
    }
    try {
      setNotice('Uploading securely in resumable chunks…');
      const asset = await uploadCloudinaryFile(optimizedFile, sign, (value) => setUploadProgress(value));
      const { error } = await supabase.from('study_materials').insert({
        course_id: course,
        title: title.trim(),
        description: description.trim() || null,
        category,
        file_url: asset.secure_url,
        file_name: optimizedFile.name,
        mime_type: optimizedFile.type || 'application/octet-stream',
        file_size_bytes: optimizedFile.size,
        status,
        created_by: user.id,
        cloudinary_asset_id: asset.asset_id,
        cloudinary_public_id: asset.public_id,
        cloudinary_resource_type: asset.resource_type,
        cloudinary_delivery_type: asset.type,
        cloudinary_version: asset.version,
        cloudinary_folder: sign.folder,
        upload_status: 'uploaded',
      });
      if (error) throw new Error('Uploaded to Cloudinary but database metadata failed: ' + error.message);
      setNotice('Resource uploaded with authenticated delivery.');
      notifyFCN(
        'Your resource has been uploaded and ' + (status === 'published' ? 'published for members' : 'saved as a draft') + '.',
        'success',
        'Resource ready'
      );
      setTitle('');
      setDescription('');
      setCategory('lecture-notes');
      setFile(null);
      setUploadProgress(0);
      formElement.reset();
      await load();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Upload failed.');
      notifyFCN(error instanceof Error ? error.message : 'Upload failed.', 'error', 'Upload not completed');
    }
    setUploadProgress(0);
    setBusy(false);
  }

  async function updateMaterial(m: Material, patch: MaterialPatch) {
    if (!supabase) return;
    const { error } = await supabase.from('study_materials').update(patch).eq('id', m.id);
    if (error) {
      setNotice(error.message);
      notifyFCN(error.message, 'error', 'Resource was not updated');
      return;
    }
    setRows((items) => items.map((x) => (x.id === m.id ? { ...x, ...patch } : x)));
    setNotice('');
    notifyFCN('The resource details have been updated.', 'success', 'Resource updated');
  }

  function beginEdit(m: Material) {
    setEditingId(m.id);
    setEditTitle(m.title);
    setEditDescription(m.description ?? '');
    setEditCourse(m.course_id);
  }

  async function saveEdit(m: Material) {
    if (!supabase || !editTitle.trim() || !editCourse) return;
    setBusy(true);
    const patch = { title: editTitle.trim(), description: editDescription.trim() || null, course_id: editCourse };
    const { error } = await supabase.from('study_materials').update(patch).eq('id', m.id);
    if (error) {
      setNotice(error.message);
      notifyFCN(error.message, 'error', 'Details not saved');
    } else {
      setRows((items) => items.map((x) => (x.id === m.id ? { ...x, ...patch } : x)));
      setEditingId(null);
      setNotice('');
      notifyFCN('Title, description and course assignment saved.', 'success', 'Resource updated');
    }
    setBusy(false);
  }

  async function deleteMaterial(m: Material) {
    if (!supabase) return;
    setBusy(true);
    const { data, error } = await supabase.functions.invoke('cloudinary-storage-admin', {
      body: { action: 'delete', table: 'study_materials', id: m.id },
    });
    if (error || !data?.success) {
      const message = data?.error ?? error?.message ?? 'Could not delete this resource.';
      setNotice(message);
      notifyFCN(message, 'error', 'Resource was not deleted');
    } else {
      setRows((items) => items.map((x) => (x.id === m.id ? { ...x, status: 'archived' } : x)));
      setConfirmDeleteId(null);
      setNotice('');
      notifyFCN('The asset was deleted and its record archived.', 'success', 'Resource deleted');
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
            <small>Admin · Resources &amp; publications</small>
          </span>
        </Link>
        <Link href="/admin" className="text-link">
          ← Admin home
        </Link>
      </header>
      <section className="member-heading">
        <span className="eyebrow">Resources &amp; publications</span>
        <h1>
          Resources &amp; <em>materials.</em>
        </h1>
        <p>Upload Bible study materials, Christian publications, spiritual growth resources, nursing study files, and teaching slides.</p>
      </section>
      {loading && <SkeletonSectionRows count={4} />}
      {!loading && allowed && storage && (
        <section className="admin-storage-summary">
          <h2>Current provider upload limits</h2>
          <p>
            Cloudinary plan: {storage.plan ?? 'Connected plan'} · Audio/video:{' '}
            {storage.media_limits?.video_max_size_bytes ? Math.round(storage.media_limits.video_max_size_bytes / 1024 / 1024) + ' MB' : 'not reported'} ·
            Documents:{' '}
            {storage.media_limits?.raw_max_size_bytes ? Math.round(storage.media_limits.raw_max_size_bytes / 1024 / 1024) + ' MB' : 'not reported'} · Images:{' '}
            {storage.media_limits?.image_max_size_bytes ? Math.round(storage.media_limits.image_max_size_bytes / 1024 / 1024) + ' MB' : 'not reported'}.
          </p>
        </section>
      )}
      {!loading && allowed && (
        <>
          <form className="admin-content-form" onSubmit={submit}>
            <span className="eyebrow">Add publication or course resource</span>
            <label>
              Course / section
              <select value={course} onChange={(e) => setCourse(e.target.value)} required>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.level} · {c.course_code ?? 'Course'} · {c.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Material title
              <input value={title} onChange={(e) => setTitle(e.target.value)} required minLength={3} maxLength={180} placeholder="Bible study · Walking in Christian Integrity" />
            </label>
            <label>
              Description
              <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} placeholder="Brief summary or learning guidance" />
            </label>
            <label>
              Resource category
              <select value={category} onChange={(e) => setCategory(e.target.value)} required>
                {categories.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Publication status
              <select value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="draft">Save draft</option>
                <option value="published">Publish to members</option>
              </select>
            </label>
            <label>
              Choose document
              <input
                type="file"
                required
                accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,image/jpeg,image/png,image/webp,video/mp4,video/webm,audio/*"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </label>
            {file && (
              <p className="file-meta">
                {file.name} · {(file.size / 1024 / 1024).toFixed(1)} MB · Authenticated asset
              </p>
            )}
            {busy && (
              <div className="upload-progress">
                <label htmlFor="study-material-progress">Upload progress · {uploadProgress}%</label>
                <progress id="study-material-progress" max={100} value={uploadProgress} />
              </div>
            )}
            <button className="primary-btn" disabled={busy || !file || !course || !title.trim()}>
              {busy ? 'Uploading…' : 'Upload & publish material →'}
            </button>
          </form>
          <SectionHeader title="Manage learning & publication materials" />
          <div className="learning-tools">
            <label className="learning-search">
              Search materials
              <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search title, filename or file type…" />
            </label>
            <label className="learning-category">
              Category
              <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
                <option value="all">All categories</option>
                {categories.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
            <p className="learning-result-count">
              {filtered.length} of {rows.length} materials
            </p>
          </div>
          <div className="admin-content-list">
            {filtered.map((m) => (
              <article key={m.id}>
                <div>
                  <span className="fcn-status-badge">
                    {m.status.charAt(0).toUpperCase() + m.status.slice(1)} · {categories.find((c) => c.value === m.category)?.label ?? 'Other'}
                  </span>
                  <h3>{m.title}</h3>
                  <p>
                    {m.file_name} · {m.mime_type} · {courses.find((c) => c.id === m.course_id)?.level ?? ''} Level
                  </p>
                  {m.description && <p>{m.description}</p>}
                </div>
                <label className="admin-status-control">
                  Category
                  <select value={m.category} disabled={busy || m.status === 'archived'} onChange={(e) => void updateMaterial(m, { category: e.target.value })}>
                    {categories.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="admin-status-control">
                  Status
                  <select value={m.status} disabled={busy} onChange={(e) => void updateMaterial(m, { status: e.target.value })}>
                    <option value="draft">Draft</option>
                    <option value="published">Published</option>
                    <option value="archived">Archived</option>
                  </select>
                </label>
                <button type="button" className="text-link" disabled={busy || m.status === 'archived'} onClick={() => beginEdit(m)}>
                  Edit details
                </button>
                {confirmDeleteId === m.id ? (
                  <div className="fcn-confirm-inline">
                    <button type="button" className="fcn-danger-btn" disabled={busy} onClick={() => void deleteMaterial(m)}>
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
                    disabled={busy || m.status === 'archived'}
                    onClick={() => setConfirmDeleteId(m.id)}
                  >
                    Delete asset
                  </button>
                )}
                {editingId === m.id && (
                  <form
                    className="admin-content-form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void saveEdit(m);
                    }}
                  >
                    <label>
                      Title
                      <input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} required maxLength={180} />
                    </label>
                    <label>
                      Description
                      <textarea value={editDescription} onChange={(e) => setEditDescription(e.target.value)} rows={3} />
                    </label>
                    <label>
                      Course
                      <select value={editCourse} onChange={(e) => setEditCourse(e.target.value)}>
                        {courses.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.level} · {c.course_code ?? 'Course'} · {c.title}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button className="primary-btn" disabled={busy || !editTitle.trim()}>
                      Save details
                    </button>
                    <button type="button" className="text-link" onClick={() => setEditingId(null)}>
                      Cancel
                    </button>
                  </form>
                )}
              </article>
            ))}
            {filtered.length === 0 && (
              <div className="empty-state">
                <h2>No matching materials</h2>
                <p>Try a different search or category, or upload the first resource.</p>
              </div>
            )}
          </div>
        </>
      )}
      {notice && (
        <p className="dash-status" role="status">
          {notice}
        </p>
      )}
      <FloatingTabBar active="profile" />
    </main>
  );
}
