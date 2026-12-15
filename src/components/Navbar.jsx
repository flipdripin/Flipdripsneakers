import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useStore } from '../context/StoreContext'
import { useScrollLock } from './SmoothScroll'
import { BRANDS, PRODUCTS, formatINR, matches } from '../data/products'
import Img, { preload } from './Img'
import { Arrow, Bag, Close, Heart, Menu, Search, User, Chevron, Instagram } from './Icons'
import { CONTACT } from '../data/contact'
import { track } from '../lib/track'

// True when whatever is painted behind `ref` is dark. The store is light, but some phone
// browsers and dark-mode extensions repaint it dark: then the black logo would vanish.
function useDarkBackdrop(ref, enabled) {
  const [dark, setDark] = useState(false)
  useEffect(() => {
    if (!enabled) return
    const check = () => {
      for (let n = ref.current; n; n = n.parentElement) {
        const m = getComputedStyle(n).backgroundColor.match(/[\d.]+/g)
        if (!m) continue
        const [r, g, b, a = 1] = m.map(Number)
        if (a < 0.5) continue
        return setDark(0.2126 * r + 0.7152 * g + 0.0722 * b < 110)
      }
      setDark(false)
    }
    check()
    // Dark-mode extensions inject their styles after load.
    const mo = new MutationObserver(check)
    mo.observe(document.head, { childList: true })
    mo.observe(document.documentElement, { attributes: true })
    const timers = [300, 1200, 3000].map((t) => setTimeout(check, t))
    return () => { mo.disconnect(); timers.forEach(clearTimeout) }
  }, [ref, enabled])
  return dark
}

export function Logo({ light }) {
  const ref = useRef(null)
  const onDark = useDarkBackdrop(ref, !light)
  return (
    // A plain link on purpose: clicking the logo always reloads the site fresh from the home page.
    <a href="/" className="logo" aria-label="FlipDrip home" ref={ref}>
      <img src={light || onDark ? '/flipdrip-logo-light.png' : '/flipdrip-logo.png'} alt="FlipDrip" />
    </a>
  )
}

const LINKS = [
  { to: '/shop', label: 'Shop All' },
  { to: '/shop?tag=new', label: 'New Drops' },
  { to: '/brands', label: 'Brands', mega: true },
  { to: '/shop?cat=Running', label: 'Running' },
  { to: '/shop?tag=bestseller', label: 'Best Sellers' },
  { to: '/about', label: 'Legit Check' },
]

export default function Navbar() {
  const { count, wishlist, setCartOpen } = useStore()
  const [searchOpen, setSearchOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [mega, setMega] = useState(false)
  // Hover intent: small delay to open, longer grace period to close, so the menu
  // doesn't flicker when the pointer crosses the gap or skims past.
  const megaTimer = useRef(null)
  const openMega = (open, delay = open ? 90 : 200) => {
    clearTimeout(megaTimer.current)
    if (open) preloadMega()
    megaTimer.current = setTimeout(() => {
      setMega(open)
      if (open) track('mega_menu_open')
    }, delay)
  }
  useEffect(() => () => clearTimeout(megaTimer.current), [])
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
        <div className="nav-side">
          <button className="icon-btn only-mobile" onClick={() => setMenuOpen(true)} aria-label="Open menu"><Menu /></button>
          <button className="icon-btn" onClick={() => setSearchOpen(true)} aria-label="Search"><Search /></button>
          <a href={CONTACT.instagramHref} target="_blank" rel="noopener noreferrer" className="icon-btn icon-btn--ig hide-mobile" onClick={() => track('contact_click', { channel: 'ig', where: 'navbar' })} aria-label="FlipDrip on Instagram" title={CONTACT.instagramHandle}><Instagram /></a>
        </div>
        <Logo />
        <div className="nav-side nav-side--end">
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
      <div className="nav-row container">
        <nav className="nav-links">
          {LINKS.map((l) =>
            l.mega ? (
              <div
                key={l.label}
                className="nav-mega-wrap"
                onMouseEnter={() => openMega(true)}
                onMouseLeave={() => openMega(false)}
                onFocus={() => openMega(true, 0)}
                onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && openMega(false, 0)}
                onKeyDown={(e) => e.key === 'Escape' && openMega(false, 0)}
              >
                <Link to={l.to} className={`nav-link ${location.pathname === '/brands' || mega ? 'active' : ''}`} aria-expanded={mega} aria-haspopup="menu">
                  {l.label}
                  <motion.span className="nav-chev" animate={{ rotate: mega ? 180 : 0 }} transition={{ type: 'spring', stiffness: 400, damping: 25 }}><Chevron width={14} height={14} /></motion.span>
                </Link>
                <AnimatePresence>{mega && <MegaMenu onClose={() => openMega(false, 0)} />}</AnimatePresence>
              </div>
            ) : (
              <Link key={l.label} to={l.to} className={`nav-link ${location.pathname + location.search === l.to ? 'active' : ''}`}>{l.label}</Link>
            ),
          )}
          <Link to="/shop?sale=1" className="nav-pill">✦ Sale</Link>
        </nav>
      </div>
      {/* Portalled to <body>: the header's backdrop blur would otherwise trap these
          full-screen layers inside the header's box. */}
      {createPortal(
        <>
          <AnimatePresence>{searchOpen && <SearchOverlay onClose={() => setSearchOpen(false)} />}</AnimatePresence>
          <AnimatePresence>{menuOpen && <MobileMenu onClose={() => setMenuOpen(false)} />}</AnimatePresence>
        </>,
        document.body,
      )}
    </header>
  )
}

