'use client';

import Link from 'next/link';

export default function NotFound() {
  return (
    <main style={{ minHeight: '70vh', display: 'grid', placeItems: 'center', padding: 32, textAlign: 'center' }}>
      <div>
        <h1>Page not found</h1>
        <p style={{ margin: '12px 0 20px', color: 'var(--fcn-muted)' }}>This fellowship page is not available or has moved.</p>
        <Link href="/" style={{ color: 'var(--fcn-primary-dark)', fontWeight: 700 }}>
          Return to FCN Unimaid ↗
        </Link>
      </div>
    </main>
  );
}
