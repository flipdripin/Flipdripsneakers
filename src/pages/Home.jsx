import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useStore } from '../context/StoreContext'
import { BRAND_LOGOS } from '../data/brandLogos'
import { CATEGORIES, PRODUCTS, TOP_BRANDS, discount, findById, matches } from '../data/products'
import HeroSlider from '../components/HeroSlider'
import ProductRail from '../components/ProductRail'
import Spotlight from '../components/Spotlight'
import Img from '../components/Img'
import Countdown from '../components/Countdown'
import CountUp from '../components/CountUp'
import LegitChecks from '../components/LegitChecks'
import Perks from '../components/Perks'
import Reveal from '../components/Reveal'
import { Arrow } from '../components/Icons'

// Rails show in-stock pairs only (the catalogue is already ordered: best sellers, then newest).
const LIVE = PRODUCTS.filter((p) => p.inStock)
// At most two pairs of the same model per rail (e.g. two NB 530s), so rails show variety.
const by = (f, n = 16) => {
  const out = [], seen = new Map()
  for (const p of LIVE) {
    if (!f(p)) continue
    const model = p.name.toLowerCase().split(' ').slice(0, 3).join(' ')
    if ((seen.get(model) || 0) >= 2) continue
    seen.set(model, (seen.get(model) || 0) + 1)
    out.push(p)
    if (out.length >= n) break
  }
  return out
}
const count = (f) => PRODUCTS.filter(f).length
const pick = (f) => LIVE.find((p) => p.tags.includes('bestseller') && f(p)) || LIVE.find(f) || PRODUCTS[0]
// Filter-button helper: count matches the shop search for the same words.
const chip = (label, q) => ({
  label,
  to: `/shop?q=${encodeURIComponent(q)}`,
  count: count((p) => matches(p, q)),
})
const jordan = pick((p) => p.brand === 'Jordan')
const runner = pick((p) => p.category === 'Running')
const nb = pick((p) => p.brand === 'New Balance')
const onSale = [...LIVE].sort((a, b) => discount(b) - discount(a))
const maxOff = onSale.length ? Math.floor(discount(onSale[0]) / 5) * 5 : 0

