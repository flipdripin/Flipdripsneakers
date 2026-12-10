import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import ProductCard from './ProductCard'
import Reveal from './Reveal'
import { Arrow, ArrowLeft } from './Icons'

// Horizontal carousel with a scroll progress bar and arrow buttons.
export default function ProductRail({ title, subtitle, products, viewAll, chips, tone }) {
  const track = useRef(null)
  const [progress, setProgress] = useState(0)
  const [edges, setEdges] = useState({ start: true, end: false })

  const update = () => {
    const el = track.current
    if (!el) return
    const max = el.scrollWidth - el.clientWidth
    const visible = el.clientWidth / el.scrollWidth
    setProgress(max <= 0 ? 1 : visible + (1 - visible) * (el.scrollLeft / max))
    setEdges({ start: el.scrollLeft < 4, end: el.scrollLeft > max - 4 })
  }
  useEffect(() => {
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [products])

  const scroll = (dir) => track.current?.scrollBy({ left: dir * track.current.clientWidth * 0.8, behavior: 'smooth' })

  return (
    <section className={`section rail ${tone ? `tone-${tone}` : ''}`}>
      <div className="container">
        <Reveal className="section-head">
          <div>
            <h2 className="display">{title}</h2>
            {subtitle && <p className="mono-sub">{subtitle}</p>}
          </div>
          {viewAll && <Link to={viewAll} className="btn btn--dark">View all <Arrow width={16} height={16} /></Link>}
        </Reveal>
        {chips && (
          <div className="chips">
            {chips.map((c) => (
              <Link key={c.label} to={c.to} className="chip chip--box">{c.label} <small>{c.count}</small></Link>
            ))}
          </div>
        )}
        <div className="rail-track" ref={track} onScroll={update}>
          {products.map((p, i) => (
            <div className="rail-item" key={p.id}><ProductCard product={p} index={i} inRail /></div>
          ))}
        </div>
        <div className="rail-foot">
          <div className="progress"><span style={{ width: `${progress * 100}%` }} /></div>
          <button className="round-btn" disabled={edges.start} onClick={() => scroll(-1)} aria-label="Previous"><ArrowLeft /></button>
          <button className="round-btn" disabled={edges.end} onClick={() => scroll(1)} aria-label="Next"><Arrow /></button>
        </div>
      </div>
    </section>
  )
}
