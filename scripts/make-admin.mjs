// Makes an existing website account an admin of the store.
//   npm run admin:add -- owner@example.com
// The person must have signed up on the website first. Uses SUPABASE_SERVICE_ROLE_KEY from .env.
import { readFileSync, existsSync } from 'node:fs'
import { parseEnv } from 'node:util'

const env = { ...(existsSync('.env') ? parseEnv(readFileSync('.env', 'utf8')) : {}), ...process.env }
const url = env.SUPABASE_URL || env.VITE_SUPABASE_URL
const key = env.SUPABASE_SERVICE_ROLE_KEY
const email = (process.argv[2] || '').trim().toLowerCase()
if (!/^\S+@\S+\.\S+$/.test(email)) { console.error('Usage: npm run admin:add -- owner@example.com'); process.exit(1) }
if (!url || !key) { console.error('Missing VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env'); process.exit(1) }

const call = async (path, init = {}) => {
  const res = await fetch(`${url}/rest/v1/${path}`, { ...init, headers: { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json', ...init.headers } })
  const text = await res.text()
  if (!res.ok) throw new Error(`${res.status} ${text}`)
  return text ? JSON.parse(text) : null
}

try {
  const found = await call(`profiles?select=id,email&email=ilike.${encodeURIComponent(email)}`)
  if (!found.length) { console.error(`No account for ${email}. Sign up on the website with it first (and confirm the email).`); process.exit(1) }
  await call('admins?on_conflict=user_id', { method: 'POST', headers: { prefer: 'resolution=ignore-duplicates' }, body: JSON.stringify({ user_id: found[0].id, email }) })
  console.log(`${email} is now an admin. Open /admin on the website.`)
} catch (e) {
  console.error(/admins/.test(e.message) && /404|42P01|does not exist|schema cache/.test(e.message)
    ? 'The admins table is missing: run supabase/admin.sql in Supabase → SQL Editor first.'
    : e.message)
  process.exit(1)
}
