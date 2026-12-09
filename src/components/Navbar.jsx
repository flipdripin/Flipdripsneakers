import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useStore } from '../context/StoreContext'
import { useScrollLock } from './SmoothScroll'
import { BRANDS, CATEGORIES, PRODUCTS, formatINR } from '../data/products'
import Img from './Img'
import { Bag, Close, Heart, Menu, Search, User, Chevron, Instagram } from './Icons'
import { CONTACT } from '../data/contact'

export function Logo({ light }) {
  return (
    <Link to="/" className="logo" aria-label="FlipDrip home">
      <img src={light ? '/flipdrip-logo-light.png' : '/flipdrip-logo.png'} alt="FlipDrip" />
    </Link>
  )
}

const LINKS = [
  { to: '/shop', label: 'Shop All' },
  { to: '/shop?tag=new', label: 'New Drops' },
  { to: '/brands', label: 'Brands', mega: true },
  { to: '/shop?cat=Running', label: 'Running' },
  { to: '/shop?tag=instant', label: 'Instant Ship' },
  { to: '/about', label: 'Legit Check' },
]

export default function Navbar() {
  const { count, wishlist, setCartOpen } = useStore()
  const [searchOpen, setSearchOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [mega, setMega] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const location = useLocation()

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10)
    window.addEventListener('scroll', onScroll)
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  useEffect(() => {
    setMenuOpen(false)
    setMega(false)
    setSearchOpen(false)
  }, [location.pathname, location.search])

  return (
    <header className={`nav ${scrolled ? 'nav--scrolled' : ''}`}>
      <div className="nav-inner container">
        <button className="icon-btn only-mobile" onClick={() => setMenuOpen(true)} aria-label="Open menu"><Menu /></button>
        <Logo />
        <nav className="nav-links">
          {LINKS.map((l) =>
            l.mega ? (
              <div key={l.label} className="nav-mega-wrap" onMouseEnter={() => setMega(true)} onMouseLeave={() => setMega(false)}>
                <Link to={l.to} className={`nav-link ${location.pathname === '/brands' ? 'active' : ''}`}>{l.label} <Chevron width={14} height={14} /></Link>
                <AnimatePresence>{mega && <MegaMenu />}</AnimatePresence>
              </div>
            ) : (
              <Link key={l.label} to={l.to} className={`nav-link ${location.pathname + location.search === l.to ? 'active' : ''}`}>{l.label}</Link>
            ),
          )}
          <Link to="/shop?sale=1" className="nav-pill">✦ Sale</Link>
        </nav>
        <div className="nav-icons">
          <button className="icon-btn" onClick={() => setSearchOpen(true)} aria-label="Search"><Search /></button>
          <a href={CONTACT.instagramHref} target="_blank" rel="noopener noreferrer" className="icon-btn icon-btn--ig hide-mobile" aria-label="FlipDrip on Instagram" title={CONTACT.instagramHandle}><Instagram /></a>
          <Link to="/wishlist" className="icon-btn hide-mobile" aria-label="Wishlist">
            <Heart />
            {wishlist.length > 0 && <span className="badge">{wishlist.length}</span>}
          </Link>
          <Link to="/profile" className="icon-btn hide-mobile" aria-label="Profile"><User /></Link>
          <button className="icon-btn" onClick={() => setCartOpen(true)} aria-label="Cart">
            <Bag />
            <AnimatePresence>
              {count > 0 && (
                <motion.span key={count} className="badge badge--gold" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}>
                  {count}
                </motion.span>
              )}
            </AnimatePresence>
          </button>
        </div>
      </div>
      <AnimatePresence>{searchOpen && <SearchOverlay onClose={() => setSearchOpen(false)} />}</AnimatePresence>
      <AnimatePresence>{menuOpen && <MobileMenu onClose={() => setMenuOpen(false)} />}</AnimatePresence>
    </header>
  )
}

const FEATURE = PRODUCTS.find((p) => p.id === 12)

