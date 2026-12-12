import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useStore } from '../context/StoreContext'
import { BRANDS } from '../data/products'
import { CATEGORIES, db, inr, run, safeTerm } from './lib'

const PAGE = 50

export default function Products() {
  const { toast } = useStore()
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState(params.get('q') || '')
  const brand = params.get('brand') || ''
  const cat = params.get('cat') || ''
  const show = params.get('show') || 'all'
  const [rows, setRows] = useState([])
  const [count, setCount] = useState(0)
  const [busy, setBusy] = useState(true)
  const [err, setErr] = useState('')

  const set = (k, v) => { const p = new URLSearchParams(params); v ? p.set(k, v) : p.delete(k); setParams(p, { replace: true }) }

  const load = useCallback(async (from = 0) => {
    setBusy(true); setErr('')
    try {
      let query = db.from('products').select('id,slug,name,brand,category,price,mrp,image,sizes,active,locked,updated_at', { count: 'exact' })
        .order('updated_at', { ascending: false }).range(from, from + PAGE - 1)
      if (brand) query = query.eq('brand', brand)
      if (cat) query = query.eq('category', cat)
      if (show === 'live') query = query.eq('active', true)
      if (show === 'hidden') query = query.eq('active', false)
      if (show === 'edited') query = query.eq('locked', true)
      const term = safeTerm(params.get('q') || '')
      if (/^\d{5,}$/.test(term)) query = query.eq('id', term)
      else for (const w of term.split(/\s+/).filter(Boolean)) query = query.ilike('name', `%${w}%`)
      const { data, count } = await run(query)
      setRows((r) => (from ? [...r, ...data] : data)); setCount(count)
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }, [brand, cat, show, params])

  useEffect(() => { load(0) }, [load])

  const toggle = async (p) => {
    try {
      await run(db.from('products').update({ active: !p.active, locked: true, updated_at: new Date().toISOString() }).eq('id', p.id))
      setRows((r) => r.map((x) => (x.id === p.id ? { ...x, active: !p.active, locked: true } : x)))
      toast(p.active ? 'Hidden from the store' : 'Live on the store')
    } catch (e) { toast(e.message, 'err') }
  }

  return (
    <>
      <header className="adm-head">
        <h1>Products <small>{count}</small></h1>
        <Link className="adm-btn adm-btn--dark" to="/admin/products/new">+ Add product</Link>
      </header>
      <div className="adm-filters">
        <form onSubmit={(e) => { e.preventDefault(); set('q', q.trim()) }}>
          <input className="adm-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or product id" />
        </form>
        <select className="adm-input" value={brand} onChange={(e) => set('brand', e.target.value)}>
          <option value="">All brands</option>
          {BRANDS.map((b) => <option key={b.name} value={b.name}>{b.name} ({b.count})</option>)}
        </select>
        <select className="adm-input" value={cat} onChange={(e) => set('cat', e.target.value)}>
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select className="adm-input" value={show} onChange={(e) => set('show', e.target.value === 'all' ? '' : e.target.value)}>
          <option value="all">Live and hidden</option>
          <option value="live">Live only</option>
          <option value="hidden">Hidden only</option>
          <option value="edited">Edited here</option>
        </select>
      </div>
      {err && <p className="adm-error">{err}</p>}
      <section className="adm-card adm-card--flush">
        <table className="adm-table">
          <thead><tr><th /><th>Product</th><th>Category</th><th>Price</th><th>Sizes in stock</th><th>Status</th><th /></tr></thead>
          <tbody>
            {rows.map((p) => {
              const open = (p.sizes || []).filter((z) => z.ok).length
              return (
                <tr key={p.id}>
                  <td>{p.image ? <img className="adm-thumb" src={p.image.includes('cdn.shopify.com') ? `${p.image}?width=120` : p.image} alt="" loading="lazy" /> : <span className="adm-thumb" />}</td>
                  <td><Link to={`/admin/products/${p.id}`}><b>{p.name}</b></Link><br /><small className="adm-muted">{p.brand} · #{p.id}{p.locked && ' · edited here'}</small></td>
                  <td>{p.category}</td>
                  <td>{inr(p.price)}{p.mrp > p.price && <><br /><small className="adm-muted adm-strike">{inr(p.mrp)}</small></>}</td>
                  <td className={open ? '' : 'adm-warn'}>{open} / {(p.sizes || []).length}</td>
                  <td><span className={`pill pill--${p.active ? 'ok' : 'mute'}`}>{p.active ? 'Live' : 'Hidden'}</span></td>
                  <td className="adm-actions">
                    <Link className="adm-btn adm-btn--sm" to={`/admin/products/${p.id}`}>Edit</Link>
                    <button className="adm-btn adm-btn--sm" onClick={() => toggle(p)}>{p.active ? 'Hide' : 'Show'}</button>
                    {p.active && <a className="adm-btn adm-btn--sm" href={`/product/${p.slug}`} target="_blank" rel="noreferrer">View ↗</a>}
                  </td>
                </tr>
              )
            })}
            {!busy && !rows.length && <tr><td colSpan={7} className="adm-empty">No products match.</td></tr>}
          </tbody>
        </table>
      </section>
      {busy ? <div className="adm-loading"><span className="spinner" /></div>
        : rows.length < count && <button className="adm-btn adm-more" onClick={() => load(rows.length)}>Load more ({count - rows.length} left)</button>}
      <p className="adm-muted adm-small">Changes show on the store within about a minute.</p>
    </>
  )
}
