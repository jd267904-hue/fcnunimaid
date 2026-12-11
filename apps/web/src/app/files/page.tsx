'use client';
import { FloatingTabBar, SecureFileButton } from '@/components/fcn-ui';
import { SkeletonCardGrid } from '@/components/fcn-skeleton';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

type FileRow = {
  id: string;
  title: string;
  description: string | null;
  file_url: string;
  file_name: string;
  mime_type: string;
  file_size_bytes: number | null;
  visibility: string;
  cloudinary_delivery_type: string | null;
  created_at: string;
};

export default function FilesPage() {
  const [rows, setRows] = useState<FileRow[]>([]);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [message, setMessage] = useState(supabase ? '' : 'Supabase is not configured.');

  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    void (async () => {
      try {
        const {
          data: { user },
        } = await supabase!.auth.getUser();
        if (!alive) return;
        if (!user) {
          window.location.href = '/login';
          return;
        }
        const { data, error } = await supabase!
          .from('file_records')
          .select(
            'id,title,description,file_url,file_name,mime_type,file_size_bytes,visibility,cloudinary_delivery_type,created_at'
          )
          .eq('status', 'published')
          .order('created_at', { ascending: false });
        if (!alive) return;
        if (error) setMessage(error.message);
        else {
          setRows((data ?? []) as FileRow[]);
          setMessage(data?.length ? '' : 'No fellowship documents have been published yet.');
        }
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  return (
    <main className="member-page">
      <header className="topbar">
        <Link href="/dashboard" className="brand">
          <span className="brand-mark">FCN</span>
          <span>
            <b>FCN Unimaid</b>
            <small>File archive</small>
          </span>
        </Link>
        <Link href="/dashboard" className="text-link">
          ← Dashboard
        </Link>
      </header>
      <section className="member-heading">
        <span className="eyebrow">Fellowship Records</span>
        <h1>
          Documents &amp; <em>archive.</em>
        </h1>
        <p>Reports, documents and resources shared by authorised fellowship administrators.</p>
      </section>
      {loading ? (
        <SkeletonCardGrid count={4} columns={2} />
      ) : (
        <div className="file-grid">
          {rows.map((f) => (
            <article className="material-card" key={f.id}>
              <span className="eyebrow">
                {f.visibility.replace('_', ' ').replace(/^\w/, (c) => c.toUpperCase())}
              </span>
              <h3>{f.title}</h3>
              {f.description && <p>{f.description}</p>}
              <span className="file-meta">
                {f.file_name} · {f.mime_type}
                {f.file_size_bytes ? ' · ' + (f.file_size_bytes / 1024 / 1024).toFixed(1) + ' MB' : ''}
              </span>
              {f.cloudinary_delivery_type === 'authenticated' ||
              f.cloudinary_delivery_type === 'private' ||
              f.visibility !== 'public' ? (
                <SecureFileButton table="file_records" id={f.id} label="Open secure file ↗" />
              ) : (
                <a className="text-link" href={f.file_url} target="_blank" rel="noreferrer">
                  Open document ↗
                </a>
              )}
            </article>
          ))}
        </div>
      )}
      {!loading && message && <p className="dash-status">{message}</p>}
      <FloatingTabBar active="docs" />
    </main>
  );
}

