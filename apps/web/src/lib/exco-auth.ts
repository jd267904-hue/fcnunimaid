import { supabase } from '@/lib/supabase';
import type { ExcoPermissionKey } from '@/lib/fcn-data';

export type ExcoProfile = {
  id: string;
  display_name: string;
  registration_number: string;
  role: string;
  account_status?: string;
  exco_office: string | null;
  exco_username: string | null;
  exco_approved: boolean;
  exco_permissions: ExcoPermissionKey[];
};

export type ExcoContext =
  | { state: 'unconfigured'; error: string }
  | { state: 'unauthenticated' }
  | { state: 'unauthorized'; profile: ExcoProfile | null; reason: string }
  | { state: 'authorized'; profile: ExcoProfile; isCentralAdmin: boolean; schemaReady: boolean };

export function hasExcoPermission(profile: ExcoProfile, permission: ExcoPermissionKey): boolean {
  if (['admin', 'super_admin'].includes(profile.role)) return true;
  if (profile.role === 'executive' && profile.exco_approved) {
    return profile.exco_permissions.includes(permission);
  }
  return false;
}

export async function getExcoContext(): Promise<ExcoContext> {
  if (!supabase) {
    return { state: 'unconfigured', error: 'Supabase client is not configured.' };
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { state: 'unauthenticated' };
  }

  let schemaReady = true;
  const primary = await supabase
    .from('profiles')
    .select('id,display_name,registration_number,role,account_status,exco_office,exco_username,exco_approved,exco_permissions')
    .eq('id', user.id)
    .single();
  let data: unknown = primary.data;
  let error = primary.error;

  if (error && /column/i.test(error.message)) {
    schemaReady = false;
    const fallback = await supabase
      .from('profiles')
      .select('id,display_name,registration_number,role,account_status')
      .eq('id', user.id)
      .single();
    data = fallback.data;
    error = fallback.error;
  }

  if (error || !data) {
    return { state: 'unauthorized', profile: null, reason: 'Member profile could not be verified.' };
  }

  const raw = data as Partial<ExcoProfile>;
  const profile: ExcoProfile = {
    id: raw.id ?? user.id,
    display_name: raw.display_name ?? 'Executive',
    registration_number: raw.registration_number ?? '',
    role: raw.role ?? 'student',
    account_status: raw.account_status ?? 'active',
    exco_office: raw.exco_office ?? null,
    exco_username: raw.exco_username ?? null,
    exco_approved: raw.exco_approved ?? raw.role === 'executive',
    exco_permissions: Array.isArray(raw.exco_permissions) ? (raw.exco_permissions as ExcoPermissionKey[]) : [],
  };

  if (profile.account_status && profile.account_status !== 'active') {
    return { state: 'unauthorized', profile, reason: 'Your account is currently suspended.' };
  }

  const isCentralAdmin = ['admin', 'super_admin'].includes(profile.role);
  const isApprovedExco = profile.role === 'executive' && (schemaReady ? profile.exco_approved : true);

  if (!isCentralAdmin && !isApprovedExco) {
    return {
      state: 'unauthorized',
      profile,
      reason: 'Access is restricted to approved FCN executives and central administrators.',
    };
  }

  // If schema is not migrated yet and an executive logs in, grant default view/upload permissions until migration runs
  if (!schemaReady && profile.role === 'executive' && profile.exco_permissions.length === 0) {
    profile.exco_permissions = ['view_reports', 'upload_reports'];
  }

  if (schemaReady) {
    const [repProbe, umProbe, uuProbe] = await Promise.all([
      supabase.from('exco_reports').select('id', { count: 'exact', head: true }).limit(1),
      supabase.from('unit_members').select('membership_status').limit(1),
      supabase.from('unit_updates').select('media_type,created_by_name').limit(1),
    ]);
    const anyMissing = [repProbe.error, umProbe.error, uuProbe.error].some(
      (err) => err && /does not exist|schema cache|relation|column/i.test(err.message)
    );
    if (anyMissing) {
      schemaReady = false;
    }
  }

  return { state: 'authorized', profile, isCentralAdmin, schemaReady };
}

export async function logExcoAudit(
  actor: Pick<ExcoProfile, 'id' | 'display_name'>,
  action: string,
  targetType?: string,
  targetId?: string,
  details?: Record<string, unknown>
) {
  if (!supabase) return;
  try {
    await supabase.from('audit_logs').insert({
      actor_id: actor.id,
      actor_name: actor.display_name,
      action,
      target_type: targetType ?? null,
      target_id: targetId ?? null,
      details: details ?? {},
    });
  } catch {
    // Ignore if audit_logs migration hasn't been applied yet
  }
}
