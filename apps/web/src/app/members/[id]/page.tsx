'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  Briefcase,
  CalendarDays,
  Clock,
  GraduationCap,
  IdCard,
  MessageCircle,
  Settings,
  ShieldCheck,
  UserCheck,
  UserMinus,
  UserPlus,
  UserRound,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { FloatingTabBar } from '@/components/fcn-ui';
import { SkeletonProfile } from '@/components/fcn-skeleton';
import { notifyFCN } from '@/components/fcn-toast';
import { optimizeCloudinaryImage, whatsappChatUrl } from '@/lib/fcn-contact';
import type { SocialMemberProfile } from '@/components/member-profile-modal';

export default function MemberProfilePage() {
  const params = useParams<{ id: string }>();
  const memberId = params.id;
  const [member, setMember] = useState<SocialMemberProfile | null>(null);
  const [uid, setUid] = useState('');
  const [loading, setLoading] = useState(Boolean(supabase));
  const [errorMsg, setErrorMsg] = useState(supabase ? '' : 'Member profile is unavailable.');
  const [busy, setBusy] = useState(false);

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
      const { data, error } = await supabase.rpc('get_member_profile', { p_member_id: memberId });
      if (error) {
        setErrorMsg('Unable to load this profile.');
        return;
      }
      const row = (data ?? [])[0] as SocialMemberProfile | undefined;
      if (!row) {
        setMember(null);
        setErrorMsg('This profile is private or no longer available.');
        return;
      }
      setMember(row);
      setErrorMsg('');
    } finally {
      setLoading(false);
    }
  }, [memberId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function act(action: 'add' | 'accept' | 'decline' | 'remove' | 'cancel') {
    if (!supabase || !member || busy) return;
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
        const id = action === 'decline' ? member.incoming_request_id : member.outgoing_request_id;
        ({ error } = await supabase.from('friendships').delete().eq('id', id ?? ''));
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
        const id = data?.[0]?.id;
        if (id) ({ error } = await supabase.from('friendships').delete().eq('id', id));
      }
      if (error) throw error;
      await load();
      notifyFCN('Connection updated.', 'success', 'Fellowship connections');
    } catch (e) {
      notifyFCN(e instanceof Error ? e.message : 'Could not update this connection.', 'error', 'Connection error');
    } finally {
      setBusy(false);
    }
  }

  function friendAction() {
    if (!member || member.id === uid) return null;
    const disabled = busy || !member.allow_friend_requests;
    switch (member.connection_status) {
      case 'friends':
        return (
          <button type="button" className="member-connected-btn" disabled={busy} onClick={() => void act('remove')}>
            <UserMinus size={16} /> Remove friend
          </button>
        );
      case 'pending_sent':
        return (
          <button type="button" className="member-pending-btn" disabled={busy} onClick={() => void act('cancel')}>
            <Clock size={16} /> Request sent · Cancel
          </button>
        );
      case 'pending_received':
        return (
          <div className="member-request-actions">
            <button type="button" className="member-connect-btn" disabled={busy} onClick={() => void act('accept')}>
              <UserCheck size={16} /> Accept request
            </button>
            <button type="button" className="member-decline-btn" disabled={busy} onClick={() => void act('decline')}>
              Decline
            </button>
          </div>
        );
      default:
        return (
          <button type="button" className="member-connect-btn" disabled={disabled} onClick={() => void act('add')}>
            <UserPlus size={16} /> {member.allow_friend_requests ? 'Add friend' : 'Friend requests off'}
          </button>
        );
    }
  }

  const isSelf = Boolean(member && uid && member.id === uid);
  const canShowReg = Boolean(member?.registration_number && (isSelf || member.show_registration_number));
  const coverSrc = optimizeCloudinaryImage(member?.cover_url, 1400);
  const avatarSrc = optimizeCloudinaryImage(member?.avatar_url, 320, true);
  const badgeText = member?.exco_office
    ? `EXCO · ${member.exco_office}`
    : member?.membership_status === 'alumni'
      ? 'FCN Alumni'
      : member?.membership_status === 'visitor'
        ? 'Fellowship Visitor'
        : 'FCN Member';

  return (
    <main className="member-page fcn-public-profile-page">
      <header className="topbar">
        <Link href="/members" className="brand">
          <span className="brand-mark">FCN</span>
          <span>
            <b>FCN Unimaid</b>
            <small>Member profile</small>
          </span>
        </Link>
        <Link href="/members" className="text-link">
          <ArrowLeft size={14} /> Members
        </Link>
      </header>

      {loading ? (
        <SkeletonProfile />
      ) : member ? (
        <>
          <section className="fcn-social-profile">
            <div
              className="fcn-profile-cover"
              style={
                coverSrc
                  ? { backgroundImage: 'linear-gradient(180deg,transparent 50%,rgba(5,35,18,.35)),url("' + coverSrc + '")' }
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

            <div className="fcn-profile-identity">
              <div className="fcn-profile-avatar-wrap">
                <div className="fcn-profile-avatar">
                  {avatarSrc ? <img src={avatarSrc} alt={member.display_name} fetchPriority="high" /> : <UserRound size={38} />}
                </div>
              </div>
              <div className="fcn-profile-identity-copy">
                <h1>{member.display_name}</h1>
                <p>{member.bio || 'A member of the FCN Unimaid family.'}</p>
                <div className="fcn-profile-facts">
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

              {isSelf ? (
                <Link href="/profile#profile-editor" className="fcn-profile-edit-shortcut">
                  <Settings size={15} /> Edit profile
                </Link>
              ) : (
                <div className="fcn-public-profile-action">{friendAction()}</div>
              )}
            </div>
          </section>

          {member.phone && member.allow_whatsapp_contact ? (
            <section className="fcn-profile-contact">
              <div>
                <MessageCircle size={18} />
                <span>
                  <b>WhatsApp contact</b>
                  <small>Direct chat tagged from FCN Unimaid</small>
                </span>
              </div>
              <span>{member.phone}</span>
              <a href={whatsappChatUrl(member.phone, member.display_name)} target="_blank" rel="noreferrer">
                <MessageCircle size={15} /> Chat on WhatsApp
              </a>
            </section>
          ) : (
            <section className="fcn-profile-contact">
              <div>
                <ShieldCheck size={17} />
                <span>
                  <b>Contact details</b>
                  <small>WhatsApp contact is kept private by this member</small>
                </span>
              </div>
            </section>
          )}
        </>
      ) : (
        <section className="fcn-public-profile-empty">
          <ShieldCheck size={34} />
          <h1>Profile unavailable</h1>
          <p>{errorMsg || 'This member has chosen to keep their profile private.'}</p>
          <Link href="/members" className="primary-btn">
            Back to members
          </Link>
        </section>
      )}

      <FloatingTabBar active="profile" />
    </main>
  );
}