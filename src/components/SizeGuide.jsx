import { motion } from 'framer-motion'
import { Close } from './Icons'
import { useScrollLock } from './SmoothScroll'
import SizeCharts from './SizeCharts'

export default function SizeGuide({ onClose, brand, highlight }) {
  useScrollLock(true)
  return (
    <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div data-lenis-prevent className="modal modal--sizes" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} onClick={(e) => e.stopPropagation()}>
        <div className="row-between">
          <h3>Size guide</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><Close /></button>
        </div>
        <p className="muted">Measure your foot heel to toe while standing, then match the cm column. Every brand converts sizes a little differently, so pick the brand first.</p>
        <SizeCharts brand={brand} highlight={highlight} />
      </motion.div>
    </motion.div>
  )
}
