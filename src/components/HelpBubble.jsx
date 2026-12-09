import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { CONTACT } from '../data/contact'
import { Close, Instagram, Mail, Phone, WhatsApp } from './Icons'
import { track } from '../lib/track'

const OPTIONS = [
  { href: CONTACT.whatsappHref, label: 'Chat on WhatsApp', sub: CONTACT.whatsappDisplay, Icon: WhatsApp, cls: 'wa', external: true },
  { href: CONTACT.phoneHref, label: 'Call us', sub: CONTACT.phoneDisplay, Icon: Phone, cls: 'call' },
  { href: CONTACT.emailHref, label: 'Email us', sub: CONTACT.email, Icon: Mail, cls: 'mail' },
  { href: CONTACT.instagramHref, label: 'DM on Instagram', sub: CONTACT.instagramHandle, Icon: Instagram, cls: 'ig', external: true },
]

export default function HelpBubble() {
  const [open, setOpen] = useState(false)
  return (
    <div className="help-bubble">
      <AnimatePresence>
        {open && (
          <motion.div className="help-card" initial={{ opacity: 0, y: 16, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 16, scale: 0.95 }} transition={{ duration: 0.22 }}>
            <strong>Hey sneakerhead 👋</strong>
            <p>Sizing, an order or a legit check? We usually reply within minutes.</p>
            {OPTIONS.map(({ href, label, sub, Icon, cls, external }, i) => (
              <motion.a key={label} href={href} className="help-opt" onClick={() => track('contact_click', { channel: cls, where: 'chat_bubble' })} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0, transition: { delay: 0.05 * i } }} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
                <span className={`help-opt-icon help-opt-icon--${cls}`}><Icon width={18} height={18} /></span>
                <span><b>{label}</b><small>{sub}</small></span>
              </motion.a>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
      <motion.button className="help-fab" whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.92 }} onClick={() => { if (!open) track('chat_bubble_open'); setOpen((o) => !o) }} aria-label={open ? 'Close contact options' : 'Contact FlipDrip'}>
        {open ? <Close /> : <WhatsApp width={28} height={28} />}
      </motion.button>
    </div>
  )
}
