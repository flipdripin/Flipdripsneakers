import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { findById, formatINR } from '../data/products'
import Img, { preload } from './Img'
import { Arrow, ArrowLeft } from './Icons'

const DURATION = 6000 // every slide gets exactly this long
const WIPE = 1.1 // seconds
const EASE = [0.76, 0, 0.24, 1]
const HERO_SIZES = '(max-width: 700px) 100vw, (max-width: 1400px) 92vw, 1300px'

// Each slide is an editorial photo that links to a collection of real pairs.
const SLIDES = [
  { img: '1552346154-21d32810aba3', to: '/shop?brand=Jordan', label: 'Jordan', bg: '#8a0d14', kicker: 'Air Jordan', title: ['Step into', 'greatness.'], copy: 'Jordan 1 Highs, Mids and Lows, plus 3s, 4s and 11s. Every pair verified by hand before it ships.', pos: '60% 50%' },
  { img: '1542291026-7eec264c27ff', to: '/shop?cat=Running', label: 'Run club', bg: '#163f73', kicker: 'Run club pick', title: ['Built', 'to move.'], copy: 'Runners from On, Nike, Hoka, ASICS, Saucony and more, for runs that turn into the rest of your day.', pos: '70% 50%' },
  { img: '1718220095476-7916e897fc55', to: '/shop?q=samba', label: 'Samba', bg: '#1f5040', kicker: 'Terrace classic', title: ['Samba', 'season.'], copy: 'The OG indoor trainer: soft leather, suede T-toe and the gum sole everyone is chasing.', pos: '50% 60%' },
  { img: '1559745206-ca4056293ddc', to: '/shop?brand=New%20Balance', label: 'New Balance', bg: '#46505c', kicker: 'Grey days', title: ['Made for', 'the city.'], copy: 'Retro runners from New Balance: 1906R, 2002R, 9060, 530 and more. Comfort that looks the part.', pos: '50% 70%' },
  { img: '1595950653106-6c9ebd614d3a', to: '/shop?tag=new', label: 'New drops', bg: '#5e4a82', kicker: 'Fresh in', title: ['New', 'drops.'], copy: 'Fresh pairs land in the vault every week. See what just arrived.', pos: '50% 50%' },
  { img: '1787461361732-b147a1a2d886', to: '/shop?tag=hype', label: 'Hype', bg: '#1c1c1c', kicker: 'Grails', title: ['Black. White.', 'Forever.'], copy: 'Collabs and grails: Travis Scott, Off-White, SB Dunks and more. Limited sizes in the vault.', pos: '50% 50%' },
]