export default function Home() {
  const { recent } = useStore()
  const recentProducts = recent.map(findById).filter(Boolean)

  return (
    <>
      <HeroSlider />

      <Reveal className="container brand-strip">
        <span className="eyebrow">Top brands</span>
        <div className="brand-strip-list">
          {TOP_BRANDS.map((b, i) => (
            <Link key={b.name} to={`/shop?brand=${encodeURIComponent(b.name)}`} className={`wordmark wm-${i}${BRAND_LOGOS[b.name] ? ' wordmark--logo' : ''}`} aria-label={b.name}>
              {BRAND_LOGOS[b.name]
                ? <img src={BRAND_LOGOS[b.name].src} alt={b.name} style={{ '--h': `${BRAND_LOGOS[b.name].h}px` }} />
                : b.name}
            </Link>
          ))}
        </div>
        <Link to="/brands" className="link-arrow">View all</Link>
      </Reveal>

      <section className="section container">
        <Reveal className="section-head">
          <div>
            <h2 className="display">Shop by category</h2>
            <p className="mono-sub">{PRODUCTS.length} styles · 100% authentic</p>
          </div>
          <Link to="/shop" className="btn btn--dark">Shop all <Arrow width={16} height={16} /></Link>
        </Reveal>
        <div className="cat-grid">
          {CATEGORIES.map((c, i) => (
            <Reveal key={c.name} delay={i * 0.06}>
              <Link to={`/shop?cat=${encodeURIComponent(c.name)}`} className="cat-tile">
                <div className="cat-art"><Img id={c.image} w={460} h={440} alt={c.name} /></div>
                <div className="cat-label">
                  <div><strong>{c.name}</strong><small>{c.count} styles</small></div>
                  <span className="circle-arrow"><Arrow width={16} height={16} /></span>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      <ProductRail title="Best sellers" subtitle="What the vault moves most" products={by((p) => p.tags.includes('bestseller'))} viewAll="/shop?tag=bestseller" />

      <Spotlight
        product={jordan}
        kicker="🔥 This week in the vault"
        title={<>Hottest Jordan<br />of the week.</>}
        copy={`${jordan.name}. One of the most-wanted Jordans in the vault right now, brand new with the original box.`}
        ghost="JORDAN"
        bg="#9b2532"
        cta="#f3c6d3"
      />

      <ProductRail
        title="Air Jordan"
        subtitle={`${count((p) => p.brand === 'Jordan')} styles`}
        products={by((p) => p.brand === 'Jordan')}
        viewAll="/shop?brand=Jordan"
        chips={[
          chip('Jordan 1 High', 'jordan 1 high'),
          chip('Jordan 1 Mid', 'jordan 1 mid'),
          chip('Jordan 1 Low', 'jordan 1 low'),
          chip('Jordan 4', 'jordan 4'),
          chip('Basketball', 'basketball'),
        ]}
      />

      <section className="container sale-banner-wrap">
        <motion.div className="sale-banner" initial={{ opacity: 0, scale: 0.96 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} transition={{ duration: 0.6 }}>
          <div className="sale-copy">
            <span className="gold-label">Limited time only</span>
            <h2>Winter Vault Sale</h2>
            <p>Up to {maxOff}% off selected pairs. Ends Sunday.</p>
            <Countdown />
            <Link to="/shop?sale=1" className="btn btn--light">Shop the sale <Arrow width={16} height={16} /></Link>
          </div>
          <div className="sale-shoes">
            <motion.div className="sale-photo" initial={{ rotate: -10, y: 40, opacity: 0 }} whileInView={{ rotate: -6, y: 0, opacity: 1 }} viewport={{ once: true }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}>
              <Img id={onSale[0]?.image} w={600} h={600} alt="Sale pick" />
            </motion.div>
            <motion.div className="sale-photo" initial={{ rotate: 12, y: 60, opacity: 0 }} whileInView={{ rotate: 7, y: 0, opacity: 1 }} viewport={{ once: true }} transition={{ duration: 0.9, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}>
              <Img id={onSale[1]?.image} w={600} h={600} alt="Sale pick" />
            </motion.div>
          </div>
          <div className="sale-big"><span>{maxOff}</span><div>%<br />OFF</div></div>
        </motion.div>
      </section>

      <ProductRail title="New drops" subtitle="Fresh in this week" products={by((p) => p.tags.includes('new'))} viewAll="/shop?tag=new" tone="warm" />

      <ProductRail
        title="Nike Dunk"
        subtitle={`${count((p) => /dunk/i.test(p.name))} styles · Low, High & SB`}
        products={by((p) => /dunk/i.test(p.name))}
        viewAll="/shop?q=dunk"
        chips={[chip('Dunk Low', 'dunk low'), chip('Dunk High', 'dunk high'), chip('SB Dunk', 'sb dunk'), chip('Air Force 1', 'air force 1')]}
      />

      <Spotlight
        product={runner}
        kicker="⚡ Run club pick"
        title={<>Most picked<br />by runners.</>}
        copy={`${runner.name}. Built for race day and every day, brand new with the original box.`}
        ghost="RUN CLUB"
        bg="#f1efea"
        ink="#111"
        cta="#111"
        ctaInk="#fff"
        reverse
      />

      <ProductRail
        title="New Balance"
        subtitle={`${count((p) => p.brand === 'New Balance')} styles`}
        products={by((p) => p.brand === 'New Balance')}
        viewAll="/shop?brand=New%20Balance"
        chips={[
          chip('NB 1906', '1906'),
          chip('NB 2002R', '2002r'),
          chip('NB 9060', '9060'),
          chip('NB 530', '530'),
          chip('NB 990', '990'),
        ]}
      />

      <Spotlight
        product={nb}
        kicker="✳ Grey days, done right"
        title={<>Made in<br />the city.</>}
        copy={`${nb.name}. A New Balance favourite, brand new with the original box.`}
        ghost="NEW BALANCE"
        bg="#161d3b"
        cta="#6b7bff"
        ctaInk="#0b1030"
      />

      <ProductRail title="Under ₹10,000" subtitle={`${count((p) => p.inStock && p.price < 10000)} pairs in stock`} products={by((p) => p.price < 10000)} viewAll="/shop?price=0" tone="grey" />

      {recentProducts.length > 0 && <ProductRail title="Recently viewed" products={recentProducts} />}

      <LegitChecks />

      <section className="container founder">
        <div className="founder-panel">
          <Reveal className="founder-head">
            <span className="founder-pill">Founder's note</span>
            <h2 className="founder-title">
              We flipped one pair in 2021.<br />
              <span className="founder-glow">We never stopped.</span>
            </h2>
            <p className="founder-lead">
              It was a pair of Jordan 1 Lows, bought with money we didn't really have and sold before the box got a crease.
              Since then: endless 3 a.m. raffles, a bedroom buried in shoeboxes, and 5,000+ sneakerheads across India rocking pairs we checked by hand.
              We still open every box like it's ours, because half the time we wanted it for ourselves.
            </p>
            <span className="founder-sign">The FlipDrip crew · Est. 2021</span>
          </Reveal>
          <div className="founder-cols">
            {[
              [<CountUp key="y" to={2021} plain />, 'Founded', 'One pair, one Instagram post, zero sleep.'],
              [<CountUp key="s" to={5000} suffix="+" />, 'Sneakerheads served', 'From first pairs to full-blown grail hunts.'],
              [<CountUp key="p" to={PRODUCTS.length} suffix="+" />, 'Styles listed', 'Jordans, Yeezys, New Balance and more in one vault.'],
              [<CountUp key="a" to={100} suffix="%" />, 'Authentic', 'Every pair passes a 9-step legit check before it ships.'],
            ].map(([num, label, text], k) => (
              <Reveal key={label} delay={0.08 * k} className="founder-col">
                <small>{String(k + 1).padStart(2, '0')}</small>
                <strong>{num}</strong>
                <h3>{label}</h3>
                <p>{text}</p>
              </Reveal>
            ))}
          </div>
          <div className="founder-ctas">
            <Link to="/shop" className="btn btn--light">Shop the vault <Arrow width={16} height={16} /></Link>
            <Link to="/about" className="btn btn--glass">Our story</Link>
          </div>
        </div>
      </section>

      <Perks />
    </>
  )
}