function MegaMenu() {
  return (
    <motion.div className="mega" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }} transition={{ duration: 0.2 }}>
      <div>
        <p className="eyebrow">Brands</p>
        {BRANDS.map((b) => (
          <Link key={b.name} to={`/shop?brand=${encodeURIComponent(b.name)}`} className="mega-link">
            {b.name} <small>{b.count}</small>
          </Link>
        ))}
      </div>
      <div>
        <p className="eyebrow">Categories</p>
        {CATEGORIES.map((c) => (
          <Link key={c.name} to={`/shop?cat=${encodeURIComponent(c.name)}`} className="mega-link">{c.name}</Link>
        ))}
      </div>
      <Link to={`/product/${FEATURE.slug}`} className="mega-feature">
        <span className="mega-photo"><Img id={FEATURE.image} w={500} h={340} alt={FEATURE.name} /></span>
        <span className="eyebrow">Drop of the week</span>
        <strong>{FEATURE.name}</strong>
        <span className="price">{formatINR(FEATURE.price)}</span>
      </Link>
    </motion.div>
  )
}

function SearchOverlay({ onClose }) {
  useScrollLock(true)
  const [q, setQ] = useState('')
  const navigate = useNavigate()
  const input = useRef(null)
  useEffect(() => {
    input.current?.focus()
    const esc = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onClose])
  const results = useMemo(() => {
    const s = q.trim().toLowerCase()
    if (!s) return []
    return PRODUCTS.filter((p) => `${p.name} ${p.brand} ${p.category} ${p.colorway}`.toLowerCase().includes(s)).slice(0, 6)
  }, [q])
  const submit = (e) => {
    e.preventDefault()
    navigate(`/shop?q=${encodeURIComponent(q)}`)
    onClose()
  }
  return (
    <motion.div className="search-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div className="search-panel" initial={{ y: -40 }} animate={{ y: 0 }} exit={{ y: -40 }} onClick={(e) => e.stopPropagation()}>
        <form onSubmit={submit} className="search-form container">
          <Search />
          <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search Jordan 1, Samba, 1906L…" />
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close search"><Close /></button>
        </form>
        <div className="container search-results" data-lenis-prevent>
          {!q && (
            <div className="search-trending">
              <span className="eyebrow">Trending</span>
              {['Jordan', 'Samba', 'New Balance', 'Slides', 'On'].map((t) => (
                <button key={t} className="chip" onClick={() => setQ(t)}>{t}</button>
              ))}
            </div>
          )}
          {q && results.length === 0 && <p className="muted">No kicks match “{q}”. Try a brand name.</p>}
          {results.map((p, i) => (
            <motion.div key={p.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }}>
              <Link to={`/product/${p.slug}`} className="search-hit" onClick={onClose}>
                <div className="search-thumb"><Img id={p.image} w={220} h={220} alt={p.name} /></div>
                <div><strong>{p.name}</strong><small>{p.brand} · {p.colorway}</small></div>
                <span>{formatINR(p.price)}</span>
              </Link>
            </motion.div>
          ))}
        </div>
      </motion.div>
    </motion.div>
  )
}

function MobileMenu({ onClose }) {
  useScrollLock(true)
  return (
    <motion.div className="drawer-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.aside data-lenis-prevent className="mobile-menu" initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }} transition={{ type: 'tween', duration: 0.3 }} onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head"><Logo /><button className="icon-btn" onClick={onClose}><Close /></button></div>
        {[...LINKS, { to: '/shop?sale=1', label: 'Sale' }, { to: '/wishlist', label: 'Wishlist' }, { to: '/profile', label: 'My Profile' }, { to: '/help', label: 'Help & FAQ' }].map((l) => (
          <Link key={l.label} to={l.to} className="mobile-link">{l.label}</Link>
        ))}
        <a href={CONTACT.instagramHref} target="_blank" rel="noopener noreferrer" className="mobile-ig"><Instagram /> {CONTACT.instagramHandle}</a>
      </motion.aside>
    </motion.div>
  )
}
