'use client';
import { FloatingTabBar, SecureFileButton } from '@/components/fcn-ui';
import { SkeletonBox, SkeletonCardGrid } from '@/components/fcn-skeleton';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import RichContent from '@/components/rich-content';
import { supabase } from '@/lib/supabase';

type Course = { id: string; title: string; course_code: string | null; description: string | null; level: string };
type Material = {
  id: string;
  course_id: string;
  title: string;
  description: string | null;
  file_url: string;
  file_name: string;
  mime_type: string;
  rich_content: unknown;
  cloudinary_delivery_type: string | null;
  category: string;
};

const categories = [
  { value: 'all', label: 'All resources & publications' },
  { value: 'bible-study', label: 'Bible study materials' },
  { value: 'christian-articles', label: 'Christian articles & publications' },
  { value: 'spiritual-growth', label: 'Spiritual growth resources' },
  { value: 'nursing-resources', label: 'Nursing & professional resources' },
  { value: 'teaching-materials', label: 'Teaching materials' },
  { value: 'lecture-notes', label: 'Lecture notes' },
  { value: 'textbooks', label: 'Textbooks' },
  { value: 'past-questions', label: 'Past questions' },
  { value: 'presentations', label: 'Presentations' },
  { value: 'videos', label: 'Videos' },
  { value: 'audio', label: 'Audio' },
  { value: 'practical-guides', label: 'Practical guides' },
  { value: 'other', label: 'Other resources' },
];
const categoryLabel = (value: string) => categories.find((x) => x.value === value)?.label ?? 'Other resources';

