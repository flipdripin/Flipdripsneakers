// Server-only helpers for the Razorpay functions. Files under api/_lib are not exposed as endpoints.
// Secrets come from server environment variables (Vercel → Settings → Environment Variables),
// never from VITE_ variables, so they are never shipped to the browser.
import crypto from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

const env = (k) => process.env[k] || ''

export const config = () => ({
  keyId: env('RAZORPAY_KEY_ID'),
  keySecret: env('RAZORPAY_KEY_SECRET'),
  webhookSecret: env('RAZORPAY_WEBHOOK_SECRET'),
  supabaseUrl: env('SUPABASE_URL') || env('VITE_SUPABASE_URL'),
  serviceKey: env('SUPABASE_SERVICE_ROLE_KEY'),
})

export const missingConfig = () => {
  const c = config()
  const need = { RAZORPAY_KEY_ID: c.keyId, RAZORPAY_KEY_SECRET: c.keySecret, SUPABASE_URL: c.supabaseUrl, SUPABASE_SERVICE_ROLE_KEY: c.serviceKey }
  return Object.keys(need).filter((k) => !need[k])
}

export const admin = () => {
  const c = config()
  return createClient(c.supabaseUrl, c.serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
}

export const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })

export const readJson = async (req) => {
  try { return await req.json() } catch { return {} }
}

const safeEqual = (a, b) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b))
  return x.length === y.length && crypto.timingSafeEqual(x, y)
}
export const hmacOk = (payload, signature, secret) =>
  !!secret && !!signature && safeEqual(crypto.createHmac('sha256', secret).update(payload).digest('hex'), signature)

// Partial COD = 50% now (rounded up to the rupee), the rest on delivery. Everything else is paid in full.
export const isPartialCod = (order) => /cash on delivery/i.test(order.payment_method || '')
export const dueNow = (order) => (isPartialCod(order) ? Math.ceil(order.total / 2) : order.total)

export async function rzp(path, { method = 'GET', body } = {}) {
  const c = config()
  const res = await fetch(`https://api.razorpay.com/v1${path}`, {
    method,
    headers: { authorization: 'Basic ' + Buffer.from(`${c.keyId}:${c.keySecret}`).toString('base64'), 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const auth = res.status === 401
    throw Object.assign(new Error(auth ? 'Razorpay rejected the API keys (check RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET).' : data?.error?.description || `Razorpay error ${res.status}`), { status: auth ? 401 : 500 })
  }
  return data
}

// Marks an order paid once Razorpay says the money is in. Idempotent: verify and the webhook may both call it.
export async function markPaid(db, order, payment) {
  if (order.payment_status === 'paid' || order.payment_status === 'advance_paid') return order
  const rupees = Math.round(payment.amount / 100)
  if (rupees < dueNow(order)) throw new Error('Paid amount does not match the order')
  const { data, error } = await db.from('orders')
    .update({
      payment_status: isPartialCod(order) ? 'advance_paid' : 'paid',
      amount_paid: rupees,
      razorpay_payment_id: payment.id,
      paid_at: new Date().toISOString(),
      status: order.status === 'Awaiting payment' ? 'Placed' : order.status,
    })
    .eq('id', order.id)
    .select('*')
    .single()
  if (error) throw new Error(error.message)
  await db.from('activity_log').insert({ user_id: order.user_id, event: 'payment_captured', data: { order_id: order.id, amount: rupees, payment_id: payment.id, method: payment.method } })
  return data
}
