import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../context/StoreContext'
import { CONTACT } from '../data/contact'
import { businessName } from '../data/business'
import { Logo } from './Navbar'
import { Arrow, Instagram, Mail, Phone, WhatsApp } from './Icons'
import { track } from '../lib/track'

export default function Footer() {
  const [email, setEmail] = useState('')
  const { toast, subscribe: saveSubscriber } = useStore()
  const subscribe = async (e) => {
    e.preventDefault()
    if (!/^\S+@\S+\.\S+$/.test(email)) return toast('Enter a valid email', 'err')
    try {
      await saveSubscriber(email.trim())
      toast("You're on the list. First dibs on every drop.")
      setEmail('')
    } catch {
      toast('Could not subscribe right now. Try again.', 'err')
    }
  }
  return (
    <footer className="footer" onClick={(e) => { const a = e.target.closest('a[href^="http"], a[href^="tel:"], a[href^="mailto:"]'); if (a) track('contact_click', { href: a.getAttribute('href').split('?')[0], where: 'footer' }) }}>
      <div className="container footer-grid">
        <div>
          <Logo light />
          <p className="footer-blurb">Authentic sneakers, verified pairs and fast shipping across India. Built by sneakerheads, for sneakerheads.</p>
          <div className="socials">
            <a href={CONTACT.instagramHref} target="_blank" rel="noopener noreferrer" aria-label="FlipDrip on Instagram" className="social social--ig"><Instagram width={20} height={20} /></a>
            <a href={CONTACT.whatsappHref} target="_blank" rel="noopener noreferrer" aria-label="Chat with FlipDrip on WhatsApp" className="social social--wa"><WhatsApp width={20} height={20} /></a>
            <a href={CONTACT.emailHref} aria-label="Email FlipDrip" className="social"><Mail width={19} height={19} /></a>
          </div>
        </div>
        <div>
          <h4>Shop</h4>
          <Link to="/shop">All sneakers</Link>
          <Link to="/shop?tag=new">New drops</Link>
          <Link to="/brands">Brands</Link>
          <Link to="/shop?cat=Running">Running</Link>
          <Link to="/shop?sale=1">Sale</Link>
        </div>
        <div>
          <h4>Help</h4>
          <Link to="/help">FAQ</Link>
          <Link to="/contact">Contact us</Link>
          <Link to="/shipping-policy">Shipping policy</Link>
          <Link to="/refund-policy">Refund &amp; cancellation</Link>
          <Link to="/help#sizing">Size guide</Link>
          <Link to="/profile?tab=orders">Track order</Link>
          <Link to="/about">Authenticity</Link>
        </div>
        <div className="footer-contact">
          <h4>Contact us</h4>
          <a href={CONTACT.phoneHref}><Phone width={16} height={16} /> {CONTACT.phoneDisplay}</a>
          <a href={CONTACT.whatsappHref} target="_blank" rel="noopener noreferrer"><WhatsApp width={16} height={16} /> WhatsApp {CONTACT.whatsappDisplay}</a>
          <a href={CONTACT.emailHref}><Mail width={16} height={16} /> {CONTACT.email}</a>
          <a href={CONTACT.instagramHref} target="_blank" rel="noopener noreferrer"><Instagram width={16} height={16} /> {CONTACT.instagramHandle}</a>
        </div>
        <form onSubmit={subscribe} className="newsletter">
          <h4>Get the drop alerts</h4>
          <p>Restocks, raffles and early access. No spam.</p>
          <div className="newsletter-field">
            <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Enter your email" />
            <button aria-label="Subscribe"><Arrow /></button>
          </div>
        </form>
      </div>
      <div className="container footer-bottom">
        <span>© 2026 {businessName()}. All rights reserved.</span>
        <span className="footer-legal"><Link to="/terms">Terms</Link> · <Link to="/privacy">Privacy</Link> · <Link to="/refund-policy">Refunds</Link> · <Link to="/shipping-policy">Shipping</Link></span>
        <span>Secure payments · UPI · Cards · COD</span>
      </div>
    </footer>
  )
}
