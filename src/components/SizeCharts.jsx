import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { CHART_SIZES } from '../data/products'
import { CHART_BRANDS, SIZE_CHARTS } from '../data/sizeCharts'

// Brand tabs + that brand's men's chart. `highlight` marks a UK size (e.g. the one picked).
export default function SizeCharts({ brand, highlight }) {
  const [tab, setTab] = useState(SIZE_CHARTS[brand] ? brand : 'Nike')
  const { chart, note } = SIZE_CHARTS[tab]
  return (
    <div className="size-charts">
      <div className="size-tabs" role="tablist">
        {CHART_BRANDS.map((b) => (
          <button key={b} role="tab" aria-selected={tab === b} className={tab === b ? 'on' : ''} onClick={() => setTab(b)}>
            {tab === b && <motion.span layoutId="size-tab-pill" className="size-tab-pill" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
            <span>{b}</span>
          </button>
        ))}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }}>
          <p className="size-note">{note}</p>
          <table className="size-table">
            <thead><tr><th>UK</th><th>US (M)</th><th>EU</th><th>Foot (cm)</th></tr></thead>
            <tbody>
              {CHART_SIZES.map((s) => {
                const r = chart[s]
                return <tr key={s} className={highlight === s ? 'on' : ''}><td>{r.UK}</td><td>{r.US}</td><td>{r.EU}</td><td>{r.cm.toFixed(1)}</td></tr>
              })}
            </tbody>
          </table>
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
