// Opens Razorpay Checkout for a FlipDrip order and resolves once the server has verified the payment.
// The browser never decides the amount: /api/razorpay/create-order reads it from the database.

let scriptPromise
const loadCheckout = () =>
  (scriptPromise ||= new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve()
    const s = document.createElement('script')
    s.src = 'https://checkout.razorpay.com/v1/checkout.js'
    s.onload = () => resolve()
    s.onerror = () => { scriptPromise = null; reject(new Error('Could not load Razorpay. Check your connection and try again.')) }
    document.body.appendChild(s)
  }))

const post = async (url, body) => {
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw Object.assign(new Error(data.error || 'Payment service unavailable. Please try again.'), data)
  return data
}

export class PaymentCancelled extends Error {}

export async function payForOrder(orderId, { description } = {}) {
  const [, rp] = await Promise.all([loadCheckout(), post('/api/razorpay/create-order', { orderId })])
  const response = await new Promise((resolve, reject) => {
    let lastError = ''
    const checkout = new window.Razorpay({
      key: rp.keyId,
      order_id: rp.razorpayOrderId,
      amount: rp.amount,
      currency: rp.currency,
      name: 'FlipDrip',
      description: description || `Order #${orderId}`,
      image: `${location.origin}/favicon.png`,
      prefill: rp.prefill,
      notes: { flipdrip_order_id: orderId },
      theme: { color: '#111111' },
      handler: resolve,
      modal: {
        ondismiss: () => reject(new PaymentCancelled(lastError || 'Payment was cancelled.')),
        confirm_close: true,
      },
    })
    // Razorpay keeps its window open after a failure so the buyer can retry with another method.
    checkout.on('payment.failed', (r) => { lastError = r?.error?.description || 'Payment failed.' })
    checkout.open()
  })
  // The money has moved at this point. If our server can't be reached, the Razorpay webhook still
  // marks the order paid, so tell the buyer that instead of showing a raw network error.
  try {
    return await post('/api/razorpay/verify', { orderId, ...response })
  } catch (ex) {
    if (ex instanceof TypeError || !ex.error) {
      throw Object.assign(new Error(`Your payment went through, but we couldn't confirm it just now. Don't pay again: order #${orderId} will be confirmed automatically within a few minutes. Questions? Message us on WhatsApp.`), { paid: true, confirmed: false })
    }
    throw ex
  }
}
