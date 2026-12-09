import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import Img from '../components/Img'
import { LIFESTYLE } from '../data/products'

export default function NotFound() {
  return (
    <div className="container empty empty--page">
      <motion.div style={{ width: 300, borderRadius: 20, overflow: 'hidden' }} animate={{ rotate: [0, -3, 3, 0] }} transition={{ repeat: Infinity, duration: 4 }}>
        <Img id={LIFESTYLE.jordanSky} w={600} h={600} eager alt="A sneaker floating in the sky" />
      </motion.div>
      <h1 className="display">404: Lost a lace</h1>
      <p className="muted">This page walked off. Let's get you back to the good stuff.</p>
      <Link to="/" className="btn btn--dark">Back home</Link>
    </div>
  )
}
