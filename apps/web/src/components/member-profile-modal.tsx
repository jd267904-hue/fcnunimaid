'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Briefcase,
  CalendarDays,
  Clock,
  ExternalLink,
  GraduationCap,
  IdCard,
  MessageCircle,
  Settings,
  ShieldCheck,
  UserCheck,
  UserMinus,
  UserPlus,
  UserRound,
  X,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { optimizeCloudinaryImage, whatsappChatUrl } from '@/lib/fcn-contact';
import { notifyFCN } from '@/components/fcn-toast';

export type SocialMemberProfile = {
  id: string;
  display_name: string;
  bio: string | null;
  avatar_url: string | null;
  cover_url: string | null;
  current_level: string | null;
  department?: string | null;
  membership_status?: string | null;
  graduation_session?: string | null;
  workplace_or_specialty?: string | null;
  exco_office?: string | null;
  registration_number?: string | null;
  show_registration_number?: boolean;
  phone: string | null;
  allow_whatsapp_contact: boolean;
  allow_friend_requests: boolean;
  created_at: string;
  connection_status: 'none' | 'friends' | 'pending_sent' | 'pending_received';
  outgoing_request_id: string | null;
  incoming_request_id: string | null;
};

type Props = {
  memberId: string | null;
  currentUserId?: string;
  onClose: () => void;
};

