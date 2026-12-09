import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { findById, formatINR } from '../data/products'
import Img, { preload } from './Img'
import { Arrow, ArrowLeft } from './Icons'

const DURATION = 6500

const SLIDES = [
  { img: '1552346154-21d32810aba3', product: 14, kicker: 'Drop of the week', title: ['Step into', 'greatness.'], copy: 'Bred toe, buttery leather and a low-cut silhouette that goes with everything. Verified by hand, shipped in a day.', pos: '60% 50%' },
  { img: '1542291026-7eec264c27ff', product: 8, kicker: 'Run club pick', title: ['Built', 'to move.'], copy: 'A sock-like knit upper and a flexible sole for runs that turn into the rest of your day.', pos: '70% 50%' },
  { img: '1718220095476-7916e897fc55', product: 16, kicker: 'Terrace classic', title: ['Samba', 'season.'], copy: 'The OG indoor trainer: soft leather, suede T-toe and the gum sole everyone is chasing.', pos: '50% 60%' },
  { img: '1559745206-ca4056293ddc', to: '/shop?brand=New%20Balance', label: 'New Balance', kicker: 'Grey days', title: ['Made for', 'the city.'], copy: 'Retro runners from New Balance: 574, 2002R, 9060 and more. Comfort that looks the part.', pos: '50% 70%' },
  { img: '1595950653106-6c9ebd614d3a', product: 4, kicker: 'Fresh colourway', title: ['Soft', 'power.'], copy: 'Stacked midsole, doubled-up details and a pastel palette made for summer fits.', pos: '50% 50%' },
  { img: '1787461361732-b147a1a2d886', product: 12, kicker: 'Hype restock', title: ['Black. White.', 'Forever.'], copy: 'The high-top that started it all, in the colourway that never misses. Limited sizes in the vault.', pos: '50% 50%' },
]

export default function HeroSlider() {
  const [[i, dir], setState] = useState([0, 1])
  const [paused, setPaused] = useState(false)
  const timer = useRef(null)
  const n = SLIDES.length

  const go = useCallback((next, d) => setState(([cur]) => [((next % n) + n) % n, d ?? (next > cur ? 1 : -1)]), [n])
  const nextSlide = useCallback(() => setState(([cur]) => [(cur + 1) % n, 1]), [n])
  const prevSlide = useCallback(() => setState(([cur]) => [(cur - 1 + n) % n, -1]), [n])

  useEffect(() => {
    SLIDES.forEach((sl) => preload(sl.img, 1800, 1000))
  }, [])

  useEffect(() => {
    if (paused) return
    timer.current = setTimeout(nextSlide, DURATION)
    return () => clearTimeout(timer.current)
  }, [i, paused, nextSlide])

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
    <section className="hero container" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} aria-roledescription="carousel">
      <div className="hero-stage">
        <AnimatePresence initial={false} custom={dir}>
          <motion.div
            key={i}
            className="hero-slide"
            custom={dir}
            variants={{
              enter: (d) => ({ clipPath: d > 0 ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)' }),
              center: { clipPath: 'inset(0 0% 0 0%)', transition: { duration: 0.9, ease: [0.77, 0, 0.18, 1] } },
              exit: { opacity: 1, transition: { duration: 0.9 } },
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
            <motion.div className="hero-photo" initial={{ scale: 1.18 }} animate={{ scale: 1.02 }} transition={{ duration: DURATION / 1000 + 1.5, ease: 'linear' }}>
              <Img id={s.img} w={1800} h={1000} eager alt={product?.name || s.label} style={{ '--pos': s.pos }} />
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
            <span className="hero-tab-thumb"><Img id={sl.img} w={160} h={110} alt="" /></span>
            <span className="hero-tab-text">
              <small>{String(k + 1).padStart(2, '0')}</small>
              {sl.kicker}
            </span>
            <span className="hero-tab-bar">
              {k === i && <span key={`${i}-${paused}`} className="hero-tab-fill" style={{ animationDuration: `${DURATION}ms`, animationPlayState: paused ? 'paused' : 'running' }} />}
              {k < i && <span className="hero-tab-fill hero-tab-fill--done" />}
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}
