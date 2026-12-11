'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { FloatingTabBar } from '@/components/fcn-ui';
import { notifyFCN } from '@/components/fcn-toast';
import { SkeletonSectionRows } from '@/components/fcn-skeleton';
import MemberProfileModal from '@/components/member-profile-modal';

type Post = { id: string; author_id: string; body: unknown; created_at: string };
type Comment = { id: string; post_id: string; author_id: string; body: string; created_at: string };

export default function AdminCommunityPage() {
  const [ok, setOk] = useState(false);
  const [uid, setUid] = useState('');
  const [loading, setLoading] = useState(true);
  const [posts, setPosts] = useState<Post[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState('');
  const [confirmTarget, setConfirmTarget] = useState<{ type: 'post' | 'comment'; id: string } | null>(null);
  const [activeMemberId, setActiveMemberId] = useState<string | null>(null);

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
    setUid(user.id);
    const { data: p } = await supabase.from('profiles').select('role').eq('id', user.id).single();
    if (!p || !['executive', 'admin', 'super_admin'].includes(p.role)) {
      setNotice('Authorised administrator access required.');
      setLoading(false);
      return;
    }
    setOk(true);
    const [{ data: ps, error }, { data: cs }] = await Promise.all([
      supabase.from('posts').select('id,author_id,body,created_at').order('created_at', { ascending: false }).limit(100),
      supabase.from('post_comments').select('id,post_id,author_id,body,created_at').order('created_at', { ascending: false }).limit(200),
    ]);
    if (error) {
      setNotice(error.message);
      setLoading(false);
      return;
    }
    const pr = (ps ?? []) as Post[];
    const cr = (cs ?? []) as Comment[];
    setPosts(pr);
    setComments(cr);
    const ids = [...new Set([...pr.map((x) => x.author_id), ...cr.map((x) => x.author_id)])];
    if (ids.length) {
      const { data: profiles } = await supabase.from('profiles').select('id,display_name').in('id', ids);
      const map: Record<string, string> = {};
      (profiles ?? []).forEach((x) => {
        map[x.id] = x.display_name ?? 'Member';
      });
      setNames(map);
    }
    setNotice('');
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  async function removePost(id: string) {
    if (!supabase) return;
    setBusy(id);
    const { error } = await supabase.from('posts').delete().eq('id', id);
    if (error) {
      notifyFCN(error.message, 'error', 'Post not deleted');
    } else {
      notifyFCN('Post and dependent comments removed.', 'success', 'Post moderated');
      setConfirmTarget(null);
      await load();
    }
    setBusy('');
  }

  async function removeComment(id: string) {
    if (!supabase) return;
    setBusy(id);
    const { error } = await supabase.from('post_comments').delete().eq('id', id);
    if (error) {
      notifyFCN(error.message, 'error', 'Comment not deleted');
    } else {
      notifyFCN('Comment removed.', 'success', 'Comment moderated');
      setConfirmTarget(null);
      await load();
    }
    setBusy('');
  }

  return (
    <main className="member-page">
      <header className="topbar">
        <Link href="/admin" className="brand">
          <span className="brand-mark">FCN</span>
          <span>
            <b>FCN Unimaid</b>
            <small>Admin · Community moderation</small>
          </span>
        </Link>
        <Link href="/admin" className="text-link">
          ← Admin home
        </Link>
      </header>

      <section className="member-heading">
        <span className="eyebrow">Safe fellowship space</span>
        <h1>
          Community <em>moderation.</em>
        </h1>
        <p>Review member posts and comments. Tap any author name to inspect their profile, or moderate content cleanly.</p>
      </section>

      {loading && <SkeletonSectionRows count={5} />}

      {!loading && ok && (
        <>
          <h2>Posts ({posts.length})</h2>
          <div className="admin-content-list">
            {posts.map((p) => {
              const isConfirming = confirmTarget?.type === 'post' && confirmTarget.id === p.id;
              return (
                <article key={p.id}>
                  <div>
                    <button type="button" className="fcn-clickable-name" onClick={() => setActiveMemberId(p.author_id)}>
                      <b>{names[p.author_id] ?? 'Member'}</b>
                    </button>
                    <p>
                      {typeof p.body === 'object' && p.body && 'markdown' in p.body
                        ? String((p.body as { markdown: unknown }).markdown)
                        : 'Media or rich-content post'}
                    </p>
                    <small>{new Date(p.created_at).toLocaleString()}</small>
                  </div>
                  {isConfirming ? (
                    <div className="fcn-confirm-inline">
                      <button type="button" className="fcn-danger-btn" disabled={Boolean(busy)} onClick={() => void removePost(p.id)}>
                        {busy === p.id ? 'Removing…' : 'Confirm delete'}
                      </button>
                      <button type="button" className="text-link" disabled={Boolean(busy)} onClick={() => setConfirmTarget(null)}>
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="text-link"
                      disabled={Boolean(busy)}
                      onClick={() => setConfirmTarget({ type: 'post', id: p.id })}
                    >
                      Delete post
                    </button>
                  )}
                </article>
              );
            })}
            {posts.length === 0 && (
              <div className="empty-state">
                <h2>No community posts yet</h2>
                <p>Published member posts will appear here for review.</p>
              </div>
            )}
          </div>

          <h2 style={{ marginTop: 28 }}>Comments ({comments.length})</h2>
          <div className="admin-content-list">
            {comments.map((c) => {
              const isConfirming = confirmTarget?.type === 'comment' && confirmTarget.id === c.id;
              return (
                <article key={c.id}>
                  <div>
                    <button type="button" className="fcn-clickable-name" onClick={() => setActiveMemberId(c.author_id)}>
                      <b>{names[c.author_id] ?? 'Member'}</b>
                    </button>
                    <p>{c.body}</p>
                    <small>{new Date(c.created_at).toLocaleString()}</small>
                  </div>
                  {isConfirming ? (
                    <div className="fcn-confirm-inline">
                      <button type="button" className="fcn-danger-btn" disabled={Boolean(busy)} onClick={() => void removeComment(c.id)}>
                        {busy === c.id ? 'Removing…' : 'Confirm delete'}
                      </button>
                      <button type="button" className="text-link" disabled={Boolean(busy)} onClick={() => setConfirmTarget(null)}>
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="text-link"
                      disabled={Boolean(busy)}
                      onClick={() => setConfirmTarget({ type: 'comment', id: c.id })}
                    >
                      Delete comment
                    </button>
                  )}
                </article>
              );
            })}
            {comments.length === 0 && (
              <div className="empty-state">
                <h2>No comments yet</h2>
                <p>Member comments on community posts will appear here.</p>
              </div>
            )}
          </div>
        </>
      )}

      {!loading && notice && <p className="dash-status">{notice}</p>}
      <MemberProfileModal memberId={activeMemberId} currentUserId={uid} onClose={() => setActiveMemberId(null)} />
      <FloatingTabBar active="profile" />
    </main>
  );
}