'use client';

import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { ScreenHeader, FloatingTabBar } from '@/components/fcn-ui';
import { SkeletonProfile } from '@/components/fcn-skeleton';
import { notifyFCN } from '@/components/fcn-toast';
import { normalizeWhatsAppE164, optimizeCloudinaryImage, whatsappChatUrl } from '@/lib/fcn-contact';
import {
  Archive,
  Bell,
  BookMarked,
  CalendarDays,
  Camera,
  ChevronDown,
  Crop,
  Eye,
  EyeOff,
  GraduationCap,
  Heart,
  IdCard,
  ImagePlus,
  LogOut,
  MessageCircle,
  Save,
  Settings,
  ShieldCheck,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { optimizeMediaForUpload } from '@/lib/media-optimization';
import { uploadCloudinaryFile } from '@/lib/cloudinary-upload';

type Profile = {
  display_name: string;
  registration_number: string;
  current_level: string;
  browsing_level: string;
  phone: string | null;
  bio: string | null;
  avatar_url: string | null;
  cover_url: string | null;
  directory_visible: boolean;
  show_phone_in_directory: boolean;
  allow_whatsapp_contact: boolean;
  profile_visibility: 'public' | 'friends' | 'private';
  show_bio: boolean;
  show_current_level: boolean;
  show_avatar: boolean;
  show_registration_number?: boolean;
  allow_friend_requests: boolean;
  department?: string | null;
  email?: string | null;
  membership_status?: string | null;
  graduation_session?: string | null;
  workplace_or_specialty?: string | null;
  exco_office?: string | null;
};

type CropTarget = 'avatar' | 'cover';
const levels = ['100', '200', '300', '400', '500'];

async function cropImage(file: File, aspect: number, zoom: number, x: number, y: number): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const w = bitmap.width;
  const h = bitmap.height;
  let cw = w;
  let ch = h;
  if (w / h > aspect) cw = h * aspect;
  else ch = w / aspect;
  cw /= zoom;
  ch /= zoom;
  const sx = (w - cw) * x;
  const sy = (h - ch) * y;
  const outW = aspect === 1 ? 900 : 1600;
  const outH = Math.round(outW / aspect);
  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    return file;
  }
  ctx.drawImage(bitmap, sx, sy, cw, ch, 0, 0, outW, outH);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.88));
  if (!blob) return file;
  return new File([blob], file.name.replace(/\.[^.]+$/, '') + '-' + (aspect === 1 ? 'avatar' : 'cover') + '.webp', {
    type: 'image/webp',
    lastModified: Date.now(),
  });
}

