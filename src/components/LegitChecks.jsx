import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Shield, Plus, Minus, Arrow } from './Icons'

export const CHECKS = [
  ['Trusted sourcing', 'Every pair comes from vetted retailers and suppliers. We check where it came from before it enters the vault.'],
  ['Box & label check', 'Box construction, print quality and size label are matched against retail references: style code, colourway and barcode.'],
  ['Shape & silhouette', 'Overall shape, toe box and heel profile are compared side by side with verified retail pairs.'],
  ['Stitching & construction', 'Stitch density, spacing and panel alignment are checked for factory-level consistency.'],
  ['Materials & texture', 'Leather, suede, mesh and sole materials are inspected by look, feel and smell.'],
  ['Logos & branding', 'Logo placement, fonts, embroidery and prints are checked against authentic references.'],
  ['Insole & inner tags', 'Insole printing, inner tags and production dates are verified for consistency.'],
  ['UV light test', 'A UV pass reveals hidden stamps, glue marks and stitching guides that fakes get wrong.'],
  ['Final sign-off', 'A senior authenticator signs off and the pair is sealed with a FlipDrip tag before it ships.'],
]

export default function LegitChecks({ limit = 9 }) {
  const [open, setOpen] = useState(0)
  return (
    <section className="legit">
      <div className="container legit-grid">
        <motion.div initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="legit-intro">
          <span className="mono-label"><Shield width={16} height={16} /> Vault verified authentic</span>
          <h2>Nine checks before a pair is yours.</h2>
          <p>Every pair is checked by hand by our authenticators, then verified with technology before it ships to you.</p>
          <Link to="/about" className="btn btn--light">Our authenticity guarantee <Arrow width={16} height={16} /></Link>
        </motion.div>
        <div className="legit-list">
          {CHECKS.slice(0, limit).map(([t, d], i) => (
            <div key={t} className={`legit-item ${open === i ? 'on' : ''}`}>
              <button onClick={() => setOpen(open === i ? -1 : i)}>
                <span className="mono">{String(i + 1).padStart(2, '0')}</span>
                <strong>{t}</strong>
                {open === i ? <Minus width={18} /> : <Plus width={18} />}
              </button>
              <AnimatePresence initial={false}>
                {open === i && (
                  <motion.p initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
                    {d}
                  </motion.p>
                )}
              </AnimatePresence>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
