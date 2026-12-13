// POST { orderId } → a Razorpay order for the amount due now on that FlipDrip order.
// The amount is read from the database (computed there by place_order), never taken from the browser.
import { admin, dueNow, json, missingConfig, readJson, rzp, config } from '../_lib/pay.js'

export async function POST(req) {
  const missing = missingConfig()
  if (missing.length) return json({ error: `Payments are not configured yet (missing ${missing.join(', ')}).` }, 503)

  const { orderId } = await readJson(req)
  if (!/^FD[A-Z0-9]{6,12}$/.test(orderId || '')) return json({ error: 'Invalid order' }, 400)

  const db = admin()
  const { data: order, error } = await db.from('orders').select('*').eq('id', orderId).single()
  if (error || !order) return json({ error: 'Order not found' }, 404)
  if (order.status === 'Cancelled') return json({ error: 'This order was cancelled' }, 409)
  if (order.payment_status === 'paid' || order.payment_status === 'advance_paid') return json({ error: 'This order is already paid', paid: true }, 409)

  const amount = dueNow(order)
  if (amount * 100 < 100) return json({ error: 'Amount must be at least ₹1 (100 paise)' }, 400)

  // Reuse the Razorpay order on retries, as long as it is still open for the same amount.
  let rOrder = null
  if (order.razorpay_order_id) {
    rOrder = await rzp(`/orders/${order.razorpay_order_id}`).catch(() => null)
    // Razorpay already has the money (the confirmation just hasn't reached us yet): never charge twice.
    if (rOrder?.status === 'paid' || (rOrder?.amount_paid || 0) > 0) return json({ error: 'This order is already paid', paid: true }, 409)
    if (rOrder && rOrder.amount !== amount * 100) rOrder = null
  }
  if (!rOrder) {
    try {
      rOrder = await rzp('/orders', {
        method: 'POST',
        body: { amount: amount * 100, currency: 'INR', receipt: order.id, notes: { flipdrip_order_id: order.id, payment_method: order.payment_method } },
      })
    } catch (ex) {
      return json({ error: ex.message }, ex.status || 500)
    }
    const { error: upErr } = await db.from('orders').update({ razorpay_order_id: rOrder.id, amount_due_now: amount }).eq('id', order.id)
    if (upErr) return json({ error: upErr.message }, 500)
  }

  return json({
    keyId: config().keyId,
    razorpayOrderId: rOrder.id,
    amount: rOrder.amount,
    currency: rOrder.currency,
    orderId: order.id,
    total: order.total,
    dueNow: amount,
    prefill: { name: order.ship_to?.name || '', email: order.email, contact: order.phone || '' },
  })
}
