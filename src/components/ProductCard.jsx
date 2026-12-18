import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useStore } from '../context/StoreContext'
import { discount, formatINR, shortSize } from '../data/products'
import Img, { preload } from './Img'
import { Bolt, Heart, Truck } from './Icons'

export default function ProductCard({ product: p, index = 0, inRail = false }) {
  const { wishlist, toggleWish, addToCart, toast } = useStore()
  const [quick, setQuick] = useState(false)
  const wished = wishlist.includes(p.id)
  const off = discount(p)

  return (
    <motion.article
      className="card"
      // In sideways rails, cards only fade in: sliding up would make them jump vertically while swiping.
      initial={{ opacity: 0, y: inRail ? 0 : 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.5, delay: (index % 5) * 0.06 }}
      onMouseLeave={() => setQuick(false)}
      onMouseEnter={() => preload(p.image, 1100, 1000)}
    >
      <div className="card-media">
        <div className="card-badges">
          {!p.inStock ? (
            <span className="tag tag--dark">Sold out</span>
          ) : p.tags.includes('instant') ? (
            <span className="tag tag--navy"><Bolt width={12} height={12} /> Instant ship</span>
          ) : off > 0 ? (
            <span className="tag tag--red">{off}% off</span>
          ) : p.tags.includes('new') ? (
            <span className="tag tag--dark">New</span>
          ) : null}
        </div>
        <motion.button className={`wish ${wished ? 'wish--on' : ''}`} whileTap={{ scale: 0.8 }} onClick={() => toggleWish(p.id)} aria-label="Toggle wishlist">
          <Heart filled={wished} width={18} height={18} />
        </motion.button>
        <Link to={`/product/${p.slug}`} className="card-art" aria-label={p.name}>
          <Img id={p.image} w={560} h={560} alt={p.name} className="card-img" />
        </Link>
        <span className="card-ship"><Truck width={13} height={13} /> Free shipping</span>
        {p.inStock && <button className="quick-btn" onClick={() => {
          if (!p.single) return setQuick(true)
          addToCart(p, p.sizes[0].label); toast(`Added ${p.name}`)
        }}>Quick add</button>}
        <AnimatePresence>
          {quick && (
            <motion.div className="quick-sizes" initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'tween', duration: 0.25 }}>
              <span className="eyebrow">{p.sized ? `Select size${p.sizes.every((s) => s.label.startsWith('UK')) ? ' (UK)' : ''}` : 'Choose option'}</span>
              <div className={`quick-grid ${p.sized ? '' : 'quick-grid--options'}`}>
                {p.sizes.map((s) => (
                  <button key={s.label} disabled={!s.ok} title={s.label} onClick={() => { addToCart(p, s.label); toast(`Added ${p.name} · ${s.label}`); setQuick(false) }}>
                    {shortSize(s.label)}
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <Link to={`/product/${p.slug}`} className="card-body">
        <span className="card-brand">{p.brand} · {p.category}</span>
        <h3>{p.name}</h3>
        <div className="card-meta">
          <span className="price">
            {p.priceVaries && <small>From </small>}{formatINR(p.price)} {off > 0 && <s>{formatINR(p.mrp)}</s>}
          </span>
        </div>
      </Link>
    </motion.article>
  )
}
