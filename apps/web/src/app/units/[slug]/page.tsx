'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { CalendarDays, CheckCircle2, FileText, Layers, UserPlus, Users } from 'lucide-react';
import { FloatingTabBar } from '@/components/fcn-ui';
import { SkeletonSectionRows } from '@/components/fcn-skeleton';
import { notifyFCN } from '@/components/fcn-toast';
import { supabase } from '@/lib/supabase';
import { DEFAULT_UNITS, getUnitImage, type FcnUnit } from '@/lib/fcn-data';

type UnitMember = { id: string; member_id: string; member_name: string; unit_role: string; joined_at: string };
type UnitUpdate = { id: string; kind: string; title: string; body: string | null; media_url: string | null; created_at: string };

export default function UnitDetailPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;

  const [unit, setUnit] = useState<FcnUnit | null>(() => DEFAULT_UNITS.find((u) => u.slug === slug) ?? null);
  const [members, setMembers] = useState<UnitMember[]>([]);
  const [updates, setUpdates] = useState<UnitUpdate[]>([]);
  const [userId, setUserId] = useState('');
  const [userName, setUserName] = useState('');
  const [joined, setJoined] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loadingData, setLoadingData] = useState(Boolean(supabase));
  const [status, setStatus] = useState('');

  const load = useCallback(async () => {
    if (!supabase) return;
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        setUserId(user.id);
        const { data: prof } = await supabase.from('profiles').select('display_name').eq('id', user.id).maybeSingle();
        if (prof?.display_name) setUserName(prof.display_name);
      }

      const { data: unitRow } = await supabase
        .from('fcn_units')
        .select('id,slug,name,tagline,description,objectives,coordinator_name,meeting_schedule,status')
        .eq('slug', slug)
        .maybeSingle();

      const activeUnit: FcnUnit | null = unitRow
        ? {
            ...(unitRow as FcnUnit),
            objectives: Array.isArray(unitRow.objectives) ? (unitRow.objectives as string[]) : [],
          }
        : DEFAULT_UNITS.find((u) => u.slug === slug) ?? null;
      setUnit(activeUnit);

      if (unitRow?.id) {
        const [{ data: uUpdates }, { data: uMembers }] = await Promise.all([
          supabase
            .from('unit_updates')
            .select('id,kind,title,body,media_url,created_at')
            .eq('unit_id', unitRow.id)
            .order('created_at', { ascending: false })
            .limit(30),
          user
            ? supabase
                .from('unit_members')
                .select('id,member_id,member_name,unit_role,joined_at')
                .eq('unit_id', unitRow.id)
                .order('joined_at', { ascending: false })
            : Promise.resolve({ data: [] }),
        ]);
        setUpdates((uUpdates ?? []) as UnitUpdate[]);
        const memRows = (uMembers ?? []) as UnitMember[];
        setMembers(memRows);
        if (user) setJoined(memRows.some((m) => m.member_id === user.id));
      }
    } finally {
      setLoadingData(false);
    }
  }, [slug]);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggleMembership() {
    if (!supabase || !unit) return;
    if (!userId) {
      window.location.href = '/login';
      return;
    }
    setBusy(true);
    setStatus('');
    try {
      if (joined) {
        const { error } = await supabase.from('unit_members').delete().eq('unit_id', unit.id).eq('member_id', userId);
        if (error) throw error;
        setJoined(false);
        notifyFCN(`You left ${unit.name}.`, 'info', 'Unit membership updated');
      } else {
        const { error } = await supabase.from('unit_members').insert({
          unit_id: unit.id,
          member_id: userId,
          member_name: userName || 'Fellowship Member',
          unit_role: 'member',
        });
        if (error) throw error;
        setJoined(true);
        notifyFCN(`Welcome to ${unit.name}!`, 'success', 'Joined unit');
      }
      await load();
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Run the latest Supabase migration to enable unit membership.';
      setStatus(msg);
      notifyFCN(msg, 'error', 'Unit action could not complete');
    } finally {
      setBusy(false);
    }
  }

  if (!unit) {
    return (
      <main className="member-page">
        <header className="topbar">
          <Link href="/units" className="brand">
            <span className="brand-mark">FCN</span>
            <span>
              <b>FCN Unimaid</b>
              <small>Units</small>
            </span>
          </Link>
          <Link href="/units" className="text-link">
            ← All units
          </Link>
        </header>
        <div className="empty-state" style={{ marginTop: 32 }}>
          <h2>Unit not found</h2>
          <p>This unit may have been archived or renamed by an administrator.</p>
        </div>
      </main>
    );
  }

  return (
    <main className="member-page">
      <header className="topbar">
        <Link href="/units" className="brand">
          <span className="brand-mark">FCN</span>
          <span>
            <b>FCN Unimaid</b>
            <small>{unit.name}</small>
          </span>
        </Link>
        <Link href="/units" className="text-link">
          ← All units
        </Link>
      </header>

      <section className="fcn-unit-hero-banner fcn-reveal">
        <img
          src={getUnitImage(unit.slug)}
          alt=""
          aria-hidden="true"
          className="fcn-spotlight-bg"
          referrerPolicy="no-referrer"
        />
        <div className="fcn-unit-visual-scrim" aria-hidden="true" />
        <span className="eyebrow">
          <Layers size={13} style={{ marginRight: 6 }} />
          FCN UNIT &amp; DEPARTMENT
        </span>
        <h1>{unit.name}</h1>
        <p>{unit.description}</p>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 18, alignItems: 'center' }}>
          {unit.coordinator_name && <span className="fcn-status-badge">Coordinator: {unit.coordinator_name}</span>}
          {unit.meeting_schedule && (
            <span className="fcn-status-badge">
              <CalendarDays size={12} /> {unit.meeting_schedule}
            </span>
          )}
          <button type="button" className="primary-btn" disabled={busy} onClick={() => void toggleMembership()}>
            {joined ? (
              <>
                <CheckCircle2 size={16} /> Member of this unit (Leave)
              </>
            ) : (
              <>
                <UserPlus size={16} /> {userId ? 'Join this unit' : 'Sign in to join unit'}
              </>
            )}
          </button>
        </div>
      </section>

      {status && <p className="form-notice">{status}</p>}

      <article className="announcement-card">
        <span className="eyebrow">UNIT OBJECTIVES</span>
        <h2>Core focus &amp; mandate</h2>
        <ul className="fcn-clean-list">
          {unit.objectives.map((obj) => (
            <li key={obj}>{obj}</li>
          ))}
        </ul>
      </article>

      <article className="announcement-card">
        <span className="eyebrow">ANNOUNCEMENTS · ACTIVITIES · RESOURCES · MEDIA</span>
        <h2>Unit updates &amp; activities</h2>
        {loadingData ? (
          <div style={{ marginTop: 12 }}>
            <SkeletonSectionRows count={2} />
          </div>
        ) : updates.length > 0 ? (
          <div className="admin-content-list" style={{ marginTop: 12 }}>
            {updates.map((u) => (
              <article key={u.id}>
                <div>
                  <span className="fcn-status-badge">{u.kind.toUpperCase()}</span>
                  <h3>{u.title}</h3>
                  {u.body && <p>{u.body}</p>}
                  <small className="file-meta">{new Date(u.created_at).toLocaleDateString()}</small>
                </div>
                {u.media_url && (
                  <a href={u.media_url} target="_blank" rel="noreferrer" className="text-link">
                    Open resource ↗
                  </a>
                )}
              </article>
            ))}
          </div>
        ) : (
          <p className="file-meta">
            Unit announcements, upcoming activities, and study/ministry resources posted by the coordinator appear here.
          </p>
        )}
      </article>

      <article className="announcement-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <span className="eyebrow">
              <Users size={13} style={{ marginRight: 6 }} />
              UNIT MEMBERS
            </span>
            <h2 style={{ margin: '6px 0' }}>Active members ({loadingData ? '…' : members.length})</h2>
          </div>
          <Link href="/exco/reports" className="text-link">
            <FileText size={14} style={{ marginRight: 6 }} />
            EXCO unit reports ↗
          </Link>
        </div>
        {loadingData ? (
          <div style={{ marginTop: 12 }}>
            <SkeletonSectionRows count={2} />
          </div>
        ) : userId ? (
          members.length > 0 ? (
            <div className="admin-content-list" style={{ marginTop: 12 }}>
              {members.map((m) => (
                <article key={m.id}>
                  <div>
                    <b>{m.member_name}</b>
                    <p>{m.unit_role.toUpperCase()}</p>
                  </div>
                  <Link href={`/members/${m.member_id}`} className="text-link">
                    Profile ↗
                  </Link>
                </article>
              ))}
            </div>
          ) : (
            <p className="file-meta">Be the first active member to join this unit above.</p>
          )
        ) : (
          <p className="file-meta">
            <Link href="/login" style={{ color: 'var(--fcn-primary-dark)', fontWeight: 800 }}>
              Sign in as a fellowship member
            </Link>{' '}
            to view unit members and join this unit.
          </p>
        )}
      </article>

      <FloatingTabBar active="home" />
    </main>
  );
}
