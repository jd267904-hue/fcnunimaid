'use client';

import type { CSSProperties } from 'react';

export function SkeletonBox({
  width = '100%',
  height = 14,
  radius = 10,
  className = '',
  style,
}: {
  width?: string | number;
  height?: string | number;
  radius?: string | number;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <span
      aria-hidden="true"
      className={`fcn-skeleton-line ${className}`.trim()}
      style={{
        display: 'block',
        width,
        height,
        borderRadius: radius,
        ...style,
      }}
    />
  );
}

export function SkeletonUpdatesList({ count = 3 }: { count?: number }) {
  return (
    <div className="fcn-skeleton-list" role="status" aria-label="Loading updates" aria-busy="true">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="fcn-skeleton-update-row">
          <SkeletonBox width={index % 2 === 0 ? '82%' : '68%'} height={14} radius={8} />
          <SkeletonBox width="44%" height={11} radius={6} />
        </div>
      ))}
    </div>
  );
}

export function SkeletonCardGrid({
  count = 4,
  columns = 2,
  withBadge = true,
  lines = 3,
}: {
  count?: number;
  columns?: 2 | 3;
  withBadge?: boolean;
  lines?: number;
}) {
  return (
    <div
      className={`fcn-skeleton-grid ${columns === 3 ? 'cols-3' : 'cols-2'}`}
      role="status"
      aria-label="Loading cards"
      aria-busy="true"
    >
      {Array.from({ length: count }).map((_, index) => (
        <article key={index} className="fcn-skeleton-card">
          {withBadge && <SkeletonBox width={88} height={22} radius={999} />}
          <SkeletonBox width="78%" height={19} radius={9} />
          {Array.from({ length: lines }).map((__, lineIdx) => (
            <SkeletonBox
              key={lineIdx}
              width={lineIdx === lines - 1 ? '62%' : '96%'}
              height={12}
              radius={7}
            />
          ))}
        </article>
      ))}
    </div>
  );
}

export function SkeletonSectionRows({ count = 4 }: { count?: number }) {
  return (
    <div className="fcn-skeleton-rows" role="status" aria-label="Loading records" aria-busy="true">
      {Array.from({ length: count }).map((_, index) => (
        <article key={index} className="fcn-skeleton-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <SkeletonBox width={110} height={20} radius={999} />
            <SkeletonBox width={76} height={12} radius={6} />
          </div>
          <SkeletonBox width={index % 2 === 0 ? '72%' : '58%'} height={18} radius={8} />
          <SkeletonBox width="92%" height={13} radius={7} />
          <SkeletonBox width="52%" height={12} radius={6} />
        </article>
      ))}
    </div>
  );
}

export function SkeletonFeed({ count = 3 }: { count?: number }) {
  return (
    <div className="fcn-skeleton-rows" role="status" aria-label="Loading community feed" aria-busy="true">
      {Array.from({ length: count }).map((_, index) => (
        <article key={index} className="fcn-skeleton-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <SkeletonBox width={44} height={44} radius={999} style={{ flexShrink: 0 }} />
            <div style={{ flex: 1, display: 'grid', gap: 7 }}>
              <SkeletonBox width="45%" height={14} radius={7} />
              <SkeletonBox width="28%" height={11} radius={6} />
            </div>
          </div>
          <SkeletonBox width="96%" height={13} radius={7} />
          <SkeletonBox width="88%" height={13} radius={7} />
          <SkeletonBox width="60%" height={13} radius={7} />
          <div style={{ display: 'flex', gap: 10, paddingTop: 4 }}>
            <SkeletonBox width={76} height={30} radius={999} />
            <SkeletonBox width={88} height={30} radius={999} />
          </div>
        </article>
      ))}
    </div>
  );
}

export function SkeletonGallery({ albums = 3, photos = 6 }: { albums?: number; photos?: number }) {
  return (
    <div role="status" aria-label="Loading gallery" aria-busy="true" style={{ display: 'grid', gap: 18 }}>
      <div className="fcn-skeleton-grid cols-3">
        {Array.from({ length: albums }).map((_, i) => (
          <article key={i} className="fcn-skeleton-card">
            <SkeletonBox width={94} height={20} radius={999} />
            <SkeletonBox width="80%" height={18} radius={8} />
            <SkeletonBox width="55%" height={12} radius={6} />
          </article>
        ))}
      </div>
      <div className="fcn-skeleton-grid cols-3">
        {Array.from({ length: photos }).map((_, i) => (
          <article key={i} className="fcn-skeleton-card" style={{ padding: 12 }}>
            <SkeletonBox width="100%" height={150} radius={16} />
            <SkeletonBox width="70%" height={12} radius={6} />
          </article>
        ))}
      </div>
    </div>
  );
}

export function SkeletonProfile() {
  return (
    <div role="status" aria-label="Loading profile" aria-busy="true" style={{ display: 'grid', gap: 16 }}>
      <div className="fcn-skeleton-card" style={{ padding: 0, overflow: 'hidden' }}>
        <SkeletonBox width="100%" height={165} radius={0} />
        <div style={{ padding: 20, display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <SkeletonBox width={76} height={76} radius={999} style={{ flexShrink: 0 }} />
            <div style={{ flex: 1, display: 'grid', gap: 8 }}>
              <SkeletonBox width="54%" height={22} radius={9} />
              <SkeletonBox width="38%" height={13} radius={6} />
            </div>
          </div>
          <SkeletonBox width="92%" height={13} radius={7} />
          <SkeletonBox width="70%" height={13} radius={7} />
        </div>
      </div>
      <SkeletonSectionRows count={2} />
    </div>
  );
}

export function SkeletonDashboard() {
  return (
    <div role="status" aria-label="Loading dashboard" aria-busy="true" style={{ display: 'grid', gap: 18 }}>
      <div className="fcn-skeleton-card" style={{ padding: 24 }}>
        <SkeletonBox width={130} height={12} radius={6} />
        <SkeletonBox width="58%" height={30} radius={10} />
        <SkeletonBox width="78%" height={14} radius={7} />
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', paddingTop: 6 }}>
          <SkeletonBox width={110} height={28} radius={999} />
          <SkeletonBox width={140} height={28} radius={999} />
        </div>
      </div>
      <SkeletonCardGrid count={4} columns={2} withBadge={false} lines={2} />
    </div>
  );
}

export function SkeletonQuizSession({ options = 4 }: { options?: number }) {
  return (
    <div className="fcn-skeleton-card" role="status" aria-label="Loading practice questions" aria-busy="true">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <SkeletonBox width={120} height={20} radius={999} />
        <SkeletonBox width={72} height={12} radius={6} />
      </div>
      <SkeletonBox width="94%" height={20} radius={8} />
      <SkeletonBox width="76%" height={20} radius={8} />
      <div style={{ display: 'grid', gap: 10, paddingTop: 8 }}>
        {Array.from({ length: options }).map((_, index) => (
          <SkeletonBox key={index} width="100%" height={48} radius={14} />
        ))}
      </div>
    </div>
  );
}
