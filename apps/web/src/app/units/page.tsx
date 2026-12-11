'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CalendarDays, Layers, UserCheck } from 'lucide-react';
import { FloatingTabBar } from '@/components/fcn-ui';
import { SkeletonCardGrid } from '@/components/fcn-skeleton';
import { supabase } from '@/lib/supabase';
import { DEFAULT_UNITS, getUnitImage, type FcnUnit } from '@/lib/fcn-data';

export default function UnitsPage() {
  const [units, setUnits] = useState<FcnUnit[]>(DEFAULT_UNITS);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    void (async () => {
      try {
        const { data, error } = await supabase
          .from('fcn_units')
          .select('id,slug,name,tagline,description,objectives,coordinator_name,meeting_schedule,status')
          .eq('status', 'active')
          .order('sort_order');
        if (!alive) return;
        if (!error && data && data.length > 0) {
          setUnits(
            data.map((row) => ({
              ...(row as FcnUnit),
              objectives: Array.isArray(row.objectives) ? (row.objectives as string[]) : [],
            }))
          );
        } else if (error && !/does not exist|schema cache/i.test(error.message)) {
          setNotice(error.message);
        }
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  return (
    <main className="member-page">
      <header className="topbar">
        <Link href="/" className="brand">
          <span className="brand-mark">FCN</span>
          <span>
            <b>FCN Unimaid</b>
            <small>Units &amp; departments</small>
          </span>
        </Link>
        <div style={{ display: 'flex', gap: 8 }}>
          <Link href="/admin/units" className="text-link">
            Manage units
          </Link>
          <Link href="/" className="text-link">
            ← Home
          </Link>
        </div>
      </header>

      <section className="member-heading">
        <span className="eyebrow">Ministry &amp; service arms</span>
        <h1>
          Units &amp; <em>departments.</em>
        </h1>
        <p>
          Every FCN member can grow and serve through our fellowship units. Open a unit to view its objectives,
          coordinator, activities, resources, and member roster.
        </p>
      </section>

      {loading ? (
        <SkeletonCardGrid count={4} columns={2} />
      ) : (
        <div className="admin-module-grid">
          {units.map((u) => (
            <Link key={u.slug} href={`/units/${u.slug}`}>
              <article className="fcn-unit-visual-card">
                <img
                  src={getUnitImage(u.slug)}
                  alt=""
                  aria-hidden="true"
                  className="fcn-spotlight-bg"
                  loading="lazy"
                  referrerPolicy="no-referrer"
                />
                <div className="fcn-unit-visual-scrim" aria-hidden="true" />
                <div>
                  <span className="eyebrow" style={{ marginBottom: 8 }}>
                    <Layers size={13} style={{ marginRight: 6 }} />
                    Fellowship unit
                  </span>
                  <h2>{u.name}</h2>
                  <p>{u.tagline || u.description}</p>
                </div>
                <div>
                  <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 12, fontSize: 12, color: 'rgba(232,247,237,0.88)' }}>
                    {u.coordinator_name && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <UserCheck size={13} /> {u.coordinator_name}
                      </span>
                    )}
                    {u.meeting_schedule && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <CalendarDays size={13} /> {u.meeting_schedule}
                      </span>
                    )}
                  </div>
                  <span style={{ marginTop: 14 }}>
                    Open unit page <ArrowRight size={13} />
                  </span>
                </div>
              </article>
            </Link>
          ))}
        </div>
      )}

      {notice && <p className="dash-status">{notice}</p>}
      <FloatingTabBar active="home" />
    </main>
  );
}