export default function HeroSlider() {
  const [[i, dir], setState] = useState([0, 1])
  const [hovered, setHovered] = useState(false)
  const [hidden, setHidden] = useState(false) // tab in background or hero scrolled away
  const [ready, setReady] = useState(true) // waiting for the next photo to decode
  const section = useRef(null)
  const switching = useRef(0)
  const n = SLIDES.length
  const paused = hovered || hidden || !ready

  // Change slide only once the target photo is decoded (max 1.2s wait), so the
  // wipe never reveals an empty frame and every slide gets its full time.
  const show = useCallback((target, d) => {
    const token = ++switching.current
    setReady(false)
    Promise.race([preload(SLIDES[target].img, 1800, 1000, HERO_SIZES), new Promise((r) => setTimeout(r, 1200))]).then(() => {
      if (token !== switching.current) return
      setState([target, d])
      setReady(true)
    })
  }, [])
  const go = (k) => k !== i && show(k, k > i ? 1 : -1)
  const nextSlide = useCallback(() => show((i + 1) % n, 1), [i, n, show])
  const prevSlide = useCallback(() => show((i - 1 + n) % n, -1), [i, n, show])

  useEffect(() => {
    // Current and next first, then the rest.
    preload(SLIDES[0].img, 1800, 1000, HERO_SIZES).then(() => SLIDES.slice(1).forEach((sl) => preload(sl.img, 1800, 1000, HERO_SIZES)))
  }, [])

  useEffect(() => {
    const onVis = () => setHidden(document.hidden)
    document.addEventListener('visibilitychange', onVis)
    const io = new IntersectionObserver(([e]) => setHidden(!e.isIntersecting || document.hidden), { threshold: 0.25 })
    if (section.current) io.observe(section.current)
    return () => { document.removeEventListener('visibilitychange', onVis); io.disconnect() }
  }, [])

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest('input, textarea')) return
      if (e.key === 'ArrowRight') nextSlide()
      if (e.key === 'ArrowLeft') prevSlide()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [nextSlide, prevSlide])

  const s = SLIDES[i]
  const product = s.product ? findById(s.product) : null
  const to = product ? `/product/${product.slug}` : s.to

  return (
    <section
      ref={section}
      className="hero container"
      // Mouse only: on phones a tap would otherwise "hover" and stop autoplay for good.
      onPointerEnter={(e) => e.pointerType === 'mouse' && setHovered(true)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && setHovered(false)}
      aria-roledescription="carousel"
    >
      <div className="hero-stage">
        <AnimatePresence initial={false} custom={dir}>
          <motion.div
            key={i}
            className="hero-slide"
            style={{ '--bg': s.bg }}
            custom={dir}
            variants={{
              // New slide wipes in on top…
              enter: (d) => ({ clipPath: d > 0 ? 'inset(0% 0% 0% 100%)' : 'inset(0% 100% 0% 0%)', x: 0, zIndex: 2, filter: 'brightness(1)' }),
              center: { clipPath: 'inset(0% 0% 0% 0%)', x: 0, zIndex: 2, filter: 'brightness(1)', transition: { duration: WIPE, ease: EASE } },
              // …while the old one stays underneath, drifting away and dimming with the same timing.
              // (It must animate real values, or it is removed instantly and the stage shows through.)
              exit: (d) => ({ clipPath: 'inset(0% 0% 0% 0%)', x: d > 0 ? '-16%' : '16%', zIndex: 1, filter: 'brightness(0.5)', transition: { duration: WIPE, ease: EASE } }),
            }}
            initial="enter"
            animate="center"
            exit="exit"
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.12}
            onDragEnd={(_, info) => {
              if (info.offset.x < -80 || info.velocity.x < -500) nextSlide()
              else if (info.offset.x > 80 || info.velocity.x > 500) prevSlide()
            }}
          >
            <motion.span className="hero-ghost" initial={{ opacity: 0, x: dir > 0 ? 80 : -80 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 1.2, ease: EASE, delay: 0.2 }} aria-hidden>
              {product?.brand || s.label}
            </motion.span>
            <motion.div
              className="hero-photo"
              initial={{ scale: 1.16, x: dir > 0 ? '6%' : '-6%' }}
              animate={{ scale: 1.03, x: '0%' }}
              transition={{ scale: { duration: DURATION / 1000 + WIPE + 0.5, ease: 'linear' }, x: { duration: WIPE + 0.2, ease: EASE } }}
            >
              <Img id={s.img} w={1800} h={1000} sizes={HERO_SIZES} eager alt={product?.name || s.label} style={{ '--pos': s.pos }} />
            </motion.div>
            <div className="hero-shade" />
            <div className="hero-copy">
              <motion.span className="pill-outline" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.45 } }}>
                {s.kicker}
              </motion.span>
              <h1 className="display hero-title">
                {s.title.map((line, k) => (
                  <span key={k} className="line-mask">
                    <motion.span initial={{ y: '105%' }} animate={{ y: 0 }} transition={{ delay: 0.5 + k * 0.1, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}>
                      {line}
                    </motion.span>
                  </span>
                ))}
              </h1>
              <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.75 } }}>{s.copy}</motion.p>
              <motion.div className="hero-ctas" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.85 } }}>
                <Link to={to} className="btn btn--light">Shop now <Arrow width={16} height={16} /></Link>
                <Link to="/brands" className="btn btn--glass">Explore brands</Link>
              </motion.div>
            </div>
            {product && (
              <motion.div className="hero-tag" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0, transition: { delay: 0.9 } }}>
                <small>{product.brand}</small>
                <strong>{product.name}</strong>
                <span>{formatINR(product.price)}</span>
              </motion.div>
            )}
          </motion.div>
        </AnimatePresence>

        <div className="hero-controls">
          <span className="hero-count">
            <b>{String(i + 1).padStart(2, '0')}</b> / {String(n).padStart(2, '0')}
          </span>
          <button className="round-btn round-btn--light" onClick={prevSlide} aria-label="Previous slide"><ArrowLeft /></button>
          <button className="round-btn round-btn--light" onClick={nextSlide} aria-label="Next slide"><Arrow /></button>
        </div>
      </div>

      <div className="hero-tabs" role="tablist">
        {SLIDES.map((sl, k) => (
          <button key={k} role="tab" aria-selected={k === i} className={`hero-tab ${k === i ? 'on' : ''}`} onClick={() => go(k)}>
            <span className="hero-tab-thumb" style={{ '--bg': sl.bg }}><Img id={sl.img} w={160} h={110} alt="" /></span>
            <span className="hero-tab-text">
              <small>{String(k + 1).padStart(2, '0')}</small>
              {sl.kicker}
            </span>
            <span className="hero-tab-bar">
              {k === i && <span key={i} className="hero-tab-fill" onAnimationEnd={nextSlide} style={{ '--dur': `${DURATION}ms`, animationDuration: `${DURATION}ms`, animationPlayState: paused ? 'paused' : 'running' }} />}
              {k < i && <span className="hero-tab-fill hero-tab-fill--done" />}
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}
