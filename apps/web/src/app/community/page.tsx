'use client';

import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Heart, ImagePlus, MessageCircle, Send, Share2, UserRound, Users, X } from 'lucide-react';
import { FloatingTabBar } from '@/components/fcn-ui';
import { SkeletonFeed } from '@/components/fcn-skeleton';
import { notifyFCN } from '@/components/fcn-toast';
import MemberProfileModal from '@/components/member-profile-modal';
import RichContent, { richText } from '@/components/rich-content';
import { supabase } from '@/lib/supabase';
import ThemeToggle from '@/components/theme-toggle';
import { uploadCloudinaryFile } from '@/lib/cloudinary-upload';
import { optimizeMediaForUpload } from '@/lib/media-optimization';
import { isVideoMediaUrl, optimizeCloudinaryImage, safeExternalHttpUrl } from '@/lib/fcn-contact';

type Post = {
  id: string;
  author_id: string;
  body: unknown;
  media_urls: unknown;
  whatsapp_discussion_url: string | null;
  created_at: string;
};

type Comment = {
  id: string;
  post_id: string;
  author_id: string;
  body: string;
  created_at: string;
};

const FCN_WHATSAPP_COMMUNITY = 'https://chat.whatsapp.com/HZIpZMMkABy7boeVaQ1pJf?s=sw&p=a&iam=2';

