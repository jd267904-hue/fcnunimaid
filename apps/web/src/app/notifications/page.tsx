'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Bell, BellRing, CheckCheck, CalendarDays, MessageCircle, Heart, Megaphone, ArrowUpRight } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { FloatingTabBar } from '@/components/fcn-ui';
import { SkeletonSectionRows } from '@/components/fcn-skeleton';

type Notice = { id: string; event_type: string; title: string; body: string; href: string; read_at: string | null; created_at: string };

function NoticeIcon({ type }: { type: string }) {
  const props = { size: 19 };
  if (type === 'post_comment') return <MessageCircle {...props} />;
  if (type === 'post_like') return <Heart {...props} />;
  if (type === 'event') return <CalendarDays {...props} />;
  if (type === 'announcement') return <Megaphone {...props} />;
  return <Bell {...props} />;
}

export default function NotificationsPage() {
  const [items, setItems] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [status, setStatus] = useState(supabase ? '' : 'Notifications are unavailable.');
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState<'all' | 'announcement' | 'event' | 'community'>('all');
  const [pushState, setPushState] = useState<string>('default');

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setPushState(Notification.permission);
    }
  }, []);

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
      const { data, error } = await supabase
        .from('notifications')
        .select('id,event_type,title,body,href,read_at,created_at')
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) {
        setStatus('Could not load notifications: ' + error.message);
        return;
      }
      setItems((data ?? []) as Notice[]);
      setStatus((data ?? []).length ? '' : 'You are all caught up. New fellowship activity will appear here.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let channel: ReturnType<NonNullable<typeof supabase>['channel']> | undefined;
    let active = true;
    void load();
    void (async () => {
      if (!supabase) return;
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!active || !user) return;
      channel = supabase
        .channel('fcn-notifications-' + user.id)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: 'recipient_id=eq.' + user.id }, () => {
          void load();
        })
        .subscribe();
    })();
    return () => {
      active = false;
      if (channel && supabase) void supabase.removeChannel(channel);
    };
  }, [load]);

  async function enableDeviceAlerts() {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setStatus('Browser notifications are not supported on this device.');
      return;
    }
    const permission = await Notification.requestPermission();
    setPushState(permission);
    if (permission === 'granted') {
      try {
        const reg = await navigator.serviceWorker?.ready;
        if (reg) {
          await reg.showNotification('FCN Unimaid Alerts Active', {
            body: 'You will now receive important fellowship announcements and programme reminders.',
            icon: '/pwa-192x192.png',
          });
        }
      } catch {
        // ignore
      }
    }
  }

  async function markRead(id: string) {
    if (!supabase) return;
    const { error } = await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', id);
    if (!error) setItems((rows) => rows.map((n) => (n.id === id ? { ...n, read_at: new Date().toISOString() } : n)));
  }

  async function markAll() {
    if (!supabase) return;
    setBusy(true);
    const { error } = await supabase.from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null);
    if (error) setStatus(error.message);
    else setItems((rows) => rows.map((n) => ({ ...n, read_at: n.read_at ?? new Date().toISOString() })));
    setBusy(false);
  }

  const filtered = useMemo(() => {
    if (filter === 'all') return items;
    if (filter === 'announcement') return items.filter((n) => n.event_type === 'announcement');
    if (filter === 'event') return items.filter((n) => n.event_type === 'event');
    return items.filter((n) => n.event_type === 'post_comment' || n.event_type === 'post_like' || n.event_type === 'friend_request');
  }, [items, filter]);

  const unread = items.filter((n) => !n.read_at).length;

  return (
    <main className="member-page">
      <header className="topbar">
        <Link href="/dashboard" className="brand">
          <span className="brand-mark">FCN</span>
          <span>
            <b>FCN Unimaid</b>
            <small>Notifications</small>
          </span>
        </Link>
        <Link href="/dashboard" className="text-link">
          ← Dashboard
        </Link>
      </header>

      <section className="member-heading notification-heading">
        <span className="eyebrow">Stay Connected</span>
        <h1>
          Your <em>updates.</em>
        </h1>
        <p>Announcements, upcoming programmes, prayer alerts, and community interactions.</p>
        <div className="notification-summary">
          <span>
            <b>{unread}</b> unread
          </span>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {pushState !== 'granted' && (
              <button type="button" onClick={() => void enableDeviceAlerts()}>
                <BellRing size={16} /> Enable device alerts
              </button>
            )}
            <button onClick={() => void markAll()} disabled={!unread || busy}>
              <CheckCheck size={16} />
              {busy ? 'Updating…' : 'Mark all as read'}
            </button>
          </div>
        </div>
      </section>

      <div className="cbt-filter-row" role="tablist" aria-label="Filter notifications">
        {(
          [
            ['all', 'All updates'],
            ['announcement', 'Announcements'],
            ['event', 'Programmes & Events'],
            ['community', 'Community'],
          ] as const
        ).map(([val, label]) => (
          <button key={val} type="button" className={'cbt-filter-pill' + (filter === val ? ' active' : '')} onClick={() => setFilter(val)}>
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <SkeletonSectionRows count={5} />
      ) : (
        <>
          <section className="notification-list">
            {filtered.map((n) => (
              <article className={'notification-item' + (!n.read_at ? ' unread' : '')} key={n.id}>
                <span className="notification-icon">
                  <NoticeIcon type={n.event_type} />
                </span>
                <div className="notification-copy">
                  <b>{n.title}</b>
                  <p>{n.body}</p>
                  <small>{new Date(n.created_at).toLocaleString()}</small>
                </div>
                <div className="notification-actions">
                  {!n.read_at && (
                    <button aria-label="Mark as read" onClick={() => void markRead(n.id)}>
                      <CheckCheck size={17} />
                    </button>
                  )}
                  <Link
                    href={n.href || '/notifications'}
                    onClick={() => {
                      if (!n.read_at) void markRead(n.id);
                    }}
                    aria-label="Open update"
                  >
                    <ArrowUpRight size={18} />
                  </Link>
                </div>
              </article>
            ))}
          </section>

          {!filtered.length && (
            <div className="directory-empty">
              <Bell size={28} />
              <b>No notifications in this category</b>
              <span>{status || 'Updates matching this filter will appear here.'}</span>
            </div>
          )}
        </>
      )}
      <FloatingTabBar active="profile" />
    </main>
  );
}