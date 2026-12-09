import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useStore } from '../context/StoreContext'
import { BRANDS, CATEGORIES, LIFESTYLE, PRODUCTS, findById } from '../data/products'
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

const by = (f) => PRODUCTS.filter(f)
// Filter-button helper: count matches the shop search for the same words.
const chip = (label, q) => ({
  label,
  to: `/shop?q=${encodeURIComponent(q)}`,
  count: by((p) => `${p.name} ${p.brand} ${p.category} ${p.colorway}`.toLowerCase().includes(q.toLowerCase())).length,
})

export default function Home() {
  const { recent } = useStore()
  const recentProducts = recent.map(findById).filter(Boolean)

  return (
    <>
      <HeroSlider />

      <Reveal className="container brand-strip">
        <span className="eyebrow">Top brands</span>
        <div className="brand-strip-list">
          {BRANDS.map((b, i) => (
            <Link key={b.name} to={`/shop?brand=${encodeURIComponent(b.name)}`} className={`wordmark wm-${i}`}>{b.name}</Link>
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
                  <div><strong>{c.name}</strong><small>{by((p) => p.category === c.name).length} styles</small></div>
                  <span className="circle-arrow"><Arrow width={16} height={16} /></span>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      <ProductRail title="Best sellers" subtitle="What the vault moves most" products={by((p) => p.tags.includes('bestseller'))} viewAll="/shop?sort=popular" />

      <Spotlight
        product={findById(15)}
        image={LIFESTYLE.jordanFeet}
        kicker="🔥 This week in the vault"
        title={<>Hottest Jordan<br />of the week.</>}
        copy="Air Jordan 1 Low in Shattered Backboard. Black, starfish orange and sail leather, the colourway that sold out in minutes."
        ghost="SHATTERED BACKBOARD"
        bg="#9b2532"
        cta="#f3c6d3"
      />

      <ProductRail
        title="Air Jordan"
        subtitle={`${by((p) => p.brand === 'Jordan').length} styles`}
        products={by((p) => p.brand === 'Jordan' || p.category === 'Basketball')}
        viewAll="/shop?brand=Jordan"
        chips={[
          chip('Jordan 1 High', 'jordan 1 high'),
          chip('Jordan 1 Mid', 'jordan 1 mid'),
          chip('Jordan 1 Low', 'jordan 1 low'),
          chip('Basketball', 'basketball'),
        ]}
      />

      <section className="container sale-banner-wrap">
        <motion.div className="sale-banner" initial={{ opacity: 0, scale: 0.96 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} transition={{ duration: 0.6 }}>
          <div className="sale-copy">
            <span className="gold-label">Limited time only</span>
            <h2>Winter Vault Sale</h2>
            <p>Up to 40% off selected grails. Ends Sunday.</p>
            <Countdown />
            <Link to="/shop?sale=1" className="btn btn--light">Shop the sale <Arrow width={16} height={16} /></Link>
          </div>
          <div className="sale-shoes">
            <motion.div className="sale-photo" initial={{ rotate: -10, y: 40, opacity: 0 }} whileInView={{ rotate: -6, y: 0, opacity: 1 }} viewport={{ once: true }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}>
              <Img id={findById(21).image} w={600} h={600} alt="Sale pick" />
            </motion.div>
            <motion.div className="sale-photo" initial={{ rotate: 12, y: 60, opacity: 0 }} whileInView={{ rotate: 7, y: 0, opacity: 1 }} viewport={{ once: true }} transition={{ duration: 0.9, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}>
              <Img id={findById(3).image} w={600} h={600} alt="Sale pick" />
            </motion.div>
          </div>
          <div className="sale-big"><span>40</span><div>%<br />OFF</div></div>
        </motion.div>
      </section>

      <ProductRail title="New drops" subtitle="Fresh in this week" products={by((p) => p.tags.includes('new'))} viewAll="/shop?tag=new" tone="warm" />

      <ProductRail
        title="Nike Dunk"
        subtitle={`${by((p) => p.name.includes('Dunk')).length} styles · Low, High & SB`}
        products={by((p) => p.name.includes('Dunk'))}
        viewAll="/shop?q=dunk"
        chips={[chip('Dunk Low', 'dunk low'), chip('Dunk High', 'dunk high'), chip('SB Dunk', 'sb dunk'), chip('Air Force 1', 'air force 1')]}
      />

      <Spotlight
        product={findById(8)}
        image={LIFESTYLE.roadRun}
        kicker="⚡ Instant ship · dispatched in 24 hrs"
        title={<>Most picked<br />by runners.</>}
        copy="Free RN Flyknit in University Red. A sock-like upper and a flexible sole, for race day and every day."
        ghost="RUN CLUB"
        bg="#f1efea"
        ink="#111"
        cta="#111"
        ctaInk="#fff"
        reverse
      />

      <ProductRail
        title="New Balance"
        subtitle={`${by((p) => p.brand === 'New Balance').length} styles`}
        products={by((p) => p.brand === 'New Balance' || p.brand === 'Puma')}
        viewAll="/shop?brand=New%20Balance"
        chips={[
          chip('NB 2002R', '2002r'),
          chip('NB 574', '574'),
          chip('NB 327', '327'),
          chip('Puma Suede', 'suede classic'),
          chip('Puma Retro', 'puma retro runner'),
        ]}
      />

      <Spotlight
        product={findById(25)}
        image={LIFESTYLE.nbFeet}
        kicker="✳ Grey days, done right"
        title={<>Made in<br />the city.</>}
        copy="New Balance 2002R in Rain Cloud and Purple. A 2000s runner rebuilt with ABZORB cushioning and premium suede."
        ghost="2002R"
        bg="#161d3b"
        cta="#6b7bff"
        ctaInk="#0b1030"
      />

      <ProductRail title="Ready to ship" subtitle="● In hand · dispatch in 24 hrs" products={by((p) => p.tags.includes('instant'))} viewAll="/shop?tag=instant" tone="grey" />

      {recentProducts.length > 0 && <ProductRail title="Recently viewed" products={recentProducts} />}

      <LegitChecks />

      <section className="section container founder">
        <Reveal>
          <span className="mono-label">Founder's note</span>
          <h2 className="founder-quote">It started in 2020 with one pair of Air Jordan 1 Lows.</h2>
        </Reveal>
        <Reveal delay={0.1} className="founder-body">
          <p>A simple flip led us into the world of hype, limited editions and late-night raffles. From selling on Instagram to building a full store, FlipDrip now serves sneakerheads across India.</p>
          <p>We're not just sellers. We're collectors obsessed with the culture, and every pair is curated by people who wear them.</p>
          <div className="founder-sign"><strong>The FlipDrip crew</strong><small>Est. 2020</small></div>
        </Reveal>
      </section>
      <section className="container stats">
        <div><strong><CountUp to={2020} /></strong><small>Founded</small></div>
        <div><strong><CountUp to={50000} suffix="+" /></strong><small>Sneakerheads served</small></div>
        <div><strong><CountUp to={2553} suffix="+" /></strong><small>Styles listed</small></div>
      </section>

      <Perks />
    </>
  )
}
