import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { motion, useScroll, useTransform } from 'framer-motion'
import Img from './Img'
import { Arrow } from './Icons'

// Full-bleed editorial banner: big headline, ghost text, parallax photo.
export default function Spotlight({ product, image, kicker, title, copy, ghost, bg, ink = '#fff', cta = '#fff', ctaInk = '#111', reverse }) {
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const y = useTransform(scrollYProgress, [0, 1], ['-8%', '8%'])
  const ghostX = useTransform(scrollYProgress, [0, 1], ['6%', '-12%'])

  return (
    <section ref={ref} className={`spotlight ${reverse ? 'spotlight--rev' : ''}`} style={{ background: bg, color: ink }}>
      <motion.span className="spot-ghost" style={{ x: ghostX }}>{ghost}</motion.span>
      <div className="container spot-grid">
        <motion.div className="spot-copy" initial={{ opacity: 0, x: reverse ? 40 : -40 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true, margin: '-80px' }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}>
          <span className="pill-outline" style={{ borderColor: ink, color: ink }}>{kicker}</span>
          <h2 className="display spot-title">{title}</h2>
          <p>{copy}</p>
          <div className="spot-ctas">
            <Link to={`/product/${product.slug}`} className="btn btn--pill" style={{ background: cta, color: ctaInk }}>Shop now <Arrow width={16} height={16} /></Link>
            <small>100% authentic · 9-step legit check<br />Free shipping · COD: 50% advance</small>
          </div>
        </motion.div>
        <motion.div className="spot-photo" initial={{ clipPath: 'inset(12% 12% 12% 12% round 24px)' }} whileInView={{ clipPath: 'inset(0% 0% 0% 0% round 24px)' }} viewport={{ once: true, margin: '-80px' }} transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}>
          <motion.div className="spot-photo-inner" style={{ y }}>
            <Img id={image || product.image} w={1100} h={1100} alt={product.name} />
          </motion.div>
          <Link to={`/product/${product.slug}`} className="spot-chip">
            <small>{product.brand}</small>
            <strong>{product.name}</strong>
          </Link>
        </motion.div>
      </div>
    </section>
  )
}
