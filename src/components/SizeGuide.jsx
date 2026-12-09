import { motion } from 'framer-motion'
import { SIZES, sizeIn, ukToCm } from '../data/products'
import { Close } from './Icons'
import { useScrollLock } from './SmoothScroll'

export default function SizeGuide({ onClose }) {
  useScrollLock(true)
  return (
    <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div data-lenis-prevent className="modal" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} onClick={(e) => e.stopPropagation()}>
        <div className="row-between">
          <h3>Size guide</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><Close /></button>
        </div>
        <p className="muted">Measure your foot heel to toe, standing. Between sizes? Go half a size up for runners, true to size for court shoes.</p>
        <table className="size-table">
          <thead><tr><th>UK</th><th>US (M)</th><th>EU</th><th>Foot (cm)</th></tr></thead>
          <tbody>
            {SIZES.map((s) => (
              <tr key={s}><td>{s}</td><td>{sizeIn(s, 'US')}</td><td>{sizeIn(s, 'EU')}</td><td>{ukToCm(s)}</td></tr>
            ))}
          </tbody>
        </table>
      </motion.div>
    </motion.div>
  )
}