// The catalogue is already ordered (in stock, best sellers, newest), so the first matches are the top picks.
const LIVE = PRODUCTS.filter((p) => p.inStock)
const FEATURE = LIVE.find((p) => p.tags.includes('bestseller') && p.tags.includes('hype')) || LIVE[0] || PRODUCTS[0]

// ── Mega menu: Brands · Shop by · Air Jordans · On Running ──
const shopUrl = (params) => `/shop?${new URLSearchParams(params)}`
const brandItem = (name, label = name) => ({ name: label, to: shopUrl({ brand: name }), match: (p) => p.brand === name, brand: name })
const searchItem = (name, q, brand) => ({ name, to: shopUrl(brand ? { brand, q } : { q }), match: (p) => (!brand || p.brand === brand) && matches(p, q) })
const MEGA = [
  {
    title: 'Brands', wide: true,
    items: ['Adidas', 'Anta', 'ASICS', 'Brooks', 'Chloé', 'Coach', 'Dior', 'Hermès', 'Hoka', 'Jordan', 'Li-Ning', 'Loro Piana', 'Louis Vuitton', 'New Balance', 'Nike', 'On', 'Onitsuka Tiger', 'Puma', 'Salomon', 'UGG', 'Vans', 'Yeezy'].map((b) => brandItem(b)),
    more: { name: 'All brands', to: '/brands' },
  },
  {
    title: 'Shop by', wide: true,
    items: [
      { name: 'All products', to: '/shop', match: () => true },
      { name: "What's new", to: shopUrl({ tag: 'new' }), match: (p) => p.tags.includes('new') },
      { name: 'Best sellers', to: shopUrl({ tag: 'bestseller' }), match: (p) => p.tags.includes('bestseller') },
      { name: 'Under 10K', to: shopUrl({ price: 0 }), match: (p) => p.price < 10000 },
      searchItem('Air Force 1', 'air force 1'),
      searchItem('Adizero', 'adizero'),
      searchItem('Ballet', 'ballet'),
      { name: 'Basketball', to: shopUrl({ cat: 'Basketball' }), match: (p) => p.category === 'Basketball' },
      searchItem('Boots', 'boot'),
      searchItem('Dunk', 'dunk'),
      { name: 'Grails', to: shopUrl({ tag: 'hype' }), match: (p) => p.tags.includes('hype') },
      searchItem('Kids', 'kids'),
      searchItem('Mexico 66', 'mexico 66'),
      searchItem('New Balance 9060', '9060', 'New Balance'),
      searchItem('Nike Mind', 'mind', 'Nike'),
      { name: 'Running', to: shopUrl({ cat: 'Running' }), match: (p) => p.category === 'Running' },
      searchItem('Samba', 'samba'),
      { name: 'Slides', to: shopUrl({ cat: 'Slides' }), match: (p) => p.category === 'Slides' },
      searchItem('Spezial', 'spezial'),
      searchItem('Yeezy 350', '350', 'Yeezy'),
    ],
  },
  {
    title: 'Air Jordans',
    items: [brandItem('Jordan', 'All Air Jordans'), searchItem('Jordan 1 Low', '1 low', 'Jordan'), searchItem('Jordan 1 Mid', '1 mid', 'Jordan'), searchItem('Jordan 1 High', '1 high', 'Jordan'), searchItem('Air Jordan 4', 'jordan 4', 'Jordan')],
  },
  {
    title: 'On Running',
    items: [brandItem('On', 'All On Running'), ...[['Cloud 5', 'cloud 5'], ['Cloud 6', 'cloud 6'], ['Cloudmonster', 'cloudmonster'], ['Cloudtilt', 'cloudtilt'], ['Cloudsurfer', 'cloudsurfer'], ['Loewe x On', 'loewe'], ['Roger', 'roger']].map(([n, q]) => searchItem(n, q, 'On'))],
  },
]

