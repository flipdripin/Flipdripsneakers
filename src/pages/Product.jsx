import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useStore } from '../context/StoreContext'
import { PRODUCTS, DELIVERY, discount, findBySlug, formatINR, hasChart, mrpFor, priceFor, sizeIn, sizeOf, FREE_SHIPPING_OVER } from '../data/products'
import { supabase } from '../lib/supabase'
import Img from '../components/Img'
import SizeGuide from '../components/SizeGuide'
import ProductRail from '../components/ProductRail'
import QtyStepper from '../components/QtyStepper'
import { Arrow, Bag, Box, Clock, Heart, Lock, Pin, Ruler, Shield, Truck, Plus, Minus, Check } from '../components/Icons'
import NotFound from './NotFound'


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
  const [desc, setDesc] = useState(null)

  useEffect(() => {
    if (!p) return
    viewed(p.id)
    setSize(p.single ? p.sizes[0].label : null); setView(0); setQty(1); setAdded(false); setDesc(null)
    if (!hasChart(p.brand)) setSystem('UK')
    // The long description lives in the database, not in the catalogue file.
    let live = true
    supabase?.from('products').select('description').eq('id', p.id).maybeSingle()
      .then(({ data }) => { if (live && data?.description) setDesc(data.description) })
    return () => { live = false }
  }, [p?.id])

  const related = useMemo(() => {
    if (!p) return []
    const same = (x) => x.id !== p.id && x.inStock
    return [...PRODUCTS.filter((x) => same(x) && x.brand === p.brand && x.category === p.category), ...PRODUCTS.filter((x) => same(x) && x.brand === p.brand && x.category !== p.category)].slice(0, 12)
  }, [p])
  if (!p) return <NotFound />

  const picked = sizeOf(p, size)
  const price = picked ? picked.price : p.price
  const mrp = picked ? mrpFor(p, size) : p.mrp
  const off = discount({ price, mrp })
  const wished = wishlist.includes(p.id)
  const systems = hasChart(p.brand) && p.sizes.some((s) => s.uk != null) ? ['UK', 'US', 'EU'] : null

  const add = (buyNow) => {
    if (!size) {
      setShake((s) => s + 1)
      toast(p.sized ? 'Pick a size first' : 'Pick an option first', 'err')
      return
    }
    addToCart(p, size, qty, { open: !buyNow })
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
              {p.gallery.length > 1 && <div className="gallery-nav">
                <button className="round-btn round-btn--light" onClick={() => setView((view - 1 + p.gallery.length) % p.gallery.length)} aria-label="Previous photo"><Arrow style={{ transform: 'rotate(180deg)' }} /></button>
                <button className="round-btn round-btn--light" onClick={() => setView((view + 1) % p.gallery.length)} aria-label="Next photo"><Arrow /></button>
              </div>}
            </div>
            {p.gallery.length > 1 && <div className="thumbs">
              {p.gallery.map((g, k) => (
                <button key={g + k} className={`thumb ${view === k ? 'thumb--on' : ''}`} onClick={() => setView(k)}>
                  <Img id={g} w={220} h={200} alt="" />
                </button>
              ))}
            </div>}
          </div>

          <div className="pdp-info">
            <span className="card-brand">{p.brand} · {p.category}</span>
            <h1 className="pdp-title">{p.name}</h1>
            {p.colorway && <p className="muted">{p.colorway}</p>}
            <div className="pdp-price">
              <strong>{!picked && p.priceVaries && <small>From </small>}{formatINR(price)}</strong>
              {off > 0 && <><s>{formatINR(mrp)}</s><span className="tag tag--red">Save {formatINR(mrp - price)}</span></>}
            </div>
            <small className="muted">Inclusive of all taxes · {price >= FREE_SHIPPING_OVER ? 'Free shipping' : `Free shipping over ${formatINR(FREE_SHIPPING_OVER)}`}{p.priceVaries && !picked ? ` · Price depends on ${p.sized ? 'size' : 'option'}` : ''}</small>
            {!p.inStock && <p className="err-text">{p.sized ? 'Sold out in every size right now.' : 'Sold out right now.'}</p>}

            {!p.single && <>
            <div className="size-head">
              <strong>{p.sized ? 'Select size' : 'Choose option'}</strong>
              {systems && (
                <div className="seg">
                  {systems.map((s) => <button key={s} className={system === s ? 'on' : ''} onClick={() => setSystem(s)}>{s}</button>)}
                </div>
              )}
              {systems && <button className="link-btn" onClick={() => setGuide(true)}><Ruler width={16} /> Size guide</button>}
            </div>
            <motion.div className={`size-grid ${p.sized ? '' : 'size-grid--options'}`} key={shake} animate={shake ? { x: [0, -10, 10, -6, 6, 0] } : {}} transition={{ duration: 0.4 }}>
              {p.sizes.map((s) => (
                <motion.button key={s.label} whileTap={{ scale: 0.92 }} disabled={!s.ok} title={s.label} className={`size ${size === s.label ? 'size--on' : ''} ${!s.ok ? 'size--out' : ''}`} onClick={() => setSize(s.label)}>
                  {sizeIn(s, system, p.brand)}
                  {p.priceVaries && s.ok && <small className="size-price">{formatINR(s.price)}</small>}
                  {user.size === s.uk && s.ok && <i className="size-dot" title="Your saved size" />}
                </motion.button>
              ))}
            </motion.div>
            {picked && p.sized && <p className="muted">Selected: {picked.label}</p>}
            </>}

            <div className="buy-row">
              <QtyStepper value={qty} onChange={setQty} />
              <motion.button className={`btn btn--dark btn--grow ${added ? 'btn--done' : ''}`} whileTap={{ scale: 0.97 }} disabled={!p.inStock} onClick={() => add(false)}>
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
            <button className="btn btn--gold btn--block" disabled={!p.inStock} onClick={() => add(true)}>Buy it now</button>

            <form className="pin-check" onSubmit={checkPin}>
              <Pin width={18} />
              <input value={pin} onChange={(e) => { setPin(e.target.value); setEta(null) }} placeholder="Enter pincode for delivery date" maxLength={6} />
              <button className="link-btn">Check</button>
            </form>
            {eta && <p className={eta === 'err' ? 'err-text' : 'ok-text'}>{eta === 'err' ? 'Enter a valid 6-digit pincode' : `Arrives between ${eta} · COD: 50% advance, rest on delivery`}</p>}

            <div className="pdp-perks">
              <span><Shield width={18} /> {p.sized ? '9-step legit check' : `Genuine ${p.brand}`}</span>
              <span><Truck width={18} /> Delivery in {DELIVERY.label}</span>
              <span><Lock width={18} /> Secure payments</span>
              <span><Box width={18} /> Original box</span>
            </div>

            <div className="accordion">
              {[
                ['desc', 'Description', desc || `The ${p.name}${p.colorway ? ` in ${p.colorway}` : ''}. Brand new${p.sized ? ' and deadstock' : ''}, with the original box and accessories.`],
                ['details', 'Details', [`Brand: ${p.brand}`, p.line && `Line: ${p.line}`, `Category: ${p.category}`, p.colorway && `Colour: ${p.colorway}`, !p.single && `${p.sized ? 'Sizes' : 'Options'} in stock: ${p.sizes.filter((s) => s.ok).map((s) => s.label).join(', ') || 'none'}`, p.sized ? 'Condition: Brand new, deadstock' : 'Condition: Brand new, sealed'].filter(Boolean).join(' · ')],
                ['ship', 'Shipping', `Delivery timeline: ${DELIVERY.label} from order, tracked all the way. Free shipping over ${formatINR(FREE_SHIPPING_OVER)}.`],
                ['auth', 'Authenticity', p.sized ? 'Every pair passes our 9-step legit check and ships with a tamper-proof FlipDrip tag. If it is not authentic, you get 2x your money back.' : `A genuine ${p.brand} product, brand new and sealed in its original box. If it is not genuine, you get 2x your money back.`],
              ].map(([k, t, d]) => (
                <div key={k} className="acc-item">
                  <button onClick={() => setOpen(open === k ? '' : k)}>{t} {open === k ? <Minus width={16} /> : <Plus width={16} />}</button>
                  <AnimatePresence initial={false}>
                    {open === k && <motion.p className={k === 'desc' ? 'pdp-desc' : undefined} initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}>{d}</motion.p>}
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

        <Reviews />
      </div>
      <ProductRail title="You may also like" products={related} />
      <AnimatePresence>{guide && <SizeGuide brand={p.brand} highlight={picked?.uk} onClose={() => setGuide(false)} />}</AnimatePresence>
    </>
  )
}

// No reviews are collected yet, so none are shown (and no made-up ratings).
function Reviews() {
  return (
    <section className="reviews" id="reviews">
      <div className="reviews-summary">
        <h2 className="display">Reviews</h2>
      </div>
      <div className="reviews-list">
        <p className="reviews-empty">No reviews yet. Bought this pair from FlipDrip? Tell us how it fits on WhatsApp or email and we'll add your review here.</p>
      </div>
    </section>
  )
}
