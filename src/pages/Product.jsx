import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useStore } from '../context/StoreContext'
import { PRODUCTS, SIZES, DELIVERY, discount, findBySlug, formatINR, sizeIn, FREE_SHIPPING_OVER } from '../data/products'
import Img from '../components/Img'
import SizeGuide from '../components/SizeGuide'
import ProductRail from '../components/ProductRail'
import QtyStepper from '../components/QtyStepper'
import { Arrow, Bag, Box, Clock, Heart, Lock, Pin, Ruler, Shield, Star, Truck, Plus, Minus, Check } from '../components/Icons'
import NotFound from './NotFound'


const REVIEWS = [
  { name: 'Arjun M.', stars: 5, size: 'True to size', text: 'Came double-boxed with the legit tag. Leather quality is exactly like retail. Shipping was 2 days to Pune.' },
  { name: 'Sana K.', stars: 5, size: 'True to size', text: 'Third pair from the vault. Never had a single issue, the legit check card is a nice touch.' },
  { name: 'Rohit P.', stars: 4, size: 'Runs slightly big', text: 'Great pair, went half size down and it fits perfectly. Box had a small dent but shoes were mint.' },
]

export default function Product() {
  const { slug } = useParams()
  const p = findBySlug(slug)
  const navigate = useNavigate()
  const { addToCart, toggleWish, wishlist, viewed, toast, user } = useStore()
  const [view, setView] = useState(0)
  const [zoom, setZoom] = useState(null)
  const [size, setSize] = useState(null)
  const [system, setSystem] = useState('UK')
  const [qty, setQty] = useState(1)
  const [guide, setGuide] = useState(false)
  const [shake, setShake] = useState(0)
  const [added, setAdded] = useState(false)
  const [pin, setPin] = useState('')
  const [eta, setEta] = useState(null)
  const [open, setOpen] = useState('desc')

  useEffect(() => {
    if (!p) return
    viewed(p.id)
    setSize(null); setView(0); setQty(1); setAdded(false)
  }, [p?.id])

  const related = useMemo(() => (p ? PRODUCTS.filter((x) => x.id !== p.id && (x.brand === p.brand || x.category === p.category)).slice(0, 8) : []), [p])
  if (!p) return <NotFound />

  const off = discount(p)
  const wished = wishlist.includes(p.id)
  const lowStock = size && [7, 9.5, 10.5].includes(size)

  const add = (buyNow) => {
    if (!size) {
      setShake((s) => s + 1)
      toast('Pick a size first', 'err')
      return
    }
    addToCart(p, size, qty)
    setAdded(true)
    setTimeout(() => setAdded(false), 1800)
    if (buyNow) navigate('/checkout')
  }
  const checkPin = (e) => {
    e.preventDefault()
    if (!/^\d{6}$/.test(pin)) return setEta('err')
    const fmt = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) }
    setEta(`${fmt(DELIVERY.min)} – ${fmt(DELIVERY.max)}`)
  }

  return (
    <>
      <div className="container pdp">
        <p className="crumbs"><Link to="/">Home</Link> / <Link to={`/shop?brand=${encodeURIComponent(p.brand)}`}>{p.brand}</Link> / {p.name}</p>
        <div className="pdp-grid">
          <div className="gallery">
            <div
              className={`gallery-main ${zoom ? 'gallery-main--zoom' : ''}`}
              onMouseMove={(e) => {
                const r = e.currentTarget.getBoundingClientRect()
                setZoom(`${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`)
              }}
              onMouseLeave={() => setZoom(null)}
            >
              {off > 0 && <span className="tag tag--red gallery-tag">{off}% off</span>}
              <AnimatePresence initial={false}>
                <motion.div key={view} className="gallery-art" initial={{ opacity: 0, scale: 1.04 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}>
                  <Img id={p.gallery[view]} w={1100} h={1000} eager alt={p.name} style={zoom ? { '--origin': zoom } : undefined} />
                </motion.div>
              </AnimatePresence>
              <div className="gallery-nav">
                <button className="round-btn round-btn--light" onClick={() => setView((view - 1 + p.gallery.length) % p.gallery.length)} aria-label="Previous photo"><Arrow style={{ transform: 'rotate(180deg)' }} /></button>
                <button className="round-btn round-btn--light" onClick={() => setView((view + 1) % p.gallery.length)} aria-label="Next photo"><Arrow /></button>
              </div>
            </div>
            <div className="thumbs">
              {p.gallery.map((g, k) => (
                <button key={g + k} className={`thumb ${view === k ? 'thumb--on' : ''}`} onClick={() => setView(k)}>
                  <Img id={g} w={220} h={200} alt="" />
                </button>
              ))}
            </div>
          </div>

          <div className="pdp-info">
            <span className="card-brand">{p.brand} · {p.category}</span>
            <h1 className="pdp-title">{p.name}</h1>
            <p className="muted">{p.colorway}</p>
            <a href="#reviews" className="rating rating--lg"><Star width={16} /> {p.rating} <small>· {p.reviews.toLocaleString('en-IN')} reviews</small></a>
            <div className="pdp-price">
              <strong>{formatINR(p.price)}</strong>
              {off > 0 && <><s>{formatINR(p.mrp)}</s><span className="tag tag--red">Save {formatINR(p.mrp - p.price)}</span></>}
            </div>
            <small className="muted">Inclusive of all taxes · {p.price >= FREE_SHIPPING_OVER ? 'Free shipping' : 'Free shipping over ₹5,000'}</small>

            <div className="size-head">
              <strong>Select size</strong>
              <div className="seg">
                {['UK', 'US', 'EU'].map((s) => <button key={s} className={system === s ? 'on' : ''} onClick={() => setSystem(s)}>{s}</button>)}
              </div>
              <button className="link-btn" onClick={() => setGuide(true)}><Ruler width={16} /> Size guide</button>
            </div>
            <motion.div className="size-grid" key={shake} animate={shake ? { x: [0, -10, 10, -6, 6, 0] } : {}} transition={{ duration: 0.4 }}>
              {SIZES.map((s) => {
                const out = p.soldOut.includes(s)
                return (
                  <motion.button key={s} whileTap={{ scale: 0.92 }} disabled={out} className={`size ${size === s ? 'size--on' : ''} ${out ? 'size--out' : ''}`} onClick={() => setSize(s)}>
                    {sizeIn(s, system, p.brand)}
                    {user.size === s && !out && <i className="size-dot" title="Your saved size" />}
                  </motion.button>
                )
              })}
            </motion.div>
            <AnimatePresence>
              {lowStock && <motion.p className="low-stock" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>Only 2 left in UK {size}. Grab it.</motion.p>}
            </AnimatePresence>

            <div className="buy-row">
              <QtyStepper value={qty} onChange={setQty} />
              <motion.button className={`btn btn--dark btn--grow ${added ? 'btn--done' : ''}`} whileTap={{ scale: 0.97 }} onClick={() => add(false)}>
                <AnimatePresence mode="wait">
                  <motion.span key={added ? 'a' : 'b'} initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -12, opacity: 0 }} className="btn-inner">
                    {added ? <><Check width={18} /> Added to bag</> : <><Bag width={18} /> Add to bag</>}
                  </motion.span>
                </AnimatePresence>
              </motion.button>
              <motion.button className={`icon-box ${wished ? 'wish--on' : ''}`} whileTap={{ scale: 0.85 }} onClick={() => toggleWish(p.id)} aria-label="Wishlist">
                <Heart filled={wished} />
              </motion.button>
            </div>
            <button className="btn btn--gold btn--block" onClick={() => add(true)}>Buy it now</button>

            <form className="pin-check" onSubmit={checkPin}>
              <Pin width={18} />
              <input value={pin} onChange={(e) => { setPin(e.target.value); setEta(null) }} placeholder="Enter pincode for delivery date" maxLength={6} />
              <button className="link-btn">Check</button>
            </form>
            {eta && <p className={eta === 'err' ? 'err-text' : 'ok-text'}>{eta === 'err' ? 'Enter a valid 6-digit pincode' : `Arrives between ${eta} · COD: 50% advance, rest on delivery`}</p>}

            <div className="pdp-perks">
              <span><Shield width={18} /> 9-step legit check</span>
              <span><Truck width={18} /> Delivery in {DELIVERY.label}</span>
              <span><Lock width={18} /> Secure payments</span>
              <span><Box width={18} /> Original box</span>
            </div>

            <div className="accordion">
              {[
                ['desc', 'Description', `The ${p.name} in ${p.colorway}. A ${p.category.toLowerCase()} staple that earns its place in any rotation, brand new and deadstock with the original box and accessories.`],
                ['details', 'Details', `Brand: ${p.brand} · Category: ${p.category} · Colourway: ${p.colorway} · Condition: Brand new, deadstock · Style: FD-${1000 + p.id}`],
                ['ship', 'Shipping', `Delivery timeline: ${DELIVERY.label} from order, tracked all the way. Free shipping over ₹5,000.`],
                ['auth', 'Authenticity', 'Every pair passes our 9-step legit check and ships with a tamper-proof FlipDrip tag. If it is not authentic, you get 2x your money back.'],
              ].map(([k, t, d]) => (
                <div key={k} className="acc-item">
                  <button onClick={() => setOpen(open === k ? '' : k)}>{t} {open === k ? <Minus width={16} /> : <Plus width={16} />}</button>
                  <AnimatePresence initial={false}>
                    {open === k && <motion.p initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}>{d}</motion.p>}
                  </AnimatePresence>
                  {k === 'desc' && (
                    <div className="delivery-line">
                      <Clock width={18} />
                      <span><small>Delivery timeline</small><strong>{DELIVERY.label}</strong></span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        <Reviews product={p} />
      </div>
      <ProductRail title="You may also like" products={related} />
      <AnimatePresence>{guide && <SizeGuide brand={p.brand} highlight={size} onClose={() => setGuide(false)} />}</AnimatePresence>
    </>
  )
}

function Reviews({ product: p }) {
  const [list, setList] = useState(REVIEWS)
  const [form, setForm] = useState({ name: '', text: '', stars: 5 })
  const [writing, setWriting] = useState(false)
  const bars = [72, 18, 6, 3, 1]
  const submit = (e) => {
    e.preventDefault()
    if (!form.name || !form.text) return
    setList([{ ...form, size: 'True to size' }, ...list])
    setForm({ name: '', text: '', stars: 5 })
    setWriting(false)
  }
  return (
    <section className="reviews" id="reviews">
      <div className="reviews-summary">
        <h2 className="display">Reviews</h2>
        <div className="big-rating">{p.rating}<small>/5</small></div>
        <div className="stars">{[1, 2, 3, 4, 5].map((s) => <Star key={s} width={18} className={s <= Math.round(p.rating) ? 'on' : ''} />)}</div>
        <small className="muted">{p.reviews.toLocaleString('en-IN')} verified reviews</small>
        <div className="bars">
          {bars.map((b, i) => (
            <div key={i} className="bar-row"><span>{5 - i}★</span><div className="progress"><motion.span initial={{ width: 0 }} whileInView={{ width: `${b}%` }} viewport={{ once: true }} transition={{ duration: 0.8, delay: i * 0.08 }} /></div><small>{b}%</small></div>
          ))}
        </div>
        <button className="btn btn--outline btn--block" onClick={() => setWriting(!writing)}>{writing ? 'Cancel' : 'Write a review'}</button>
      </div>
      <div className="reviews-list">
        <AnimatePresence>
          {writing && (
            <motion.form className="review-form" onSubmit={submit} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
              <div className="stars stars--pick">
                {[1, 2, 3, 4, 5].map((s) => <button type="button" key={s} onClick={() => setForm({ ...form, stars: s })}><Star width={22} className={s <= form.stars ? 'on' : ''} /></button>)}
              </div>
              <input placeholder="Your name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <textarea placeholder="How do they fit and feel?" rows={3} value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} />
              <button className="btn btn--dark">Post review</button>
            </motion.form>
          )}
        </AnimatePresence>
        {list.map((r, i) => (
          <motion.div key={r.name + i} className="review" initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
            <div className="row-between">
              <strong>{r.name} <span className="verified">✓ Verified buyer</span></strong>
              <span className="stars">{[1, 2, 3, 4, 5].map((s) => <Star key={s} width={14} className={s <= r.stars ? 'on' : ''} />)}</span>
            </div>
            <small className="muted">Fit: {r.size}</small>
            <p>{r.text}</p>
          </motion.div>
        ))}
      </div>
    </section>
  )
}
