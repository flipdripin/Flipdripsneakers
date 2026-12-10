// Razorpay → FlipDrip webhook (Dashboard → Webhooks → https://<your-site>/api/razorpay/webhook,
// events: payment.captured, order.paid). A safety net for when the buyer closes the tab before verify runs.
import { admin, config, hmacOk, json, markPaid } from '../_lib/pay.js'

export async function POST(req) {
  const raw = await req.text()
  const secret = config().webhookSecret
  if (!secret) return json({ error: 'Webhook secret not configured' }, 503)
  if (!hmacOk(raw, req.headers.get('x-razorpay-signature'), secret)) return json({ error: 'Bad signature' }, 400)

  let event
  try { event = JSON.parse(raw) } catch { return json({ error: 'Bad JSON' }, 400) }
  const payment = event?.payload?.payment?.entity
  if (!payment || !['payment.captured', 'order.paid'].includes(event.event) || payment.status !== 'captured') return json({ ok: true, ignored: true })

  const db = admin()
  const { data: order } = await db.from('orders').select('*').eq('razorpay_order_id', payment.order_id).maybeSingle()
  if (!order) return json({ ok: true, ignored: 'unknown order' })
  try {
    await markPaid(db, order, payment)
  } catch (ex) {
    return json({ error: ex.message }, 500)
  }
  return json({ ok: true })
}