export default function ProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [errorNotice, setErrorNotice] = useState(supabase ? '' : 'Member authentication is not configured.');
  const [saving, setSaving] = useState(false);
  const editorRef = useRef<HTMLDetailsElement | null>(null);

  function openProfileEditor() {
    if (editorRef.current) {
      editorRef.current.open = true;
      editorRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState('');
  const [coverPreview, setCoverPreview] = useState('');

  const [directoryVisible, setDirectoryVisible] = useState(true);
  const [showPhone, setShowPhone] = useState(false);
  const [allowWhatsApp, setAllowWhatsApp] = useState(false);
  const [profileVisibility, setProfileVisibility] = useState<'public' | 'friends' | 'private'>('public');
  const [showBio, setShowBio] = useState(true);
  const [showLevel, setShowLevel] = useState(true);
  const [showAvatar, setShowAvatar] = useState(true);
  const [showRegNumber, setShowRegNumber] = useState(false);
  const [allowRequests, setAllowRequests] = useState(true);

  const [cropTarget, setCropTarget] = useState<CropTarget | null>(null);
  const [cropSource, setCropSource] = useState<File | null>(null);
  const [cropPreview, setCropPreview] = useState('');
  const [cropZoom, setCropZoom] = useState(1);
  const [cropX, setCropX] = useState(0.5);
  const [cropY, setCropY] = useState(0.5);
  const [cropBusy, setCropBusy] = useState(false);

  useEffect(() => () => { if (cropPreview) URL.revokeObjectURL(cropPreview); }, [cropPreview]);
  useEffect(() => () => { if (coverPreview) URL.revokeObjectURL(coverPreview); }, [coverPreview]);
  useEffect(() => () => { if (avatarPreview) URL.revokeObjectURL(avatarPreview); }, [avatarPreview]);

  useEffect(() => {
    if (!cropTarget) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCropTarget(null);
        setCropSource(null);
        setCropPreview('');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cropTarget]);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    void (async () => {
      try {
        const {
          data: { user },
        } = await supabase!.auth.getUser();
        if (!user) {
          window.location.href = '/login';
          return;
        }

        const baseSelect =
          'display_name,registration_number,current_level,browsing_level,phone,bio,avatar_url,cover_url,directory_visible,show_phone_in_directory,allow_whatsapp_contact,profile_visibility,show_bio,show_current_level,show_avatar,allow_friend_requests';
        const extendedSelect = `${baseSelect},department,email,membership_status,graduation_session,workplace_or_specialty,exco_office`;
        const fullSelect = `${extendedSelect},show_registration_number`;

        let res = await supabase!.from('profiles').select(fullSelect).eq('id', user.id).single();
        if (res.error && /column/i.test(res.error.message)) {
          res = await supabase!.from('profiles').select(extendedSelect).eq('id', user.id).single();
        }
        if (res.error && /column/i.test(res.error.message)) {
          res = await supabase!.from('profiles').select(baseSelect).eq('id', user.id).single();
        }

        if (!active) return;
        if (res.error) {
          setErrorNotice('Unable to load your profile: ' + res.error.message);
          return;
        }
        const p = res.data as Profile;
        setProfile(p);
        setDirectoryVisible(p.directory_visible ?? true);
        setShowPhone(p.show_phone_in_directory ?? false);
        setAllowWhatsApp(p.allow_whatsapp_contact ?? false);
        setProfileVisibility(p.profile_visibility ?? 'public');
        setShowBio(p.show_bio ?? true);
        setShowLevel(p.show_current_level ?? true);
        setShowAvatar(p.show_avatar ?? true);
        setShowRegNumber(p.show_registration_number ?? false);
        setAllowRequests(p.allow_friend_requests ?? true);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  function chooseImage(e: ChangeEvent<HTMLInputElement>, target: CropTarget) {
    const file = e.target.files?.[0] ?? null;
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notifyFCN('Please choose an image file (JPG, PNG, or WebP).', 'error', 'Unsupported file');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      notifyFCN('Choose an image under 15 MB. Large photos are compressed before upload.', 'error', 'File too large');
      return;
    }
    setCropSource(file);
    setCropPreview(URL.createObjectURL(file));
    setCropTarget(target);
    setCropZoom(1);
    setCropX(0.5);
    setCropY(0.5);
  }

  async function confirmCrop() {
    if (!cropSource || !cropTarget) return;
    setCropBusy(true);
    try {
      const cropped = await cropImage(cropSource, cropTarget === 'avatar' ? 1 : 16 / 5, cropZoom, cropX, cropY);
      const optimized = await optimizeMediaForUpload(cropped);
      if (cropTarget === 'avatar') {
        setAvatarFile(optimized);
        setAvatarPreview(URL.createObjectURL(optimized));
        notifyFCN('Profile photo prepared. Save your profile to apply it.', 'info', 'Photo ready');
      } else {
        setCoverFile(optimized);
        setCoverPreview(URL.createObjectURL(optimized));
        notifyFCN('Cover photo prepared. Save your profile to apply it.', 'info', 'Cover ready');
      }
      setCropTarget(null);
      setCropSource(null);
      setCropPreview('');
    } catch {
      notifyFCN('Could not prepare that image. Please choose another.', 'error', 'Image error');
    } finally {
      setCropBusy(false);
    }
  }

  async function uploadImage(file: File, category: string) {
    if (!supabase) throw new Error('Upload service is unavailable.');
    const optimized = await optimizeMediaForUpload(file);
    const { data: sign, error } = await supabase.functions.invoke('cloudinary-upload-signature', {
      body: { category, mime_type: optimized.type, file_size_bytes: optimized.size },
    });
    if (error || !sign?.signature) throw new Error(sign?.error ?? error?.message ?? 'Image upload is unavailable.');
    const asset = await uploadCloudinaryFile(optimized, sign);
    return asset.secure_url;
  }

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase || !profile) return;
    const form = new FormData(e.currentTarget);
    const displayName = String(form.get('display_name') ?? '').trim();
    const rawWhatsApp = String(form.get('phone') ?? '').trim();
    const whatsappNumber = rawWhatsApp ? normalizeWhatsAppE164(rawWhatsApp) : null;
    if (displayName.length < 3) {
      notifyFCN('Please enter your full name (at least 3 characters).', 'error', 'Check full name');
      return;
    }
    if (rawWhatsApp && !whatsappNumber) {
      notifyFCN('Enter a valid WhatsApp number with country code, for example +2348012345678.', 'error', 'Invalid phone number');
      return;
    }
    setSaving(true);
    setErrorNotice('');
    try {
      let avatarUrl = profile.avatar_url;
      let coverUrl = profile.cover_url;
      if (avatarFile) avatarUrl = await uploadImage(avatarFile, 'member-profiles');
      if (coverFile) coverUrl = await uploadImage(coverFile, 'member-covers');

      const baseValues = {
        display_name: displayName,
        phone: whatsappNumber,
        bio: String(form.get('bio') ?? '').trim() || null,
        avatar_url: avatarUrl,
        cover_url: coverUrl,
        browsing_level: String(form.get('browsing_level') ?? profile.browsing_level),
        directory_visible: directoryVisible,
        show_phone_in_directory: showPhone,
        allow_whatsapp_contact: allowWhatsApp,
        profile_visibility: profileVisibility,
        show_bio: showBio,
        show_current_level: showLevel,
        show_avatar: showAvatar,
        allow_friend_requests: allowRequests,
      };
      const extendedValues = {
        ...baseValues,
        department: String(form.get('department') ?? 'Nursing Science').trim() || 'Nursing Science',
        email: String(form.get('email') ?? '').trim() || null,
        graduation_session: String(form.get('graduation_session') ?? '').trim() || null,
        workplace_or_specialty: String(form.get('workplace_or_specialty') ?? '').trim() || null,
      };
      const fullValues = {
        ...extendedValues,
        show_registration_number: showRegNumber,
      };

      const {
        data: { user },
      } = await supabase.auth.getUser();
      let { error } = await supabase.from('profiles').update(fullValues).eq('id', user?.id ?? '');
      if (error && /column/i.test(error.message)) {
        ({ error } = await supabase.from('profiles').update(extendedValues).eq('id', user?.id ?? ''));
      }
      if (error && /column/i.test(error.message)) {
        ({ error } = await supabase.from('profiles').update(baseValues).eq('id', user?.id ?? ''));
      }
      if (error) throw error;
      setProfile({ ...profile, ...fullValues });
      setAvatarFile(null);
      setCoverFile(null);
      setAvatarPreview('');
      setCoverPreview('');
      notifyFCN('Your profile details, photos, and privacy settings have been saved.', 'success', 'Profile saved');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Could not save profile.';
      setErrorNotice(msg);
      notifyFCN(msg, 'error', 'Profile not saved');
    } finally {
      setSaving(false);
    }
  }

  async function signOut() {
    await supabase?.auth.signOut();
    window.location.href = '/';
  }

  const avatarSrc = avatarPreview || optimizeCloudinaryImage(profile?.avatar_url, 320, true);
  const coverSrc = coverPreview || optimizeCloudinaryImage(profile?.cover_url, 1500);
  const membershipLabel =
    profile?.membership_status === 'alumni'
      ? 'FCN Alumni'
      : profile?.membership_status === 'visitor'
        ? 'Fellowship Visitor'
        : 'Fellowship Member';

  return (
    <main className="fcn-member-layout fcn-profile-page">
      <ScreenHeader title="My Profile" back="/dashboard" />

      {errorNotice && (
        <div className="form-notice" role="alert" style={{ marginBottom: 14 }}>
          {errorNotice}
        </div>
      )}

      {loading ? (
        <SkeletonProfile />
      ) : (
        profile && (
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
                <span className="fcn-profile-member-badge">
                  {profile.exco_office ? `EXCO · ${profile.exco_office}` : membershipLabel}
                </span>
              </div>

              <div className="fcn-profile-identity">
                <div className="fcn-profile-avatar-wrap">
                  <div className="fcn-profile-avatar">
                    {avatarSrc ? <img src={avatarSrc} alt={profile.display_name + ' profile photo'} fetchPriority="high" /> : <UserRound size={38} />}
                  </div>
                </div>
                <div className="fcn-profile-identity-copy">
                  <h1>{profile.display_name}</h1>
                  <p>{profile.bio || 'Welcome to your FCN Unimaid profile.'}</p>
                  <div className="fcn-profile-facts">
                    <span>
                      <GraduationCap size={14} />
                      {profile.current_level} Level · {profile.department || 'Nursing Science'}
                    </span>
                    <span>
                      <Users size={14} />
                      {membershipLabel}
                    </span>
                    {profile.registration_number && (
                      <span title="Controlled by your privacy setting below">
                        <IdCard size={14} />
                        {profile.registration_number} · {showRegNumber ? <Eye size={12} /> : <EyeOff size={12} />}{' '}
                        {showRegNumber ? 'Public' : 'Private'}
                      </span>
                    )}
                    {profile.exco_office && (
                      <span>
                        <ShieldCheck size={14} />
                        {profile.exco_office}
                      </span>
                    )}
                  </div>
                </div>
                <button type="button" className="fcn-profile-edit-shortcut" onClick={openProfileEditor}>
                  <Settings size={16} /> Edit profile
                </button>
              </div>
            </section>

            {profile.phone && allowWhatsApp && (
              <section className="fcn-profile-contact">
                <div>
                  <MessageCircle size={17} />
                  <span>
                    <b>WhatsApp direct contact active</b>
                    <small>Members viewing your profile can start an FCN-tagged chat</small>
                  </span>
                </div>
                <span>{profile.phone}</span>
                <a href={whatsappChatUrl(profile.phone, profile.display_name)} target="_blank" rel="noreferrer">
                  <MessageCircle size={15} /> Test WhatsApp link
                </a>
              </section>
            )}

            {(!profile.phone || !allowWhatsApp || !profile.bio) && (
              <section className="fcn-profile-completion">
                <div className="fcn-profile-completion-icon">
                  <MessageCircle size={20} />
                </div>
                <div>
                  <b>Complete your fellowship profile</b>
                  <p>
                    {!profile.phone
                      ? 'Add your WhatsApp number so fellowship friends can reach you directly.'
                      : !allowWhatsApp
                        ? 'Your WhatsApp number is saved. Enable WhatsApp chat below if you want members to reach you directly.'
                        : 'Add a short introduction so other members can get to know you.'}
                  </p>
                </div>
                <button type="button" onClick={openProfileEditor}>
                  Update details <ChevronDown size={15} />
                </button>
              </section>
            )}

            <details ref={editorRef} className="fcn-profile-editor" id="profile-editor">
              <summary>
                <span className="fcn-editor-summary-icon">
                  <Settings size={19} />
                </span>
                <span>
                  <b>Edit profile &amp; privacy settings</b>
                  <small>Cover &amp; profile photos, WhatsApp number, ID visibility, alumni details &amp; preferences</small>
                </span>
                <ChevronDown size={19} />
              </summary>
              <form className="fcn-profile-edit" onSubmit={save}>
                <div className="fcn-profile-section-title">
                  <span className="eyebrow">Profile Photos</span>
                  <h2>Make it yours.</h2>
                  <p>Choose, crop, and position your cover and profile photos. Your avatar appears across the community feed and directory.</p>
                </div>
                <div className="fcn-image-edit-grid">
                  <div className="fcn-image-edit-card">
                    <div
                      className="fcn-cover-preview"
                      style={coverSrc ? { backgroundImage: 'url("' + coverSrc + '")' } : undefined}
                    >
                      <span>Cover photo</span>
                    </div>
                    <label className="fcn-photo-action">
                      <ImagePlus size={16} />
                      {coverFile ? 'Cover photo ready' : 'Change cover photo'}
                      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => chooseImage(e, 'cover')} />
                    </label>
                    <small>Wide 16:5 crop · Max 15 MB</small>
                  </div>
                  <div className="fcn-image-edit-card fcn-avatar-edit-card">
                    <div className="fcn-avatar-preview">
                      {avatarSrc ? <img src={avatarSrc} alt="Current profile photo" /> : <UserRound size={34} />}
                    </div>
                    <label className="fcn-photo-action">
                      <Camera size={16} />
                      {avatarFile ? 'Photo ready' : 'Change profile photo'}
                      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => chooseImage(e, 'avatar')} />
                    </label>
                    <small>Square crop · Max 15 MB</small>
                  </div>
                </div>

                <div className="fcn-profile-section-title">
                  <span className="eyebrow">Personal &amp; Alumni Information</span>
                  <h2>Your details</h2>
                </div>
                <label className="fcn-profile-field">
                  Full name
                  <input name="display_name" defaultValue={profile.display_name} required minLength={3} maxLength={100} />
                </label>
                <div className="phase5-form-pair">
                  <label className="fcn-profile-field">
                    Department
                    <input name="department" defaultValue={profile.department ?? 'Nursing Science'} maxLength={100} />
                  </label>
                  <label className="fcn-profile-field">
                    Email (optional)
                    <input name="email" type="email" defaultValue={profile.email ?? ''} maxLength={140} placeholder="name@example.com" />
                  </label>
                </div>
                <label className="fcn-profile-field">
                  WhatsApp phone number
                  <input name="phone" type="tel" defaultValue={profile.phone ?? ''} maxLength={24} placeholder="+234 801 234 5678" />
                  <small>Include your country code. Nigerian numbers starting with 0 are formatted automatically for WhatsApp chat.</small>
                </label>
                <label className="fcn-profile-field">
                  Short introduction
                  <textarea name="bio" defaultValue={profile.bio ?? ''} rows={3} maxLength={280} placeholder="Tell the fellowship a little about yourself" />
                </label>
                <div className="phase5-form-pair">
                  <label className="fcn-profile-field">
                    Official nursing level
                    <input value={`${profile.current_level} Level`} disabled readOnly />
                    <small>Official level promotions are updated by fellowship administrators.</small>
                  </label>
                  <label className="fcn-profile-field">
                    Study resources level
                    <select name="browsing_level" defaultValue={profile.browsing_level ?? profile.current_level} required>
                      {levels.map((v) => (
                        <option key={v} value={v}>
                          {v} Level
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="phase5-form-pair">
                  <label className="fcn-profile-field">
                    Graduation session (for Alumni)
                    <input name="graduation_session" defaultValue={profile.graduation_session ?? ''} maxLength={32} placeholder="e.g. 2024/2025" />
                  </label>
                  <label className="fcn-profile-field">
                    Clinical specialty / workplace (Alumni)
                    <input name="workplace_or_specialty" defaultValue={profile.workplace_or_specialty ?? ''} maxLength={120} placeholder="e.g. Paediatric Nursing · UMTH" />
                  </label>
                </div>

                <div className="fcn-profile-section-title">
                  <span className="eyebrow">Privacy &amp; Connections</span>
                  <h2>You control your visibility.</h2>
                  <p>Your registration/ID number and WhatsApp number stay hidden from the public unless you explicitly switch them on.</p>
                </div>
                <div className="fcn-privacy-select">
                  <label>
                    Who can view your profile
                    <select value={profileVisibility} onChange={(e) => setProfileVisibility(e.target.value as typeof profileVisibility)}>
                      <option value="public">All active members</option>
                      <option value="friends">Friends only</option>
                      <option value="private">Only me (hidden from directory)</option>
                    </select>
                  </label>
                  <small>Private profiles are excluded from member discovery. Public and friends-only visibility are respected by profile popups and member directory views.</small>
                </div>
                <div className="phase5-privacy-panel">
                  <label className="phase5-toggle">
                    <span>
                      <b>Show my registration / ID number</b>
                      <small>Off by default. Keep your ID personal or enable to display it on your profile.</small>
                    </span>
                    <input type="checkbox" checked={showRegNumber} onChange={(e) => setShowRegNumber(e.target.checked)} />
                  </label>
                  <label className="phase5-toggle">
                    <span>
                      <b>Show my profile in member directory</b>
                      <small>Allow other active members to find your profile.</small>
                    </span>
                    <input type="checkbox" checked={directoryVisible} onChange={(e) => setDirectoryVisible(e.target.checked)} />
                  </label>
                  <label className="phase5-toggle">
                    <span>
                      <b>Show my profile photo</b>
                      <small>Hide your avatar from directory listings when off.</small>
                    </span>
                    <input type="checkbox" checked={showAvatar} onChange={(e) => setShowAvatar(e.target.checked)} />
                  </label>
                  <label className="phase5-toggle">
                    <span>
                      <b>Show my introduction</b>
                      <small>Display your bio on member discovery and your public profile.</small>
                    </span>
                    <input type="checkbox" checked={showBio} onChange={(e) => setShowBio(e.target.checked)} />
                  </label>
                  <label className="phase5-toggle">
                    <span>
                      <b>Show my nursing level</b>
                      <small>Hide your academic level from other members when off.</small>
                    </span>
                    <input type="checkbox" checked={showLevel} onChange={(e) => setShowLevel(e.target.checked)} />
                  </label>
                  <label className="phase5-toggle">
                    <span>
                      <b>Show my WhatsApp number</b>
                      <small>Your number stays private unless you enable this setting.</small>
                    </span>
                    <input
                      type="checkbox"
                      checked={showPhone}
                      onChange={(e) => {
                        setShowPhone(e.target.checked);
                        if (!e.target.checked) setAllowWhatsApp(false);
                      }}
                    />
                  </label>
                  <label className="phase5-toggle">
                    <span>
                      <b>Allow direct WhatsApp chat button</b>
                      <small>Lets members tap Chat on WhatsApp from your profile (opens WhatsApp tagged from FCN Unimaid).</small>
                    </span>
                    <input
                      type="checkbox"
                      checked={allowWhatsApp}
                      onChange={(e) => {
                        setAllowWhatsApp(e.target.checked);
                        if (e.target.checked) setShowPhone(true);
                      }}
                    />
                  </label>
                  <label className="phase5-toggle">
                    <span>
                      <b>Allow friend requests</b>
                      <small>Turn off to stop new connection requests.</small>
                    </span>
                    <input type="checkbox" checked={allowRequests} onChange={(e) => setAllowRequests(e.target.checked)} />
                  </label>
                </div>
                <button className="primary-btn fcn-profile-save" disabled={saving}>
                  <Save size={17} />
                  {saving ? 'Saving changes…' : 'Save profile & settings'}
                </button>
              </form>
            </details>
          </>
        )
      )}

      <section className="fcn-profile-quick-links">
        <Link href="/members">
          <Users size={18} />
          <span>
            <b>Find members &amp; friends</b>
            <small>Discover and connect with the fellowship</small>
          </span>
          <strong>Open →</strong>
        </Link>
        <Link href="/notifications">
          <Bell size={18} />
          <span>
            <b>Notifications</b>
            <small>Comments, likes, events and announcements</small>
          </span>
          <strong>View →</strong>
        </Link>
      </section>
      <div className="fcn-profile-segments">
        <Link href="/events">
          <CalendarDays size={15} /> Events
        </Link>
        <Link href="/cbt">
          <Heart size={15} /> Practice
        </Link>
        <Link href="/archives">
          <Archive size={15} /> Archives
        </Link>
        <Link href="/learning">
          <BookMarked size={15} /> Study
        </Link>
      </div>
      <div className="fcn-profile-signout">
        <button onClick={signOut}>
          <LogOut size={16} /> Sign out
        </button>
      </div>
      <FloatingTabBar active="profile" />

      {cropTarget && cropSource && (
        <div
          className="fcn-crop-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Adjust image crop"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setCropTarget(null);
              setCropSource(null);
              setCropPreview('');
            }
          }}
        >
          <section className="fcn-crop-dialog">
            <header>
              <div>
                <span className="eyebrow">Image Adjustment</span>
                <h2>Position your {cropTarget === 'avatar' ? 'profile photo' : 'cover photo'}</h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCropTarget(null);
                  setCropSource(null);
                  setCropPreview('');
                }}
                aria-label="Close crop editor"
              >
                <X />
              </button>
            </header>
            <div className={'fcn-crop-window ' + (cropTarget === 'avatar' ? 'square' : 'wide')}>
              <img
                src={cropPreview}
                alt="Crop preview"
                style={{ transform: 'scale(' + cropZoom + ')', objectPosition: cropX * 100 + '% ' + cropY * 100 + '%' }}
              />
            </div>
            <label>
              Zoom <input type="range" min="1" max="3" step=".05" value={cropZoom} onChange={(e) => setCropZoom(Number(e.target.value))} />
            </label>
            <label>
              Horizontal position <input type="range" min="0" max="1" step=".01" value={cropX} onChange={(e) => setCropX(Number(e.target.value))} />
            </label>
            <label>
              Vertical position <input type="range" min="0" max="1" step=".01" value={cropY} onChange={(e) => setCropY(Number(e.target.value))} />
            </label>
            <footer>
              <button
                type="button"
                className="fcn-cancel-button"
                onClick={() => {
                  setCropTarget(null);
                  setCropSource(null);
                  setCropPreview('');
                }}
              >
                Cancel
              </button>
              <button type="button" className="primary-btn" disabled={cropBusy} onClick={() => void confirmCrop()}>
                <Crop size={16} />
                {cropBusy ? 'Preparing…' : 'Use this crop'}
              </button>
            </footer>
          </section>
        </div>
      )}
    </main>
  );
}