// What the right-hand panel shows for each hovered link (key = "column:name").
const PREVIEWS = {}
for (const col of MEGA) {
  col.items = col.items.filter((it) => {
    const all = PRODUCTS.filter(it.match)
    const live = all.filter((p) => p.inStock)
    if (!all.length) return false
    const brand = it.brand && BRANDS.find((b) => b.name === it.brand)
    it.key = `${col.title}:${it.name}`
    it.count = all.length
    PREVIEWS[it.key] = {
      kicker: brand ? brand.tagline : col.title, title: it.name, to: it.to, count: all.length,
      image: brand?.image || (live[0] || all[0]).image, picks: live.slice(0, 3), from: Math.min(...(live.length ? live : all).map((p) => p.price)),
    }
    return true
  })
}

let preloaded = false
const preloadMega = () => {
  if (preloaded) return
  preloaded = true
  Object.values(PREVIEWS).forEach((p) => preload(p.image, 500, 340))
}

const listV = { show: { transition: { staggerChildren: 0.035, delayChildren: 0.06 } } }
const itemV = { hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 380, damping: 30 } } }

function MegaMenu({ onClose }) {
  const [active, setActive] = useState(null)
  // The menu is wider than the nav item it hangs from: centre it on the page instead.
  const box = useRef(null)
  useLayoutEffect(() => {
    const el = box.current
    if (!el?.parentElement) return
    const place = () => { el.style.left = `${window.innerWidth / 2 - el.parentElement.getBoundingClientRect().left}px` }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [])
  const preview = active ? PREVIEWS[active] : null
  const column = ({ title, items, wide, more }) => (
    <motion.div key={title} variants={listV} initial="hidden" animate="show" className={`mega-col ${wide ? 'mega-col--wide' : ''}`}>
      <motion.p variants={itemV} className="eyebrow">{title}</motion.p>
      <div className="mega-list">
      {items.map(({ name, count, to, key }) => {
        return (
          <motion.div key={name} variants={itemV}>
            <Link to={to} className={`mega-link ${active === key ? 'mega-link--on' : ''}`} onMouseEnter={() => setActive(key)} onFocus={() => setActive(key)} onClick={onClose}>
              {active === key && <motion.span layoutId="mega-pill" className="mega-pill" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
              <span className="mega-link-label">{name}</span>
              <small>{count}</small>
              <Arrow width={14} height={14} className="mega-arrow" />
            </Link>
          </motion.div>
        )
      })}
      </div>
      {more && <Link to={more.to} className="mega-more" onClick={onClose}>{more.name} <Arrow width={13} height={13} /></Link>}
    </motion.div>
  )
  return (
    <motion.div
      ref={box}
      className="mega"
      role="menu"
      initial={{ opacity: 0, y: -10, scale: 0.97, clipPath: 'inset(0% 0% 100% 0% round 18px)' }}
      animate={{ opacity: 1, y: 0, scale: 1, clipPath: 'inset(0% 0% 0% 0% round 18px)' }}
      exit={{ opacity: 0, y: -6, scale: 0.98, clipPath: 'inset(0% 0% 70% 0% round 18px)', transition: { duration: 0.18, ease: [0.4, 0, 1, 1] } }}
      transition={{ type: 'spring', stiffness: 340, damping: 32, mass: 0.8 }}
      onMouseLeave={() => setActive(null)}
    >
      {MEGA.map(column)}
      <div className="mega-stage">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={active || 'feature'}
            className="mega-feature"
            initial={{ opacity: 0, y: 14, filter: 'blur(6px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -10, filter: 'blur(6px)' }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            {preview ? (
              <Link to={preview.to} onClick={onClose} className="mega-feature-link">
                <span className="mega-photo">
                  <motion.span className="mega-photo-inner" initial={{ scale: 1.15 }} animate={{ scale: 1 }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}>
                    <Img id={preview.image} w={500} h={340} alt={preview.title} />
                  </motion.span>
                  <span className="mega-count">{preview.count} styles</span>
                </span>
                <span className="eyebrow">{preview.kicker}</span>
                <strong className="mega-title">Shop {preview.title} <Arrow width={16} height={16} /></strong>
                <span className="muted">From {formatINR(preview.from)}</span>
                <span className="mega-picks">
                  {preview.picks.map((p, i) => (
                    <motion.span key={p.id} className="mega-pick" title={p.name} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.08 + i * 0.05, type: 'spring', stiffness: 400, damping: 26 }}>
                      <Img id={p.image} w={120} h={120} alt={p.name} />
                    </motion.span>
                  ))}
                </span>
              </Link>
            ) : (
              <Link to={`/product/${FEATURE.slug}`} onClick={onClose} className="mega-feature-link">
                <span className="mega-photo">
                  <span className="mega-photo-inner"><Img id={FEATURE.image} w={500} h={340} alt={FEATURE.name} /></span>
                  <span className="mega-count mega-count--hot">🔥 Hot</span>
                </span>
                <span className="eyebrow">Drop of the week</span>
                <strong className="mega-title">{FEATURE.name}</strong>
                <span className="price">{formatINR(FEATURE.price)}</span>
                <span className="muted mega-hint">Hover a brand or category to preview it</span>
              </Link>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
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
    return PRODUCTS.filter((p) => matches(p, s)).sort((a, b) => b.inStock - a.inStock).slice(0, 6)
  }, [q])
  const submit = (e) => {
    e.preventDefault()
    track('search', { q })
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
                <div><strong>{p.name}</strong><small>{[p.brand, p.colorway].filter(Boolean).join(' · ')}</small></div>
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
  const location = useLocation()
  const { user, wishlist } = useStore()
  const links = [...LINKS, { to: '/shop?sale=1', label: 'Sale', hot: true }, { to: '/help', label: 'Help & FAQ' }]
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <motion.div className="drawer-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { delay: 0.1 } }} onClick={onClose}>
      <motion.aside
        data-lenis-prevent
        className="mobile-menu"
        role="dialog"
        aria-label="Menu"
        initial={{ x: '-100%' }}
        animate={{ x: 0 }}
        exit={{ x: '-100%', transition: { duration: 0.25, ease: [0.4, 0, 1, 1] } }}
        transition={{ type: 'spring', stiffness: 320, damping: 34 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="drawer-head"><Logo /><button className="icon-btn" onClick={onClose} aria-label="Close menu"><Close /></button></div>
        <motion.nav className="mobile-links" initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.04, delayChildren: 0.12 } } }}>
          {links.map((l) => {
            const on = location.pathname + location.search === l.to || (l.to === '/brands' && location.pathname === '/brands')
            return (
              <motion.div key={l.label} variants={{ hidden: { opacity: 0, x: -24 }, show: { opacity: 1, x: 0, transition: { type: 'spring', stiffness: 380, damping: 30 } } }}>
                <Link to={l.to} className={`mobile-link ${on ? 'mobile-link--on' : ''} ${l.hot ? 'mobile-link--hot' : ''}`}>
                  {l.label} <Arrow width={18} height={18} />
                </Link>
              </motion.div>
            )
          })}
        </motion.nav>
        <motion.div className="mobile-quick" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.4 } }}>
          <Link to="/profile"><User width={20} /> <span>{user.loggedIn ? user.name.split(' ')[0] : 'Sign in'}</span></Link>
          <Link to="/wishlist"><Heart width={20} /> <span>Wishlist{wishlist.length ? ` (${wishlist.length})` : ''}</span></Link>
          <a href={CONTACT.instagramHref} target="_blank" rel="noopener noreferrer" onClick={() => track('contact_click', { channel: 'ig', where: 'mobile_menu' })}><Instagram width={20} /> <span>{CONTACT.instagramHandle}</span></a>
        </motion.div>
      </motion.aside>
    </motion.div>
  )
}
