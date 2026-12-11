import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const supabase = url && key ? createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
}) : null;

export function registrationEmail(registrationNumber: string) {
  return registrationNumber.trim().toUpperCase().replaceAll('/', '-') + '@members.fcnunimaid.invalid';
}
