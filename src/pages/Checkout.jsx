import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useStore } from '../context/StoreContext'
import { formatINR } from '../data/products'
import Img from '../components/Img'
import { OrderSummary } from './Cart'
import { Check, Lock } from '../components/Icons'
import { track } from '../lib/track'
import { payForOrder, PaymentCancelled } from '../lib/razorpay'
import { useLenis } from '../components/SmoothScroll'

const STEPS = ['Shipping', 'Payment', 'Review']
const PAYMENTS = [
  ['online', 'Pay online', 'UPI, cards, netbanking & wallets via Razorpay'],
  ['cod', 'Partial cash on delivery', '50% to be paid in advance, rest on delivery'],
]
const advanceOf = (total) => Math.ceil(total / 2)

export default function Checkout() {
  const { cart, user, createOrder, completeOrder, payOnline, total } = useStore()
  const navigate = useNavigate()
  const def = user.addresses.find((a) => a.default) || user.addresses[0] || {}
  const [step, setStep] = useState(0)
  const [ship, setShip] = useState({ name: user.loggedIn && user.loaded ? user.name : '', phone: user.phone, email: user.email, line1: def.line1 || '', line2: def.line2 || '', city: def.city || '', state: def.state || '', pin: def.pin || '' })
  const [pay, setPay] = useState('online')
  const [errors, setErrors] = useState({})
  const [placing, setPlacing] = useState(false)
  const [placeErr, setPlaceErr] = useState('')
  // Opened before the account finished loading: fill in what's still blank once it arrives.
  useEffect(() => {
    if (!user.loggedIn || !user.loaded) return
    const d = user.addresses.find((a) => a.default) || user.addresses[0] || {}
    setShip((s) => {
      const noAddr = !s.line1 && !s.line2 && !s.city && !s.state && !s.pin
      return {
        ...s,
        name: s.name || user.name, phone: s.phone || user.phone, email: s.email || user.email,
        ...(noAddr ? { line1: d.line1 || '', line2: d.line2 || '', city: d.city || '', state: d.state || '', pin: d.pin || '' } : {}),
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.loggedIn, user.loaded])
  // Money taken but not yet confirmed: never offer to pay again for the same bag.
  const [paidUnconfirmed, setPaidUnconfirmed] = useState(false)
  // The order created for this bag, kept so a cancelled payment can be retried without a duplicate order.
  const [pending, setPending] = useState(null)
  // Each step starts at the top of the form: otherwise, after "Continue" near the bottom of a
  // long step, the next (shorter) step is out of view and the page looks empty.
  const lenis = useLenis()
  const top = useRef(null)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    const el = top.current
    if (!el || el.getBoundingClientRect().top > 160) return
    const y = el.getBoundingClientRect().top + window.scrollY - 140
    lenis ? lenis.scrollTo(y, { duration: 0.6 }) : window.scrollTo({ top: y, behavior: 'smooth' })
  }, [step, lenis])

  if (!cart.length)
    return (
      <div className="container empty empty--page">
        <h1 className="display">Nothing to check out</h1>
        <Link to="/shop" className="btn btn--dark">Back to the shop</Link>
      </div>
    )

  const validate = () => {
    const e = {}
    if (!ship.name.trim()) e.name = 'Required'
    if (!/^[+\d\s-]{10,}$/.test(ship.phone)) e.phone = 'Enter a valid phone'
    if (!/^\S+@\S+\.\S+$/.test(ship.email)) e.email = 'Enter a valid email'
    if (!ship.line1.trim()) e.line1 = 'Required'
    if (!ship.city.trim()) e.city = 'Required'
    if (!/^\d{6}$/.test(ship.pin)) e.pin = '6-digit pincode'
    setErrors(e)
    return !Object.keys(e).length
  }
  const next = () => {
    if (step === 0 && !validate()) return
    track('checkout_step', { step: STEPS[step + 1] })
    setStep((s) => s + 1)
  }
  const bagKey = JSON.stringify([cart.map((l) => [l.key, l.qty]), pay, ship, total])
  const place = async () => {
    setPlacing(true)
    setPlaceErr('')
    const method = PAYMENTS.find((p) => p[0] === pay)[1]
    try {
      let order = pending?.bagKey === bagKey ? pending.order : null
      if (!order) {
        order = await createOrder({ shipTo: ship, payment: method })
        setPending({ bagKey, order })
      }
      track('payment_started', { order_id: order.id, method: pay })
      if (payOnline) {
        const res = await payForOrder(order.id, { description: pay === 'cod' ? `50% advance · Order #${order.id}` : `Order #${order.id}` })
        order = { ...order, status: res.order.status, total: res.order.total, paymentStatus: res.order.payment_status, amountPaid: res.order.amount_paid }
      }
      setPending(null)
      completeOrder(order)
      navigate(`/order/${order.id}`)
    } catch (ex) {
      if (ex instanceof PaymentCancelled) {
        track('payment_cancelled', { method: pay })
        setPlaceErr(`${ex.message} Your bag is saved, tap Pay to try again.`)
      } else if (ex.paid && ex.confirmed === false) {
        setPaidUnconfirmed(true)
        setPlaceErr(ex.message)
      } else if (ex.paid) {
        setPending(null)
        setPaidUnconfirmed(true)
        setPlaceErr('This order is already paid. Check your orders.')
      } else {
        setPlaceErr(ex.message || 'Could not place the order. Please try again.')
      }
      setPlacing(false)
    }
  }
  const field = (k, label, props = {}) => (
    <label className={`field ${errors[k] ? 'field--err' : ''}`}>
      <span>{label}</span>
      <input value={ship[k]} onChange={(e) => setShip({ ...ship, [k]: e.target.value })} {...props} />
      {errors[k] && <small>{errors[k]}</small>}
    </label>
  )

  return (
    <div className="container checkout">
      <h1 className="display">Checkout</h1>
      <div className="stepper" ref={top}>
        {STEPS.map((s, i) => (
          <button key={s} className={`step ${i === step ? 'step--on' : ''} ${i < step ? 'step--done' : ''}`} onClick={() => i < step && setStep(i)}>
            <span>{i < step ? <Check width={14} /> : i + 1}</span> {s}
          </button>
        ))}
        <div className="stepper-line"><motion.span animate={{ width: `${(step / (STEPS.length - 1)) * 100}%` }} /></div>
      </div>
      <div className="cart-grid">
        <div className="checkout-panel">
          <AnimatePresence mode="wait">
            <motion.div key={step} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.3 }}>
              {step === 0 && (
                <>
                  <h3>Shipping details</h3>
                  {user.addresses.length > 0 && (
                    <div className="saved-addrs">
                      {user.addresses.map((a) => (
                        <button key={a.id} className="addr-chip" onClick={() => setShip({ ...ship, ...a })}>
                          <strong>{a.label}</strong><small>{a.line1}, {a.city}</small>
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="form-grid">
                    {field('name', 'Full name')}
                    {field('phone', 'Phone')}
                    {field('email', 'Email', { type: 'email' })}
                    {field('pin', 'Pincode', { maxLength: 6 })}
                    {field('line1', 'Address line 1')}
                    {field('line2', 'Address line 2 (optional)')}
                    {field('city', 'City')}
                    {field('state', 'State')}
                  </div>
                </>
              )}
              {step === 1 && (
                <>
                  <h3>Payment method</h3>
                  {PAYMENTS.map(([k, t, d]) => (
                    <button key={k} className={`pay-opt ${pay === k ? 'pay-opt--on' : ''}`} onClick={() => setPay(k)}>
                      <span className="radio" />
                      <div><strong>{t}</strong><small>{d}</small></div>
                    </button>
                  ))}
                  {pay === 'cod' && (
                    <p className="cod-split">Pay <strong>{formatINR(advanceOf(total))}</strong> now (50% advance) · <strong>{formatINR(total - advanceOf(total))}</strong> on delivery</p>
                  )}
                  <p className="secure"><Lock width={14} /> {payOnline ? 'Secured by Razorpay. You pay on the next step.' : 'Demo mode: no payment is taken.'}</p>
                </>
              )}
              {step === 2 && (
                <>
                  <h3>Review your order</h3>
                  <div className="review-block">
                    <small className="eyebrow">Ship to</small>
                    <p>{ship.name} · {ship.phone}<br />{ship.line1}{ship.line2 && `, ${ship.line2}`}, {ship.city}, {ship.state} {ship.pin}</p>
                    <small className="eyebrow">Payment</small>
                    <p>{PAYMENTS.find((p) => p[0] === pay)[1]}{pay === 'cod' && <><br />{formatINR(advanceOf(total))} advance now · {formatINR(total - advanceOf(total))} on delivery</>}</p>
                  </div>
                  {cart.map((l) => (
                    <div key={l.key} className="mini-line">
                      <div className="mini-thumb"><Img id={l.product.image} w={220} h={220} alt={l.product.name} /></div>
                      <div><strong>{l.product.name}</strong><small>{l.product.single ? `Qty ${l.qty}` : `${l.size} × ${l.qty}`}</small></div>
                      <span>{formatINR(l.price * l.qty)}</span>
                    </div>
                  ))}
                </>
              )}
            </motion.div>
          </AnimatePresence>
          {step === 2 && <p className="muted legal-consent">By paying, you agree to our <Link to="/terms">Terms</Link>, <Link to="/refund-policy">Refund &amp; cancellation</Link> and <Link to="/privacy">Privacy</Link> policies. No returns or exchanges for size or fit.</p>}
          {placeErr && <p className="err-text">{placeErr}</p>}
          <div className="checkout-nav">
            {step > 0 ? <button className="btn btn--ghost" onClick={() => setStep(step - 1)}>Back</button> : <Link to="/cart" className="btn btn--ghost">Back to bag</Link>}
            {step < 2 ? (
              <button className="btn btn--dark" onClick={next}>Continue to {STEPS[step + 1].toLowerCase()}</button>
            ) : (
              <button className="btn btn--gold" onClick={place} disabled={placing || paidUnconfirmed}>
                {placing ? <span className="spinner" /> : pay === 'cod' ? `Pay ${formatINR(advanceOf(total))} advance` : `Pay ${formatINR(total)}`}
              </button>
            )}
          </div>
        </div>
        <OrderSummary />
      </div>
    </div>
  )
}
