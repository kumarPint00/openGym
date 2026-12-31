// The gateway does not verify JWT for this endpoint: it verifies its own high-entropy,
// revocable, device-scoped bearer. Never accept a user_id from the caller.
import { createClient } from 'npm:@supabase/supabase-js@2.105.0'
import { serveRead } from './read.mjs'
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { persistSession: false, autoRefreshToken: false } })
Deno.serve(req => serveRead(req, async hash => {
  const { data: key, error } = await db.from('vital_assistant_keys').select('user_id,device_id,expires_at').eq('token_hash',hash).maybeSingle()
  if (error) throw error
  if (!key || Date.parse(key.expires_at) <= Date.now()) return null
  const { data, error: readError } = await db.from('vital_assistant_snapshots').select('payload,updated_at')
    .eq('user_id',key.user_id).eq('device_id',key.device_id).maybeSingle()
  if (readError) throw readError
  return data
}))