export default function CommunityPage() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [avatars, setAvatars] = useState<Record<string, string>>({});
  const [likes, setLikes] = useState<Record<string, number>>({});
  const [liked, setLiked] = useState<Record<string, boolean>>({});
  const [comments, setComments] = useState<Comment[]>([]);
  const [draft, setDraft] = useState('');
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaPreview, setMediaPreview] = useState('');
  const [posting, setPosting] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [commentDraft, setCommentDraft] = useState<Record<string, string>>({});
  const [uid, setUid] = useState('');
  const [myName, setMyName] = useState('Fellowship member');
  const [myAvatar, setMyAvatar] = useState('');
  const [loading, setLoading] = useState(Boolean(supabase));
  const [errorMsg, setErrorMsg] = useState(supabase ? '' : 'Supabase is not configured.');
  const [activeMemberId, setActiveMemberId] = useState<string | null>(null);
  const composerInputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    return () => {
      if (mediaPreview) URL.revokeObjectURL(mediaPreview);
    };
  }, [mediaPreview]);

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
        window.location.href = '/login';
        return;
      }
      setUid(user.id);

      const { data: selfProf } = await supabase
        .from('profiles')
        .select('display_name,avatar_url')
        .eq('id', user.id)
        .maybeSingle();
      if (selfProf) {
        setMyName(selfProf.display_name ?? 'Member');
        setMyAvatar(selfProf.avatar_url ?? '');
      }

      const { data: p, error } = await supabase
        .from('posts')
        .select('id,author_id,body,media_urls,whatsapp_discussion_url,created_at')
        .order('created_at', { ascending: false })
        .limit(40);
      if (error) {
        setErrorMsg(error.message);
        return;
      }
      const rows = (p ?? []) as Post[];
      setPosts(rows);
      setErrorMsg('');

      if (rows.length) {
        const postIds = rows.map((x) => x.id);
        const [{ data: likesRows }, { data: commentRowsRes }] = await Promise.all([
          supabase.from('post_likes').select('post_id,user_id').in('post_id', postIds),
          supabase.from('post_comments').select('id,post_id,author_id,body,created_at').in('post_id', postIds).order('created_at'),
        ]);

        const counts: Record<string, number> = {};
        const mine: Record<string, boolean> = {};
        ((likesRows ?? []) as { post_id: string; user_id: string }[]).forEach((x) => {
          counts[x.post_id] = (counts[x.post_id] ?? 0) + 1;
          if (x.user_id === user.id) mine[x.post_id] = true;
        });
        setLikes(counts);
        setLiked(mine);

        const commentRows = (commentRowsRes ?? []) as Comment[];
        setComments(commentRows);

        const allAuthorIds = [...new Set([...rows.map((x) => x.author_id), ...commentRows.map((x) => x.author_id)])];
        if (allAuthorIds.length) {
          const { data: profiles } = await supabase.rpc('get_post_author_profiles', { p_author_ids: allAuthorIds });
          const map: Record<string, string> = {};
          const photos: Record<string, string> = {};
          ((profiles ?? []) as { id: string; display_name: string | null; avatar_url: string | null }[]).forEach((x) => {
            map[x.id] = x.display_name ?? 'Fellowship member';
            if (x.avatar_url) photos[x.id] = x.avatar_url;
          });
          setNames(map);
          setAvatars(photos);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function pickMedia(file: File | null) {
    setMediaFile(file);
    if (mediaPreview) URL.revokeObjectURL(mediaPreview);
    setMediaPreview(file && file.type.startsWith('image/') ? URL.createObjectURL(file) : '');
    if (file) setComposerOpen(true);
  }

  function openComposer() {
    setComposerOpen(true);
    setTimeout(() => composerInputRef.current?.focus(), 40);
  }

  async function createPost(e: FormEvent) {
    e.preventDefault();
    if (!supabase || (!draft.trim() && !mediaFile)) return;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    setPosting(true);
    setErrorMsg('');

    let media: string[] = [];
    if (mediaFile) {
      const optimizedFile = await optimizeMediaForUpload(mediaFile);
      const { data: sign, error: signError } = await supabase.functions.invoke('cloudinary-upload-signature', {
        body: { category: 'community-posts', mime_type: optimizedFile.type, file_size_bytes: optimizedFile.size },
      });
      if (signError || !sign?.signature) {
        const msg = sign?.error ?? signError?.message ?? 'Media upload is not configured.';
        notifyFCN(msg, 'error', 'Upload failed');
        setPosting(false);
        return;
      }
      try {
        const asset = await uploadCloudinaryFile(optimizedFile, sign);
        media = [asset.secure_url];
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Media upload failed.';
        notifyFCN(msg, 'error', 'Upload failed');
        setPosting(false);
        return;
      }
    }

    const { error } = await supabase.from('posts').insert({
      author_id: user.id,
      body: { markdown: draft.trim() },
      media_urls: media,
      whatsapp_discussion_url: FCN_WHATSAPP_COMMUNITY,
    });
    if (error) {
      notifyFCN(error.message, 'error', 'Could not publish post');
    } else {
      setDraft('');
      pickMedia(null);
      setComposerOpen(false);
      notifyFCN('Your fellowship post has been published.', 'success', 'Post published');
      await load();
    }
    setPosting(false);
  }

  async function toggleLike(id: string) {
    if (!supabase || !uid) return;
    if (liked[id]) {
      await supabase.from('post_likes').delete().eq('post_id', id).eq('user_id', uid);
      setLiked((x) => ({ ...x, [id]: false }));
      setLikes((x) => ({ ...x, [id]: Math.max(0, (x[id] ?? 1) - 1) }));
    } else {
      const { error } = await supabase.from('post_likes').insert({ post_id: id, user_id: uid });
      if (!error) {
        setLiked((x) => ({ ...x, [id]: true }));
        setLikes((x) => ({ ...x, [id]: (x[id] ?? 0) + 1 }));
      }
    }
  }

  async function addComment(e: FormEvent, id: string) {
    e.preventDefault();
    const body = commentDraft[id]?.trim();
    if (!supabase || !body || !uid) return;
    const { error } = await supabase.from('post_comments').insert({ post_id: id, author_id: uid, body });
    if (error) {
      notifyFCN(error.message, 'error', 'Comment not posted');
    } else {
      setCommentDraft((x) => ({ ...x, [id]: '' }));
      await load();
    }
  }

  async function share(id: string) {
    const url = window.location.origin + '/community#' + id;
    try {
      if (navigator.share) await navigator.share({ title: 'FCN Unimaid fellowship post', url });
      else {
        await navigator.clipboard.writeText(url);
        notifyFCN('Post link copied to clipboard.', 'success', 'Link copied');
      }
    } catch {
      // ignore user-cancelled share
    }
  }

  const firstName = myName.split(' ')[0] || 'Friend';

  return (
    <main className="member-page fcn-community-page">
      <header className="topbar">
        <Link href="/dashboard" className="brand">
          <span className="brand-mark">FCN</span>
          <span>
            <b>FCN Unimaid</b>
            <small>Community feed</small>
          </span>
        </Link>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <ThemeToggle />
          <Link href="/members" className="text-link">
            <Users size={14} style={{ marginRight: 5 }} /> Members
          </Link>
          <Link href="/dashboard" className="text-link">
            ← Dashboard
          </Link>
        </div>
      </header>

      <section className="member-heading">
        <span className="eyebrow">Life in Fellowship</span>
        <h1>
          Share the <em>journey.</em>
        </h1>
        <p>Encouragement, fellowship updates, testimonies, and moments worth celebrating together. Tap any photo or name to view their profile.</p>
      </section>

      {errorMsg && (
        <div className="form-notice" role="alert" style={{ marginBottom: 16 }}>
          {errorMsg}
        </div>
      )}

      <div className="fcn-feed-shell">
        <form className={`post-composer fcn-social-composer ${composerOpen ? 'is-open' : 'is-compact'}`} onSubmit={createPost}>
          {!composerOpen ? (
            <div className="fcn-composer-compact-row">
              <button
                type="button"
                className="avatar-placeholder fcn-clickable-avatar"
                onClick={() => uid && setActiveMemberId(uid)}
                aria-label="Open your profile preview"
              >
                {myAvatar ? (
                  <img src={optimizeCloudinaryImage(myAvatar, 100, true)} alt={myName} />
                ) : (
                  firstName.slice(0, 1).toUpperCase()
                )}
              </button>
              <button
                type="button"
                className="fcn-composer-trigger"
                onClick={openComposer}
              >
                Share a thought or update, {firstName}…
              </button>
              <label className="fcn-composer-quick-media" title="Add photo or video">
                <ImagePlus size={18} />
                <span className="fcn-sr-sm">Photo</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm"
                  onChange={(e) => pickMedia(e.target.files?.[0] ?? null)}
                />
              </label>
            </div>
          ) : (
            <>
              <div className="fcn-composer-top">
                <button
                  type="button"
                  className="avatar-placeholder fcn-clickable-avatar"
                  onClick={() => uid && setActiveMemberId(uid)}
                  aria-label="Open your profile preview"
                >
                  {myAvatar ? (
                    <img src={optimizeCloudinaryImage(myAvatar, 120, true)} alt={myName} />
                  ) : (
                    firstName.slice(0, 1).toUpperCase()
                  )}
                </button>
                <textarea
                  ref={composerInputRef}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={`Share encouragement or a fellowship update, ${firstName}…`}
                  rows={2}
                  maxLength={4000}
                />
              </div>

              {mediaPreview && (
                <div className="fcn-composer-preview">
                  <img src={mediaPreview} alt="Selected upload preview" />
                  <button type="button" onClick={() => pickMedia(null)}>
                    Remove photo
                  </button>
                </div>
              )}

              {!mediaPreview && mediaFile && (
                <div className="fcn-composer-file-chip">
                  <span>{mediaFile.name} · {(mediaFile.size / 1024 / 1024).toFixed(1)} MB</span>
                  <button type="button" onClick={() => pickMedia(null)}>
                    Remove
                  </button>
                </div>
              )}

              <div className="fcn-composer-footer">
                <label className="fcn-composer-media-btn">
                  <ImagePlus size={16} /> Photo / Video
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm"
                    onChange={(e) => pickMedia(e.target.files?.[0] ?? null)}
                  />
                </label>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <button
                    type="button"
                    className="fcn-composer-cancel"
                    onClick={() => {
                      setDraft('');
                      pickMedia(null);
                      setComposerOpen(false);
                    }}
                  >
                    <X size={14} /> Cancel
                  </button>
                  <button className="primary-btn" disabled={posting || (!draft.trim() && !mediaFile)}>
                    {posting ? 'Publishing…' : 'Publish →'}
                  </button>
                </div>
              </div>
            </>
          )}
        </form>

        {loading ? (
          <SkeletonFeed count={3} />
        ) : posts.length === 0 ? (
          <section className="empty-state">
            <h2>No posts yet</h2>
            <p>Be the first to share a prayer encouragement, clinical victory, or fellowship moment above.</p>
          </section>
        ) : (
          <div className="feed-list">
            {posts.map((p) => {
              const authorName = names[p.author_id] ?? 'Fellowship member';
              const authorAvatar = avatars[p.author_id];
              const postComments = comments.filter((c) => c.post_id === p.id);
              const rawMedia = Array.isArray(p.media_urls)
                ? p.media_urls
                    .map((u) => (typeof u === 'string' ? safeExternalHttpUrl(u) : null))
                    .filter((u): u is string => Boolean(u))
                : [];
              const topicSnippet = richText(p.body).slice(0, 220);
              const origin = typeof window !== 'undefined' ? window.location.origin : '';
              const waTopicUrl = `https://wa.me/?text=${encodeURIComponent(
                `FCN Unimaid fellowship post: ${topicSnippet}${origin ? ` — View in FCN Unimaid: ${origin}/community#${p.id}` : ''} | Join FCN WhatsApp Community: ${FCN_WHATSAPP_COMMUNITY}`
              )}`;

              return (
                <article className="feed-post fcn-social-post" id={p.id} key={p.id}>
                  <header className="post-author fcn-post-author-row">
                    <button
                      type="button"
                      className="avatar-placeholder fcn-clickable-avatar"
                      onClick={() => setActiveMemberId(p.author_id)}
                      aria-label={`View ${authorName}'s profile`}
                    >
                      {authorAvatar ? (
                        <img src={optimizeCloudinaryImage(authorAvatar, 120, true)} alt={authorName} loading="lazy" />
                      ) : (
                        authorName.slice(0, 1).toUpperCase()
                      )}
                    </button>
                    <div>
                      <button
                        type="button"
                        className="fcn-clickable-name"
                        onClick={() => setActiveMemberId(p.author_id)}
                      >
                        <b>{authorName}</b>
                      </button>
                      <small>{new Date(p.created_at).toLocaleString()}</small>
                    </div>
                  </header>

                  <div className="post-body">
                    <RichContent value={p.body} />
                  </div>

                  {rawMedia.length > 0 && (
                    <div className={`post-media-grid ${rawMedia.length === 1 ? 'single' : ''}`}>
                      {rawMedia.map((url, i) =>
                        isVideoMediaUrl(url) ? (
                          <div key={url + i} className="fcn-feed-video-wrap">
                            <video src={url} controls preload="metadata" />
                          </div>
                        ) : (
                          <a key={url + i} href={url} target="_blank" rel="noreferrer">
                            <img
                              src={optimizeCloudinaryImage(url, 1200)}
                              alt="Fellowship post media"
                              loading="lazy"
                              decoding="async"
                            />
                          </a>
                        )
                      )}
                    </div>
                  )}

                  <div className="post-actions fcn-social-actions">
                    <button
                      type="button"
                      className={liked[p.id] ? 'is-liked' : ''}
                      onClick={() => void toggleLike(p.id)}
                    >
                      <Heart size={15} fill={liked[p.id] ? 'currentColor' : 'none'} />
                      {liked[p.id] ? 'Liked' : 'Like'} · {likes[p.id] ?? 0}
                    </button>
                    <button
                      type="button"
                      onClick={() => document.getElementById('comment-' + p.id)?.focus()}
                    >
                      <MessageCircle size={15} /> Comment · {postComments.length}
                    </button>
                    <button type="button" onClick={() => void share(p.id)}>
                      <Share2 size={15} /> Share
                    </button>
                    <a href={waTopicUrl} target="_blank" rel="noreferrer">
                      <MessageCircle size={15} /> Share on WhatsApp
                    </a>
                  </div>

                  <div className="comments-list fcn-comments-thread">
                    {postComments.map((c) => {
                      const commenterName = names[c.author_id] ?? 'Member';
                      const commenterAvatar = avatars[c.author_id];
                      return (
                        <div className="fcn-comment-item" key={c.id}>
                          <button
                            type="button"
                            className="fcn-comment-avatar fcn-clickable-avatar"
                            onClick={() => setActiveMemberId(c.author_id)}
                            aria-label={`View ${commenterName}'s profile`}
                          >
                            {commenterAvatar ? (
                              <img src={optimizeCloudinaryImage(commenterAvatar, 80, true)} alt={commenterName} loading="lazy" />
                            ) : (
                              <UserRound size={13} />
                            )}
                          </button>
                          <div className="fcn-comment-bubble">
                            <button
                              type="button"
                              className="fcn-clickable-name fcn-comment-author"
                              onClick={() => setActiveMemberId(c.author_id)}
                            >
                              {commenterName}
                            </button>
                            <p>{c.body}</p>
                          </div>
                        </div>
                      );
                    })}

                    <form onSubmit={(e) => addComment(e, p.id)} className="fcn-comment-form">
                      <input
                        id={'comment-' + p.id}
                        value={commentDraft[p.id] ?? ''}
                        onChange={(e) => setCommentDraft((x) => ({ ...x, [p.id]: e.target.value }))}
                        placeholder="Write a comment…"
                      />
                      <button type="submit" aria-label="Send comment">
                        <Send size={15} />
                      </button>
                    </form>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <MemberProfileModal memberId={activeMemberId} currentUserId={uid} onClose={() => setActiveMemberId(null)} />
      <FloatingTabBar active="chat" />
    </main>
  );
}