export default function MemberProfileModal({ memberId, currentUserId, onClose }: Props) {
  const [member, setMember] = useState<SocialMemberProfile | null>(null);
  const [uid, setUid] = useState(currentUserId ?? '');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [unavailableReason, setUnavailableReason] = useState('');

  const loadMember = useCallback(async () => {
    if (!memberId || !supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setUnavailableReason('');
    try {
      let activeUid = currentUserId ?? '';
      if (!activeUid) {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        activeUid = user?.id ?? '';
      }
      setUid(activeUid);

      const { data, error } = await supabase.rpc('get_member_profile', { p_member_id: memberId });
      if (error) {
        setMember(null);
        setUnavailableReason('Unable to load this profile right now.');
        return;
      }
      const row = (data ?? [])[0] as SocialMemberProfile | undefined;
      if (!row) {
        setMember(null);
        setUnavailableReason('This member has chosen to keep their profile private.');
        return;
      }
      setMember(row);
    } finally {
      setLoading(false);
    }
  }, [memberId, currentUserId]);

  useEffect(() => {
    if (!memberId) return;
    void loadMember();
  }, [memberId, loadMember]);

  useEffect(() => {
    if (!memberId) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [memberId, onClose]);

  if (!memberId) return null;

  async function act(action: 'add' | 'accept' | 'decline' | 'remove' | 'cancel') {
    if (!supabase || !member || busy || !uid) return;
    setBusy(true);
    try {
      let error = null;
      if (action === 'add') {
        ({ error } = await supabase.from('friendships').insert({ requester_id: uid, addressee_id: member.id }));
      } else if (action === 'accept') {
        ({ error } = await supabase
          .from('friendships')
          .update({ status: 'accepted', updated_at: new Date().toISOString() })
          .eq('id', member.incoming_request_id ?? ''));
      } else if (action === 'decline' || action === 'cancel') {
        const reqId = action === 'decline' ? member.incoming_request_id : member.outgoing_request_id;
        ({ error } = await supabase.from('friendships').delete().eq('id', reqId ?? ''));
      } else {
        let { data } = await supabase
          .from('friendships')
          .select('id')
          .eq('status', 'accepted')
          .eq('requester_id', uid)
          .eq('addressee_id', member.id)
          .limit(1);
        if (!data?.length) {
          const reverse = await supabase
            .from('friendships')
            .select('id')
            .eq('status', 'accepted')
            .eq('requester_id', member.id)
            .eq('addressee_id', uid)
            .limit(1);
          data = reverse.data;
        }
        const edgeId = data?.[0]?.id;
        if (edgeId) ({ error } = await supabase.from('friendships').delete().eq('id', edgeId));
      }
      if (error) throw error;
      await loadMember();
      notifyFCN('Connection updated.', 'success', 'Fellowship connections');
    } catch (err) {
      notifyFCN(err instanceof Error ? err.message : 'Could not update connection.', 'error', 'Connection error');
    } finally {
      setBusy(false);
    }
  }

  function renderFriendButton() {
    if (!member || member.id === uid) return null;
    switch (member.connection_status) {
      case 'friends':
        return (
          <button type="button" className="member-connected-btn" disabled={busy} onClick={() => void act('remove')}>
            <UserMinus size={15} /> Friends · Remove
          </button>
        );
      case 'pending_sent':
        return (
          <button type="button" className="member-pending-btn" disabled={busy} onClick={() => void act('cancel')}>
            <Clock size={15} /> Request sent · Cancel
          </button>
        );
      case 'pending_received':
        return (
          <div className="member-request-actions">
            <button type="button" className="member-connect-btn" disabled={busy} onClick={() => void act('accept')}>
              <UserCheck size={15} /> Accept
            </button>
            <button type="button" className="member-decline-btn" disabled={busy} onClick={() => void act('decline')}>
              Decline
            </button>
          </div>
        );
      default:
        return (
          <button
            type="button"
            className="member-connect-btn"
            disabled={busy || !member.allow_friend_requests}
            onClick={() => void act('add')}
          >
            <UserPlus size={15} /> {member.allow_friend_requests ? 'Add friend' : 'Requests off'}
          </button>
        );
    }
  }

  const coverSrc = optimizeCloudinaryImage(member?.cover_url, 1200);
  const avatarSrc = optimizeCloudinaryImage(member?.avatar_url, 320, true);
  const isSelf = Boolean(member && uid && member.id === uid);
  const canShowReg = Boolean(member?.registration_number && (isSelf || member.show_registration_number));
  const badgeText = member?.exco_office
    ? `EXCO · ${member.exco_office}`
    : member?.membership_status === 'alumni'
      ? 'FCN Alumni'
      : member?.membership_status === 'visitor'
        ? 'Fellowship Visitor'
        : 'FCN Member';

  return (
    <div
      className="fcn-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Member profile preview"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section className="fcn-profile-modal">
        <button type="button" className="fcn-modal-close" onClick={onClose} aria-label="Close member profile">
          <X size={18} />
        </button>

        {loading ? (
          <div className="fcn-modal-skeleton">
            <div className="fcn-skeleton-line" style={{ height: 155, borderRadius: '20px 20px 0 0' }} />
            <div style={{ padding: 20, display: 'grid', gap: 12 }}>
              <div className="fcn-skeleton-line" style={{ width: '55%', height: 24, borderRadius: 8 }} />
              <div className="fcn-skeleton-line" style={{ width: '85%', height: 14, borderRadius: 6 }} />
              <div className="fcn-skeleton-line" style={{ width: '40%', height: 40, borderRadius: 999 }} />
            </div>
          </div>
        ) : member ? (
          <div className="fcn-modal-profile-body">
            <div
              className="fcn-modal-cover"
              style={
                coverSrc
                  ? { backgroundImage: `linear-gradient(180deg, rgba(6,40,20,0.08), rgba(6,40,20,0.42)), url("${coverSrc}")` }
                  : undefined
              }
            >
              {!coverSrc && (
                <div className="fcn-cover-placeholder">
                  <span>FCN UNIMAID</span>
                  <b>Faith · Knowledge · Service</b>
                </div>
              )}
              <span className="fcn-profile-member-badge">{badgeText}</span>
            </div>

            <div className="fcn-modal-header-row">
              <div className="fcn-modal-avatar">
                {avatarSrc ? <img src={avatarSrc} alt={member.display_name} /> : <UserRound size={34} />}
              </div>
              <div className="fcn-modal-header-actions">
                {isSelf ? (
                  <Link href="/profile#profile-editor" className="fcn-profile-edit-shortcut" onClick={onClose}>
                    <Settings size={15} /> Edit my profile
                  </Link>
                ) : (
                  renderFriendButton()
                )}
              </div>
            </div>

            <div className="fcn-modal-copy">
              <h2>{member.display_name}</h2>
              <p className="fcn-modal-bio">{member.bio || 'Member of the Fellowship of Christian Nurses, UNIMAID chapter.'}</p>

              <div className="fcn-profile-facts" style={{ justifyContent: 'flex-start' }}>
                {member.current_level && (
                  <span>
                    <GraduationCap size={14} /> {member.current_level} Level · {member.department || 'Nursing Science'}
                  </span>
                )}
                {member.graduation_session && (
                  <span>
                    <GraduationCap size={14} /> Class of {member.graduation_session}
                  </span>
                )}
                {member.workplace_or_specialty && (
                  <span>
                    <Briefcase size={14} /> {member.workplace_or_specialty}
                  </span>
                )}
                {canShowReg && (
                  <span>
                    <IdCard size={14} /> {member.registration_number}
                  </span>
                )}
                <span>
                  <CalendarDays size={14} /> Joined {new Date(member.created_at).toLocaleDateString()}
                </span>
              </div>
            </div>

            <div className="fcn-modal-contact-box">
              {member.phone && member.allow_whatsapp_contact ? (
                <a
                  href={whatsappChatUrl(member.phone, member.display_name)}
                  target="_blank"
                  rel="noreferrer"
                  className="fcn-whatsapp-cta"
                >
                  <MessageCircle size={17} /> Chat on WhatsApp · {member.phone}
                </a>
              ) : (
                <div className="fcn-modal-private-note">
                  <ShieldCheck size={16} />
                  <span>WhatsApp contact is kept private by this member.</span>
                </div>
              )}

              <Link href={`/members/${member.id}`} className="fcn-modal-full-link" onClick={onClose}>
                Open full profile <ExternalLink size={14} />
              </Link>
            </div>
          </div>
        ) : (
          <div className="fcn-modal-empty">
            <ShieldCheck size={32} />
            <h2>Profile unavailable</h2>
            <p>{unavailableReason || 'This member profile could not be displayed.'}</p>
            <button type="button" className="primary-btn" onClick={onClose}>
              Back to feed
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
