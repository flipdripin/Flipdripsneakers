import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { BRANDS, CATEGORIES, PRODUCTS, SIZES, discount } from '../data/products'
import ProductCard from '../components/ProductCard'
import { Close, Filter } from '../components/Icons'

const SORTS = {
  featured: ['Featured', () => 0],
  popular: ['Most popular', (a, b) => b.reviews - a.reviews],
  'price-asc': ['Price: low to high', (a, b) => a.price - b.price],
  'price-desc': ['Price: high to low', (a, b) => b.price - a.price],
  rating: ['Top rated', (a, b) => b.rating - a.rating],
  discount: ['Biggest discount', (a, b) => discount(b) - discount(a)],
}
const PRICES = [
  ['Under ₹10,000', 0, 10000],
  ['₹10,000 – ₹20,000', 10000, 20000],
  ['Over ₹20,000', 20000, Infinity],
]

export default function Shop() {
  const [params, setParams] = useSearchParams()
  const [filtersOpen, setFiltersOpen] = useState(false)
  const get = (k) => params.getAll(k)
  const q = params.get('q') || ''
  const sort = params.get('sort') || 'featured'

  const toggle = (key, val) => {
    const next = new URLSearchParams(params)
    const all = next.getAll(key)
    next.delete(key)
    ;(all.includes(val) ? all.filter((x) => x !== val) : [...all, val]).forEach((v) => next.append(key, v))
    setParams(next, { replace: true })
  }
  const setOne = (key, val) => {
    const next = new URLSearchParams(params)
    val ? next.set(key, val) : next.delete(key)
    setParams(next, { replace: true })
  }

  const results = useMemo(() => {
    const brands = get('brand'), cats = get('cat'), sizes = get('size').map(Number), prices = get('price').map(Number)
    const tag = params.get('tag'), sale = params.get('sale')
    const s = q.toLowerCase()
    return PRODUCTS.filter((p) =>
      (!brands.length || brands.includes(p.brand)) &&
      (!cats.length || cats.includes(p.category)) &&
      (!tag || p.tags.includes(tag)) &&
      (!sale || discount(p) > 0) &&
      (!sizes.length || sizes.some((z) => !p.soldOut.includes(z))) &&
      (!prices.length || prices.some((i) => p.price >= PRICES[i][1] && p.price < PRICES[i][2])) &&
      (!s || `${p.name} ${p.brand} ${p.category} ${p.colorway}`.toLowerCase().includes(s)),
    ).sort(SORTS[sort]?.[1] || SORTS.featured[1])
  }, [params])

  const active = [
    ...get('brand').map((v) => ['brand', v, v]),
    ...get('cat').map((v) => ['cat', v, v]),
    ...get('size').map((v) => ['size', v, `UK ${v}`]),
    ...get('price').map((v) => ['price', v, PRICES[v]?.[0]]),
  ]
  const title = params.get('sale') ? 'Sale' : params.get('tag') === 'new' ? 'New drops' : params.get('tag') === 'instant' ? 'Instant ship' : get('brand').length === 1 ? get('brand')[0] : get('cat').length === 1 ? get('cat')[0] : q ? `“${q}”` : 'All sneakers'

  const Filters = (
    <div className="filters">
      <FilterGroup title="Brand">
        {BRANDS.map((b) => <Check key={b.name} label={b.name} count={b.count} on={get('brand').includes(b.name)} onClick={() => toggle('brand', b.name)} />)}
      </FilterGroup>
      <FilterGroup title="Category">
        {CATEGORIES.map((c) => <Check key={c.name} label={c.name} on={get('cat').includes(c.name)} onClick={() => toggle('cat', c.name)} />)}
      </FilterGroup>
      <FilterGroup title="Size (UK)">
        <div className="size-grid size-grid--sm">
          {SIZES.map((s) => (
            <button key={s} className={`size ${get('size').includes(String(s)) ? 'size--on' : ''}`} onClick={() => toggle('size', String(s))}>{s}</button>
          ))}
        </div>
      </FilterGroup>
      <FilterGroup title="Price">
        {PRICES.map(([l], i) => <Check key={l} label={l} on={get('price').includes(String(i))} onClick={() => toggle('price', String(i))} />)}
      </FilterGroup>
      <FilterGroup title="Offers">
        <Check label="On sale" on={!!params.get('sale')} onClick={() => setOne('sale', params.get('sale') ? '' : '1')} />
        <Check label="Instant ship" on={params.get('tag') === 'instant'} onClick={() => setOne('tag', params.get('tag') === 'instant' ? '' : 'instant')} />
        <Check label="New drops" on={params.get('tag') === 'new'} onClick={() => setOne('tag', params.get('tag') === 'new' ? '' : 'new')} />
      </FilterGroup>
    </div>
  )

  return (
    <div className="container shop">
      <div className="shop-head">
        <div>
          <p className="crumbs">Home / Shop</p>
          <h1 className="display">{title}</h1>
          <p className="mono-sub">{results.length} styles · 100% authentic</p>
        </div>
        <div className="shop-tools">
          <button className="btn btn--outline only-mobile" onClick={() => setFiltersOpen(true)}><Filter width={16} /> Filters</button>
          <select value={sort} onChange={(e) => setOne('sort', e.target.value)} className="select">
            {Object.entries(SORTS).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </div>
      </div>
      {(active.length > 0 || q) && (
        <div className="active-filters">
          {q && <button className="chip chip--on" onClick={() => setOne('q', '')}>Search: {q} <Close width={12} /></button>}
          {active.map(([k, v, l]) => <button key={k + v} className="chip chip--on" onClick={() => toggle(k, v)}>{l} <Close width={12} /></button>)}
          <button className="link-btn" onClick={() => setParams({})}>Clear all</button>
        </div>
      )}
      <div className="shop-body">
        <aside className="hide-mobile">{Filters}</aside>
        <motion.div layout className="grid">
          <AnimatePresence mode="popLayout">
            {results.map((p, i) => (
              <motion.div key={p.id} layout initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.94 }} transition={{ duration: 0.25 }}>
                <ProductCard product={p} index={i} />
              </motion.div>
            ))}
          </AnimatePresence>
          {results.length === 0 && (
            <div className="empty empty--wide">
              <p>No pairs match those filters.</p>
              <button className="btn btn--dark" onClick={() => setParams({})}>Reset filters</button>
            </div>
          )}
        </motion.div>
      </div>
      <AnimatePresence>
        {filtersOpen && (
          <motion.div className="drawer-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setFiltersOpen(false)}>
            <motion.aside className="mobile-menu" initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }} onClick={(e) => e.stopPropagation()}>
              <div className="drawer-head"><h3>Filters</h3><button className="icon-btn" onClick={() => setFiltersOpen(false)}><Close /></button></div>
              {Filters}
              <button className="btn btn--dark btn--block" onClick={() => setFiltersOpen(false)}>Show {results.length} results</button>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function FilterGroup({ title, children }) {
  const [open, setOpen] = useState(true)
  return (
    <div className="filter-group">
      <button className="filter-title" onClick={() => setOpen(!open)}>{title}<span>{open ? '–' : '+'}</span></button>
      <AnimatePresence initial={false}>
        {open && <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="filter-body">{children}</motion.div>}
      </AnimatePresence>
    </div>
  )
}

function Check({ label, count, on, onClick }) {
  return (
    <button className={`check ${on ? 'check--on' : ''}`} onClick={onClick}>
      <span className="box" /> {label} {count != null && <small>{count}</small>}
    </button>
  )
}
