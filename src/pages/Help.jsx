import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import SizeCharts from '../components/SizeCharts'
import { useStore } from '../context/StoreContext'
import { Plus, Minus, Instagram, Mail, Phone, WhatsApp } from '../components/Icons'
import { CONTACT } from '../data/contact'
import { FREE_SHIPPING_OVER, formatINR } from '../data/products'

const FAQ = [
  ['shipping', 'How long does shipping take?', `Delivery takes 15–25 days from the day you order, after every pair passes our legit check. You get a tracking link as soon as it ships. Shipping is free over ${formatINR(FREE_SHIPPING_OVER)}.`],
  ['auth', 'Are your sneakers authentic?', 'Yes, every pair passes our 9-step legit check and ships with a tamper-proof tag. If anything is not authentic, we refund 2x.'],
  ['cod', 'Do you offer cash on delivery?', 'Partial COD is available across India: 50% of the order value is to be paid in advance to confirm it, and the rest on delivery.'],
  ['sizing', 'How do I find my size?', 'Use the chart below and pick the brand first: Nike, Adidas, New Balance, Puma and Vans all convert sizes a little differently. Still unsure? Message us on WhatsApp before you order.'],
]

export default function Help() {
  const [open, setOpen] = useState('shipping')
  const { toast, sendMessage } = useStore()
  const [sending, setSending] = useState(false)
  const send = async (e) => {
    e.preventDefault()
    const form = e.target
    const d = Object.fromEntries(new FormData(form))
    setSending(true)
    try {
      await sendMessage({ name: d.name, email: d.email, message: d.order ? `Order: ${d.order}\n\n${d.message}` : d.message })
      form.reset()
      toast("Message sent. We'll reply within a few hours.")
    } catch {
      toast('Could not send. Please WhatsApp us instead.', 'err')
    } finally {
      setSending(false)
    }
  }
  return (
    <div className="container section help-page">
      <h1 className="display">Help centre</h1>
      <p className="mono-sub">Answers, sizing and support</p>
      <div className="help-grid">
        <div>
          {FAQ.map(([k, q, a]) => (
            <div key={k} id={k} className="acc-item acc-item--big">
              <button onClick={() => setOpen(open === k ? '' : k)}>{q} {open === k ? <Minus width={18} /> : <Plus width={18} />}</button>
              <AnimatePresence initial={false}>
                {open === k && <motion.p initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}>{a}</motion.p>}
              </AnimatePresence>
            </div>
          ))}
          <h3 id="sizing-chart">Size chart</h3>
          <SizeCharts />
        </div>
        <form className="contact-card" onSubmit={send}>
          <h3>Contact us</h3>
          <div className="contact-rows">
            <a href={CONTACT.phoneHref}><Phone width={18} /> <span><small>Phone</small>{CONTACT.phoneDisplay}</span></a>
            <a href={CONTACT.whatsappHref} target="_blank" rel="noopener noreferrer"><WhatsApp width={18} /> <span><small>WhatsApp</small>{CONTACT.whatsappDisplay}</span></a>
            <a href={CONTACT.emailHref}><Mail width={18} /> <span><small>Email</small>{CONTACT.email}</span></a>
            <a href={CONTACT.instagramHref} target="_blank" rel="noopener noreferrer"><Instagram width={18} /> <span><small>Instagram</small>{CONTACT.instagramHandle}</span></a>
          </div>
          <h4>Or write to us</h4>
          <label className="field"><span>Name</span><input name="name" required /></label>
          <label className="field"><span>Email</span><input name="email" type="email" required /></label>
          <label className="field"><span>Order number (optional)</span><input name="order" /></label>
          <label className="field"><span>Message</span><textarea name="message" rows={4} maxLength={3800} required /></label>
          <button className="btn btn--dark btn--block" disabled={sending}>{sending ? 'Sending…' : 'Send message'}</button>
          <small className="muted">Mon–Sat, 10am–8pm IST</small>
        </form>
      </div>
    </div>
  )
}
