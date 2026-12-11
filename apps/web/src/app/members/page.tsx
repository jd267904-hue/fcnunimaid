'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  GraduationCap,
  MessageCircle,
  Search,
  ShieldCheck,
  UserCheck,
  UserPlus,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { FloatingTabBar } from '@/components/fcn-ui';
import { SkeletonBox, SkeletonCardGrid } from '@/components/fcn-skeleton';
import MemberProfileModal from '@/components/member-profile-modal';
import { optimizeCloudinaryImage, whatsappChatUrl } from '@/lib/fcn-contact';

type Member = {
  id: string;
  display_name: string;
  current_level: string | null;
  bio: string | null;
  avatar_url: string | null;
  phone: string | null;
  allow_whatsapp_contact: boolean;
  department?: string | null;
  membership_status?: string | null;
  exco_office?: string | null;
};

type Edge = { id: string; requester_id: string; addressee_id: string; status: 'pending' | 'accepted' };
type FriendRequest = {
  request_id: string;
  member_id: string;
  display_name: string;
  avatar_url: string | null;
  current_level: string | null;
  created_at: string;
};

export default function MembersPage() {
  const [members, setMembers] = useState<Member[]>([]);
  const [query, setQuery] = useState('');
  const [level, setLevel] = useState('all');
  const [loading, setLoading] = useState(Boolean(supabase));
  const [status, setStatus] = useState(supabase ? '' : 'Member directory is unavailable.');
  const [uid, setUid] = useState('');
  const [edges, setEdges] = useState<Edge[]>([]);
  const [incoming, setIncoming] = useState<FriendRequest[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [activeMemberId, setActiveMemberId] = useState<string | null>(null);

  async function loadConnections(userId: string) {
    if (!supabase) return;
    const [{ data, error }, { data: requests }] = await Promise.all([
      supabase
        .from('friendships')
        .select('id,requester_id,addressee_id,status')
        .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`),
      supabase.rpc('get_incoming_friend_requests'),
    ]);
    if (!error) setEdges((data ?? []) as Edge[]);
    setIncoming((requests ?? []) as FriendRequest[]);
  }

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    let alive = true;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const {
          data: { user },
        } = await supabase!.auth.getUser();
        if (!user) {
          window.location.href = '/login';
          return;
        }
        setUid(user.id);
        const { data, error } = await supabase!.rpc('search_member_directory', {
          p_query: query.trim() || null,
          p_level: level === 'all' ? null : level,
        });
        if (!alive) return;
        if (error) {
          setStatus('Could not load the directory: ' + error.message);
          return;
        }
        const rows = (data ?? []) as Member[];
        setMembers(rows);
        setStatus(`${rows.length} members`);
        await loadConnections(user.id);
      } finally {
        if (alive) setLoading(false);
      }
    }, 220);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [query, level]);

  async function respondToRequest(request: FriendRequest, accept: boolean) {
    if (!supabase || busy) return;
    setBusy(request.member_id);
    try {
      const q = supabase.from('friendships');
      const result = accept
        ? await q.update({ status: 'accepted', updated_at: new Date().toISOString() }).eq('id', request.request_id)
        : await q.delete().eq('id', request.request_id);
      if (result.error) throw result.error;
      setIncoming((x) => x.filter((r) => r.request_id !== request.request_id));
      await loadConnections(uid);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not update this friend request.');
    } finally {
      setBusy(null);
    }
  }

  function edgeFor(id: string) {
    return edges.find((e) => (e.requester_id === uid && e.addressee_id === id) || (e.addressee_id === uid && e.requester_id === id));
  }

  async function connectionAction(member: Member, action: 'default' | 'decline' = 'default') {
    if (!supabase || busy) return;
    const edge = edgeFor(member.id);
    setBusy(member.id);
    try {
      if (!edge) {
        const { data, error } = await supabase
          .from('friendships')
          .insert({ requester_id: uid, addressee_id: member.id })
          .select('id,requester_id,addressee_id,status')
          .single();
        if (error) throw error;
        if (data) setEdges((x) => [...x, data as Edge]);
      } else if (edge.status === 'pending' && edge.addressee_id === uid) {
        if (action === 'decline') {
          const { error } = await supabase.from('friendships').delete().eq('id', edge.id);
          if (error) throw error;
          setEdges((x) => x.filter((e) => e.id !== edge.id));
        } else {
          const { error } = await supabase
            .from('friendships')
            .update({ status: 'accepted', updated_at: new Date().toISOString() })
            .eq('id', edge.id);
          if (error) throw error;
          setEdges((x) => x.map((e) => (e.id === edge.id ? { ...e, status: 'accepted' } : e)));
        }
      } else if (edge.status === 'accepted' || edge.requester_id === uid) {
        const { error } = await supabase.from('friendships').delete().eq('id', edge.id);
        if (error) throw error;
        setEdges((x) => x.filter((e) => e.id !== edge.id));
      }
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not update this connection.');
    } finally {
      setBusy(null);
    }
  }

  function connectionButton(m: Member) {
    const edge = edgeFor(m.id);
    if (!edge)
      return (
        <button type="button" className="member-connect-btn" onClick={() => void connectionAction(m)} disabled={busy === m.id}>
          <UserPlus size={15} /> {busy === m.id ? 'Please wait' : 'Add friend'}
        </button>
      );
    if (edge.status === 'accepted')
      return (
        <button type="button" className="member-connected-btn" onClick={() => void connectionAction(m)} disabled={busy === m.id}>
          <UserCheck size={15} /> Friends · Remove
        </button>
      );
    if (edge.requester_id === uid)
      return (
        <button type="button" className="member-pending-btn" onClick={() => void connectionAction(m)} disabled={busy === m.id}>
          <X size={14} /> Request sent · Cancel
        </button>
      );
    return (
      <div className="member-request-actions">
        <button type="button" className="member-connect-btn" onClick={() => void connectionAction(m)} disabled={busy === m.id}>
          <Check size={15} /> Accept
        </button>
        <button type="button" className="member-decline-btn" onClick={() => void connectionAction(m, 'decline')} disabled={busy === m.id}>
          Decline
        </button>
      </div>
    );
  }

  return (
    <main className="member-page">
      <header className="topbar">
        <Link href="/dashboard" className="brand">
          <span className="brand-mark">FCN</span>
          <span>
            <b>FCN Unimaid</b>
            <small>Member directory</small>
          </span>
        </Link>
        <Link href="/profile" className="text-link">
          My profile
        </Link>
      </header>

      <section className="member-heading">
        <span className="eyebrow">Our Fellowship Family</span>
        <h1>
          Meet the <em>community.</em>
        </h1>
        <p>Find, connect, and grow with active fellowship members. Click any profile photo or name to open their full card and chat via WhatsApp.</p>
      </section>

      <section className="directory-toolbar">
        <label className="directory-search">
          <Search size={18} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name or introduction…" />
        </label>
        <label className="directory-level">
          <span>Academic level</span>
          <select value={level} onChange={(e) => setLevel(e.target.value)}>
            <option value="all">All levels</option>
            {['100', '200', '300', '400', '500'].map((v) => (
              <option key={v} value={v}>
                {v} Level
              </option>
            ))}
          </select>
        </label>
      </section>

      <div className="directory-count">
        <Users size={15} /> {loading ? <SkeletonBox width={120} height={13} radius={6} /> : status}
      </div>

      {!loading && incoming.length > 0 && (
        <section className="fcn-incoming-requests">
          <div className="fcn-incoming-heading">
            <div>
              <span className="eyebrow">Your Connections</span>
              <h2>
                Friend requests <span>{incoming.length}</span>
              </h2>
            </div>
          </div>
          {incoming.map((request) => (
            <article className="fcn-incoming-request" key={request.request_id}>
              <button
                type="button"
                className="directory-avatar fcn-clickable-avatar"
                onClick={() => setActiveMemberId(request.member_id)}
                aria-label={`View ${request.display_name}'s profile`}
              >
                {request.avatar_url ? <img src={optimizeCloudinaryImage(request.avatar_url, 160, true)} alt="" loading="lazy" /> : <UserRound size={22} />}
              </button>
              <div>
                <button type="button" className="fcn-clickable-name" onClick={() => setActiveMemberId(request.member_id)}>
                  <b>{request.display_name}</b>
                </button>
                <small>{request.current_level ? `${request.current_level} Level · ` : ''}Wants to connect with you</small>
              </div>
              <div className="member-request-actions">
                <button
                  type="button"
                  className="member-connect-btn"
                  onClick={() => void respondToRequest(request, true)}
                  disabled={busy === request.member_id}
                >
                  <Check size={14} /> Accept
                </button>
                <button
                  type="button"
                  className="member-decline-btn"
                  onClick={() => void respondToRequest(request, false)}
                  disabled={busy === request.member_id}
                >
                  Decline
                </button>
              </div>
            </article>
          ))}
        </section>
      )}

      {loading ? (
        <SkeletonCardGrid count={6} columns={3} />
      ) : (
        <>
          <section className="directory-grid">
            {members
              .filter((m) => m.id !== uid)
              .map((m) => (
                <article className="directory-card fcn-member-social-card" key={m.id}>
                  <div className="directory-card-top">
                    <button
                      type="button"
                      className="directory-avatar fcn-clickable-avatar"
                      onClick={() => setActiveMemberId(m.id)}
                      aria-label={`View ${m.display_name}'s profile`}
                    >
                      {m.avatar_url ? <img src={optimizeCloudinaryImage(m.avatar_url, 160, true)} alt="" loading="lazy" /> : <UserRound size={25} />}
                    </button>
                    {m.current_level && (
                      <span className="directory-level-pill">
                        <GraduationCap size={13} /> {m.current_level} Level
                      </span>
                    )}
                  </div>
                  <h2>
                    <button type="button" className="fcn-clickable-name" onClick={() => setActiveMemberId(m.id)}>
                      {m.display_name}
                    </button>
                  </h2>
                  <p>{m.bio || 'A member of the FCN Unimaid family.'}</p>
                  <div className="directory-card-actions">
                    <button type="button" className="directory-view-profile" onClick={() => setActiveMemberId(m.id)}>
                      <UserRound size={15} /> View profile
                    </button>
                    {m.phone && m.allow_whatsapp_contact ? (
                      <a
                        className="directory-whatsapp"
                        href={whatsappChatUrl(m.phone, m.display_name)}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`Chat with ${m.display_name} on WhatsApp`}
                      >
                        <MessageCircle size={16} /> Chat on WhatsApp
                      </a>
                    ) : (
                      <span className="directory-private">
                        <ShieldCheck size={15} /> Contact kept private
                      </span>
                    )}
                  </div>
                  <div className="fcn-member-connect-row">{connectionButton(m)}</div>
                </article>
              ))}
          </section>

          {members.filter((m) => m.id !== uid).length === 0 && (
            <div className="directory-empty">
              <Users size={28} />
              <b>No matching members found</b>
              <span>Try a different name or level filter.</span>
            </div>
          )}
        </>
      )}

      <MemberProfileModal memberId={activeMemberId} currentUserId={uid} onClose={() => setActiveMemberId(null)} />
      <FloatingTabBar active="profile" />
    </main>
  );
}