import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useStore } from '../context/StoreContext'
import { formatINR } from '../data/products'
import Img from '../components/Img'
import { OrderSummary } from './Cart'
import { Check, Lock } from '../components/Icons'
import { track } from '../lib/track'

const STEPS = ['Shipping', 'Payment', 'Review']
const PAYMENTS = [
  ['upi', 'UPI', 'GPay, PhonePe, Paytm'],
  ['card', 'Credit / Debit card', 'Visa, Mastercard, RuPay'],
  ['cod', 'Partial cash on delivery', 'Pay ₹500 now, rest on delivery'],
]

export default function Checkout() {
  const { cart, user, placeOrder, total } = useStore()
  const navigate = useNavigate()
  const def = user.addresses.find((a) => a.default) || user.addresses[0] || {}
  const [step, setStep] = useState(0)
  const [ship, setShip] = useState({ name: user.loggedIn ? user.name : '', phone: user.phone, email: user.email, line1: def.line1 || '', line2: def.line2 || '', city: def.city || '', state: def.state || '', pin: def.pin || '' })
  const [pay, setPay] = useState('upi')
  const [errors, setErrors] = useState({})
  const [placing, setPlacing] = useState(false)
  const [placeErr, setPlaceErr] = useState('')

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
  const place = async () => {
    setPlacing(true)
    setPlaceErr('')
    try {
      const id = await placeOrder({ shipTo: ship, payment: PAYMENTS.find((p) => p[0] === pay)[1] })
      navigate(`/order/${id}`)
    } catch (ex) {
      setPlaceErr(ex.message || 'Could not place the order. Please try again.')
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
      <div className="stepper">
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
                  {pay === 'card' && (
                    <motion.div className="form-grid" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                      <label className="field field--full"><span>Card number</span><input placeholder="4242 4242 4242 4242" /></label>
                      <label className="field"><span>Expiry</span><input placeholder="MM/YY" /></label>
                      <label className="field"><span>CVV</span><input placeholder="•••" /></label>
                    </motion.div>
                  )}
                  {pay === 'upi' && <label className="field"><span>UPI ID</span><input placeholder="name@upi" /></label>}
                  <p className="secure"><Lock width={14} /> Demo store: no payment is taken.</p>
                </>
              )}
              {step === 2 && (
                <>
                  <h3>Review your order</h3>
                  <div className="review-block">
                    <small className="eyebrow">Ship to</small>
                    <p>{ship.name} · {ship.phone}<br />{ship.line1}{ship.line2 && `, ${ship.line2}`}, {ship.city}, {ship.state} {ship.pin}</p>
                    <small className="eyebrow">Payment</small>
                    <p>{PAYMENTS.find((p) => p[0] === pay)[1]}</p>
                  </div>
                  {cart.map((l) => (
                    <div key={l.key} className="mini-line">
                      <div className="mini-thumb"><Img id={l.product.image} w={220} h={220} alt={l.product.name} /></div>
                      <div><strong>{l.product.name}</strong><small>UK {l.size} × {l.qty}</small></div>
                      <span>{formatINR(l.product.price * l.qty)}</span>
                    </div>
                  ))}
                </>
              )}
            </motion.div>
          </AnimatePresence>
          {placeErr && <p className="err-text">{placeErr}</p>}
          <div className="checkout-nav">
            {step > 0 ? <button className="btn btn--ghost" onClick={() => setStep(step - 1)}>Back</button> : <Link to="/cart" className="btn btn--ghost">Back to bag</Link>}
            {step < 2 ? (
              <button className="btn btn--dark" onClick={next}>Continue to {STEPS[step + 1].toLowerCase()}</button>
            ) : (
              <button className="btn btn--gold" onClick={place} disabled={placing}>
                {placing ? <span className="spinner" /> : `Place order · ${formatINR(total)}`}
              </button>
            )}
          </div>
        </div>
        <OrderSummary />
      </div>
    </div>
  )
}
