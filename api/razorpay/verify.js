// POST { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } after Checkout succeeds.
// Checks Razorpay's signature with the key secret, confirms the payment with Razorpay, then marks the order paid.
import { admin, config, hmacOk, json, markPaid, missingConfig, readJson, rzp } from '../_lib/pay.js'

export async function POST(req) {
  if (!config().keySecret) return json({ error: 'Payments are not configured yet.' }, 503)
  const b = await readJson(req)
  const { orderId, razorpay_order_id: rOrderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = b
  if (!orderId || !rOrderId || !paymentId || !signature) return json({ error: 'Missing payment details' }, 400)

  if (!hmacOk(`${rOrderId}|${paymentId}`, signature, config().keySecret)) return json({ error: 'Payment signature did not match' }, 400)

  if (missingConfig().length) return json({ error: 'Payments are not configured yet.' }, 503)
  const db = admin()
  const { data: order } = await db.from('orders').select('*').eq('id', orderId).single()
  if (!order || order.razorpay_order_id !== rOrderId) return json({ error: 'Payment does not belong to this order' }, 400)

  try {
    let payment = await rzp(`/payments/${paymentId}`)
    if (payment.order_id !== rOrderId) return json({ error: 'Payment does not belong to this order' }, 400)
    // If auto-capture is off in the Razorpay dashboard, capture here so the money actually settles.
    if (payment.status === 'authorized') payment = await rzp(`/payments/${paymentId}/capture`, { method: 'POST', body: { amount: payment.amount, currency: payment.currency } })
    if (payment.status !== 'captured') return json({ error: `Payment is ${payment.status}` }, 402)
    const updated = await markPaid(db, order, payment)
    return json({ ok: true, order: { id: updated.id, status: updated.status, payment_status: updated.payment_status, amount_paid: updated.amount_paid, total: updated.total } })
  } catch (ex) {
    return json({ error: ex.message }, ex.status || 500)
  }
}
