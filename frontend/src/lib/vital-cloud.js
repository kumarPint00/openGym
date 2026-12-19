import { createClient } from '@supabase/supabase-js'
import { offlineBuild } from './build-caps.js'
// Only a publishable key is accepted. No service role or secret credentials in a client.
const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
let client
export function wellnessCloud() {
  if (offlineBuild() || !url?.startsWith('https://') || !key?.startsWith('sb_publishable_')) return null
  // Session remains in memory; no refresh token stored on disk or shared with the training profile.
  return client ||= createClient(url, key, { auth: { persistSession: false, detectSessionInUrl: false, autoRefreshToken: false }, global: { headers: { 'X-Client-Info': 'vital-wellness' } } })
}