export default function LearningPage() {
  const [level, setLevel] = useState('100');
  const [courses, setCourses] = useState<Course[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [loading, setLoading] = useState(true);
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [message, setMessage] = useState('');

  async function loadLevel(nextLevel: string) {
    if (!supabase) {
      setMessage('Supabase is not configured.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setMessage('');
    const { data: courseRows, error: courseError } = await supabase
      .from('courses')
      .select('id,title,course_code,description,level')
      .eq('status', 'published')
      .eq('level', nextLevel)
      .order('title');
    if (courseError) {
      setMessage('Could not load courses: ' + courseError.message);
      setCourses([]);
      setMaterials([]);
      setLoading(false);
      return;
    }
    const rows = (courseRows ?? []) as Course[];
    setCourses(rows);
    if (rows.length) {
      const { data: docs, error: docError } = await supabase
        .from('study_materials')
        .select('id,course_id,title,description,file_url,file_name,mime_type,rich_content,cloudinary_delivery_type,category')
        .eq('status', 'published')
        .in(
          'course_id',
          rows.map((x) => x.id)
        )
        .order('created_at', { ascending: false });
      if (docError) {
        setMessage('Could not load study materials: ' + docError.message);
        setMaterials([]);
      } else setMaterials((docs ?? []) as Material[]);
    } else setMaterials([]);
    setLoading(false);
  }

  useEffect(() => {
    if (!supabase) {
      setMessage('Supabase is not configured.');
      setLoading(false);
      return;
    }
    let active = true;
    const paramLevel = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('level') : null;
    const validParamLevel = paramLevel && ['100', '200', '300', '400', '500'].includes(paramLevel) ? paramLevel : null;

    void (async () => {
      const {
        data: { user },
      } = await supabase!.auth.getUser();
      if (!active) return;
      if (!user) {
        setIsSignedIn(false);
        setLoading(false);
        return;
      }
      setIsSignedIn(true);
      const { data: profile } = await supabase!.from('profiles').select('browsing_level').eq('id', user.id).single();
      if (!active) return;
      const chosen = validParamLevel ?? profile?.browsing_level ?? '100';
      setLevel(chosen);
      await loadLevel(chosen);
    })();
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return materials.filter(
      (m) =>
        (category === 'all' || m.category === category) &&
        (!q || [m.title, m.description ?? '', m.file_name, m.mime_type, categoryLabel(m.category)].join(' ').toLowerCase().includes(q))
    );
  }, [materials, search, category]);
  const countByCourse = (courseId: string) => filtered.filter((m) => m.course_id === courseId).length;

  const change = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    if (!supabase) return;
    const next = e.target.value;
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) {
      setMessage('Sign in to browse and download level materials.');
      return;
    }
    const { error } = await supabase.from('profiles').update({ browsing_level: next }).eq('id', user.id);
    if (error) {
      setMessage('Could not update browsing level: ' + error.message);
      return;
    }
    setLevel(next);
    setCategory('all');
    setSearch('');
    await loadLevel(next);
  };

  return (
    <main className="member-page">
      <header className="topbar">
        <Link href={isSignedIn ? '/dashboard' : '/'} className="brand">
          <span className="brand-mark">FCN</span>
          <span>
            <b>FCN Unimaid</b>
            <small>Resources &amp; Publications</small>
          </span>
        </Link>
        <Link href={isSignedIn ? '/dashboard' : '/'} className="text-link">
          ← {isSignedIn ? 'Dashboard' : 'Home'}
        </Link>
      </header>

      <section className="member-heading">
        <span className="eyebrow">Resources &amp; Publications</span>
        <h1>
          Learn with <em>purpose.</em>
        </h1>
        <p>
          Access Bible study guides, Christian articles, spiritual growth materials, nursing &amp; professional resources, teaching slides, and
          level-based lecture notes.
        </p>
        {isSignedIn && (
          <label className="level-picker">
            Browse level{' '}
            <select value={level} onChange={change}>
              {['100', '200', '300', '400', '500'].map((v) => (
                <option key={v} value={v}>
                  {v} Level
                </option>
              ))}
            </select>
          </label>
        )}
      </section>

      {loading && !isSignedIn ? (
        <SkeletonCardGrid count={4} columns={2} />
      ) : !isSignedIn ? (
        <section className="empty-state">
          <span className="eyebrow">Members&apos; portal required for downloads</span>
          <h2>Sign in to access full study materials &amp; publications</h2>
          <p>
            Registered FCN members can download Bible study outlines, Christian publications, spiritual growth guides, teaching materials, and
            100–500 Level nursing resources.
          </p>
          <div className="fcn-about-grid" style={{ marginTop: 16 }}>
            {[
              ['Bible study materials', 'Weekly fellowship Word studies and doctrinal guides'],
              ['Christian articles & publications', 'Devotionals, tracts, and chapter publications'],
              ['Spiritual growth resources', 'Prayer guides, discipleship manuals, and retreat talks'],
              ['Nursing & professional resources', 'Clinical handbooks, 100–500L notes, and CBT prep'],
            ].map(([title, desc]) => (
              <article key={title} className="fcn-glass-card">
                <h3 style={{ margin: '0 0 6px' }}>{title}</h3>
                <p style={{ margin: 0, fontSize: 12, color: 'var(--fcn-muted)' }}>{desc}</p>
              </article>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 18 }}>
            <Link href="/login" className="primary-btn">
              Member sign in →
            </Link>
            <Link href="/register" className="text-link">
              Register as member
            </Link>
          </div>
        </section>
      ) : (
        <>
          <section className="learning-tools" aria-label="Search and filter study resources">
            <label className="learning-search">
              Search resources
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search titles, descriptions or filenames…"
              />
            </label>
            <label className="learning-category">
              Resource type
              <select value={category} onChange={(e) => setCategory(e.target.value)}>
                {categories.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
            <div className="learning-result-count">
              {loading ? (
                <SkeletonBox width={120} height={13} radius={6} />
              ) : (
                filtered.length + ' resource' + (filtered.length === 1 ? '' : 's') + ' found'
              )}
            </div>
          </section>
          {message && (
            <p className="form-notice" role="status">
              {message}
            </p>
          )}
          {loading ? (
            <SkeletonCardGrid count={4} columns={2} />
          ) : (
            <div className="course-list">
            {courses.map((course) => {
              const courseMaterials = filtered.filter((m) => m.course_id === course.id);
              return (
                <section className="course-section" key={course.id}>
                  <div className="course-title">
                    <span className="eyebrow">
                      {course.course_code ?? 'Nursing course'} · {course.level} Level
                    </span>
                    <h2>{course.title}</h2>
                    {course.description && <p>{course.description}</p>}
                    <span className="file-meta">
                      {countByCourse(course.id)} matching resource{countByCourse(course.id) === 1 ? '' : 's'}
                    </span>
                  </div>
                  <div className="material-list">
                    {courseMaterials.map((m) => (
                      <article className="material-card" key={m.id}>
                        <span className="fcn-chip active">{categoryLabel(m.category)}</span>
                        <h3>{m.title}</h3>
                        {m.description && <p>{m.description}</p>}
                        {m.rich_content != null && <RichContent value={m.rich_content} />}
                        <span className="file-meta">
                          {m.file_name} · {m.mime_type}
                        </span>
                        {m.cloudinary_delivery_type === 'authenticated' || m.cloudinary_delivery_type === 'private' ? (
                          <SecureFileButton table="study_materials" id={m.id} label="Download resource ↗" />
                        ) : (
                          <span className="protected-file">
                            This resource is not configured for secure delivery yet. Please contact an administrator.
                          </span>
                        )}
                      </article>
                    ))}
                    {!loading && courseMaterials.length === 0 && (
                      <p className="empty-inline">No resources match your current search and category filters for this course.</p>
                    )}
                  </div>
                </section>
              );
            })}
            {!loading && courses.length === 0 && (
              <div className="empty-state">
                <h2>Resources for {level} Level will appear here.</h2>
                <p>When an administrator publishes a course or fellowship publication, it will show in this library.</p>
              </div>
            )}
            </div>
          )}
        </>
      )}
      <FloatingTabBar active="docs" />
    </main>
  );
}
