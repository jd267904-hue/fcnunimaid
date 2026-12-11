'use client';
import Link from 'next/link';
import { ReactNode, useState } from 'react';
import { supabase } from '@/lib/supabase';
import {
  Home,
  BookOpen,
  MessageCircle,
  UserRound,
  ChevronLeft,
  Info,
  ArrowRight,
  MapPin,
  CalendarDays,
} from 'lucide-react';

export const fcnRoutes = {
  home: '/',
  docs: '/learning',
  chat: '/community',
  profile: '/dashboard',
  events: '/events',
  cbt: '/cbt',
  announcements: '/announcements',
  files: '/files',
  gallery: '/gallery',
};

export function FcnCrest({
  size = 44,
  className = '',
  hd = false,
}: {
  size?: number;
  className?: string;
  hd?: boolean;
}) {
  return (
    <img
      src={hd ? '/fcn-logo.png' : '/fcn-mark.png'}
      alt="FCN Unimaid official crest"
      width={size}
      height={size}
      className={className ? `fcn-crest-img ${className}` : 'fcn-crest-img'}
      style={{ width: size, height: size, objectFit: 'contain' }}
      referrerPolicy="no-referrer"
    />
  );
}

export function IconButton({ href, label, children }: { href?: string; label: string; children: ReactNode }) {
  const content = (
    <span className="fcn-icon-button" aria-label={label} title={label}>
      {children}
    </span>
  );
  return href ? (
    <Link href={href} aria-label={label}>
      {content}
    </Link>
  ) : (
    <button type="button" aria-label={label}>
      {content}
    </button>
  );
}

export function GlassCard({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={'fcn-glass-card ' + className}>{children}</section>;
}

export function PillButton({
  href,
  children,
  secondary = false,
}: {
  href: string;
  children: ReactNode;
  secondary?: boolean;
}) {
  return (
    <Link className={'fcn-pill-button' + (secondary ? ' secondary' : '')} href={href}>
      {children}
    </Link>
  );
}

export function Chip({ children, active = false }: { children: ReactNode; active?: boolean }) {
  return <span className={'fcn-chip' + (active ? ' active' : '')}>{children}</span>;
}

export function SectionHeader({ title, href }: { title: string; href?: string }) {
  return (
    <div className="fcn-section-heading">
      <h2>{title}</h2>
      {href && (
        <Link href={href} aria-label={'See ' + title}>
          <ArrowRight size={17} />
        </Link>
      )}
    </div>
  );
}

export function FloatingTabBar({ active = 'home' }: { active?: string }) {
  const items = [
    ['home', 'Home', fcnRoutes.home, Home],
    ['docs', 'Study', fcnRoutes.docs, BookOpen],
    ['chat', 'Community', fcnRoutes.chat, MessageCircle],
    ['profile', 'Portal', fcnRoutes.profile, UserRound],
  ] as const;

  return (
    <nav className="fcn-floating-nav" aria-label="Main navigation">
      {items.map(([key, label, url, Icon]) => {
        const isActive = active === key;
        return (
          <Link
            href={url}
            key={key}
            className={isActive ? 'selected' : ''}
            aria-label={label}
            aria-current={isActive ? 'page' : undefined}
            title={label}
          >
            <span className="fcn-nav-ico">
              <Icon size={18} strokeWidth={2.15} />
            </span>
            <small>{label}</small>
          </Link>
        );
      })}
    </nav>
  );
}

export function ScreenHeader({ title, back = '/dashboard' }: { title: string; back?: string }) {
  return (
    <header className="fcn-screen-header">
      <IconButton href={back} label="Go back">
        <ChevronLeft size={20} />
      </IconButton>
      <strong>{title}</strong>
      <IconButton href="/announcements" label="Information">
        <Info size={18} />
      </IconButton>
    </header>
  );
}

export function StatusBadge({ children }: { children: ReactNode }) {
  return <span className="fcn-status-badge">{children}</span>;
}

export function AvatarStack() {
  return (
    <div className="fcn-avatar-stack">
      <span>F</span>
      <span>C</span>
      <span>N</span>
      <b>50+</b>
    </div>
  );
}

export function FeatureHero({
  eyebrow,
  title,
  subtitle,
  href,
  label,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  href: string;
  label: string;
}) {
  return (
    <GlassCard className="fcn-feature-hero">
      <div className="fcn-hero-orbit" />
      <StatusBadge>{eyebrow}</StatusBadge>
      <h1>{title}</h1>
      <p>{subtitle}</p>
      <PillButton href={href}>
        {label}
        <ArrowRight size={17} />
      </PillButton>
    </GlassCard>
  );
}

export function ImmersivePostFrame({ children }: { children: ReactNode }) {
  return (
    <div className="fcn-immersive-frame">
      <div className="fcn-immersive-gradient" />
      <div className="fcn-immersive-content">{children}</div>
    </div>
  );
}

export function EventMeta({ date, location }: { date: string; location?: string | null }) {
  return (
    <div className="fcn-event-meta">
      <Chip>
        <CalendarDays size={13} />
        {date}
      </Chip>
      {location && (
        <Chip>
          <MapPin size={13} />
          {location}
        </Chip>
      )}
    </div>
  );
}

export function SecureFileButton({
  table,
  id,
  label,
}: {
  table: 'file_records' | 'study_materials';
  id: string;
  label: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function open() {
    if (!supabase) {
      setError('File access is not configured.');
      return;
    }
    setBusy(true);
    setError('');
    const { data, error: invokeError } = await supabase.functions.invoke('fcn-private-file-link', {
      body: { table, id },
    });
    if (invokeError || !data?.url) {
      setError(data?.error ?? invokeError?.message ?? 'Could not open this file.');
      setBusy(false);
      return;
    }
    window.location.assign(data.url);
    setBusy(false);
  }

  return (
    <span className="fcn-secure-file">
      <button type="button" onClick={() => void open()} disabled={busy}>
        {busy ? 'Preparing secure link…' : label}
      </button>
      {error && <small role="status">{error}</small>}
    </span>
  );
}
