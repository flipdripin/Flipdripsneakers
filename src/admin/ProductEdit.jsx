import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useStore } from '../context/StoreContext'
import { BRANDS } from '../data/products'
import { CATEGORIES, db, inr, priceOf, run, slugify, TAGS, uploadImage } from './lib'

const BLANK = { name: '', slug: '', brand: '', line: '', category: 'Lifestyle', colorway: '', description: '', gallery: [], sizes: [], tags: [], active: true, published_at: new Date().toISOString().slice(0, 10) }
const UK_RUN = [6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10, 10.5, 11, 12]

export default function ProductEdit() {
  const { id } = useParams()
  const isNew = id === 'new'
  const navigate = useNavigate()
  const { toast } = useStore()
  const [p, setP] = useState(isNew ? BLANK : null)
  const [err, setErr] = useState('')
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(0)
  const [slugTouched, setSlugTouched] = useState(!isNew)
  const [imgUrl, setImgUrl] = useState('')
  const [bulk, setBulk] = useState({ p: '', m: '' })
  const file = useRef(null)

  useEffect(() => {
    if (isNew) { setP(BLANK); return }
    run(db.from('products').select('*').eq('id', id).maybeSingle())
      .then((d) => {
        if (!d) return setErr('Product not found')
        setP({ ...d, line: d.line || '', colorway: d.colorway || '', description: d.description || '', gallery: d.gallery?.length ? d.gallery : d.image ? [d.image] : [], sizes: d.sizes || [], tags: d.tags || [], published_at: (d.published_at || d.created_at || '').slice(0, 10) })
      })
      .catch((e) => setErr(e.message))
  }, [id, isNew])

  if (err) return <p className="adm-error">{err} <Link to="/admin/products">Back to products</Link></p>
  if (!p) return <div className="adm-loading"><span className="spinner" /></div>

  const up = (k, v) => setP((x) => ({ ...x, [k]: v, ...(k === 'name' && !slugTouched ? { slug: slugify(v) } : {}) }))
  const setSize = (i, k, v) => up('sizes', p.sizes.map((z, j) => (j === i ? { ...z, [k]: v } : z)))
  const move = (i, d) => { const g = [...p.gallery]; [g[i], g[i + d]] = [g[i + d], g[i]]; up('gallery', g) }
  const { price, mrp } = priceOf(p.sizes.map((z) => ({ ...z, p: Number(z.p) || 0, m: Number(z.m) || 0 })))

  const addUkRun = () => {
    const have = new Set(p.sizes.map((z) => z.s))
    const base = Number(bulk.p) || p.sizes[0]?.p || 0
    const mrpBase = Number(bulk.m) || p.sizes[0]?.m || base
    up('sizes', [...p.sizes, ...UK_RUN.map((n) => `UK ${n}`).filter((s) => !have.has(s)).map((s) => ({ s, p: base, m: mrpBase, ok: true }))])
  }
  const applyBulk = () => {
    const bp = Number(bulk.p), bm = Number(bulk.m)
    if (!bp && !bm) return toast('Type a price or MRP first', 'err')
    up('sizes', p.sizes.map((z) => ({ ...z, ...(bp ? { p: bp } : {}), ...(bm ? { m: bm } : {}) })))
  }

  const onFiles = async (files) => {
    const list = [...files]
    setUploading(list.length)
    const urls = []
    for (const f of list) {
      try { urls.push(await uploadImage(f)) } catch (e) { toast(e.message, 'err') }
      setUploading((n) => n - 1)
    }
    if (urls.length) setP((x) => ({ ...x, gallery: [...x.gallery, ...urls] }))
  }
  const addUrl = () => {
    const u = imgUrl.trim()
    if (!/^https:\/\/\S+$/.test(u)) return toast('Paste a full https:// image link', 'err')
    up('gallery', [...p.gallery, u]); setImgUrl('')
  }

  const save = async () => {
    const sizes = p.sizes.map((z) => ({ s: String(z.s).trim(), p: Math.round(Number(z.p)), m: Math.round(Number(z.m) || Number(z.p)), ok: !!z.ok }))
    const problems = [
      !p.name.trim() && 'Name is required',
      !p.brand.trim() && 'Brand is required',
      !p.category.trim() && 'Category is required',
      !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.slug) && 'Web address may only use a-z, 0-9 and dashes',
      !sizes.length && 'Add at least one size',
      sizes.some((z) => !z.s) && 'Every size needs a label',
      new Set(sizes.map((z) => z.s)).size !== sizes.length && 'Two sizes have the same label',
      sizes.some((z) => !(z.p > 0)) && 'Every size needs a price above ₹0',
    ].filter(Boolean)
    if (problems.length) return toast(problems[0], 'err')
    const { price, mrp } = priceOf(sizes)
    const row = {
      name: p.name.trim(), slug: p.slug, brand: p.brand.trim(), line: p.line.trim() || null, category: p.category.trim(),
      colorway: p.colorway.trim() || null, description: p.description.trim() || null, gallery: p.gallery, image: p.gallery[0] || null,
      sizes, price, mrp: Math.max(mrp, price), tags: p.tags.filter((t) => t !== 'soldout').concat(sizes.some((z) => z.ok) ? [] : ['soldout']),
      active: p.active, published_at: p.published_at || null, locked: true, updated_at: new Date().toISOString(),
    }
    setSaving(true)
    try {
      const d = isNew
        ? await run(db.from('products').insert(row).select('id').single())
        : await run(db.from('products').update(row).eq('id', p.id).select('id').single())
      toast(isNew ? 'Product added' : 'Saved. Live on the store within a minute')
      if (isNew) navigate(`/admin/products/${d.id}`, { replace: true })
    } catch (e) {
      toast(/duplicate key.*slug/i.test(e.message) ? 'Another product already uses this web address. Change it.' : e.message, 'err')
    } finally { setSaving(false) }
  }

  const remove = async () => {
    if (!window.confirm(`Delete "${p.name}" for good? It is also removed from customers' bags and wishlists.\n\nTo take it off the store but keep it, use Hide instead.`)) return
    try {
      await run(db.from('products').delete().eq('id', p.id))
      // Also remove photos that were uploaded for it (links to other sites are left alone).
      const mine = p.gallery.map((u) => u.split('/storage/v1/object/public/product-images/')[1]).filter(Boolean).map(decodeURIComponent)
      if (mine.length) await db.storage.from('product-images').remove(mine).catch(() => {})
      toast('Product deleted'); navigate('/admin/products')
    } catch (e) {
      if (/foreign key|order_items/i.test(e.message)) {
        await run(db.from('products').update({ active: false, locked: true }).eq('id', p.id)).catch(() => {})
        setP((x) => ({ ...x, active: false }))
        toast('This product has orders, so it was hidden instead of deleted', 'err')
      } else toast(e.message, 'err')
    }
  }

  return (
    <>
      <header className="adm-head">
        <h1><Link to="/admin/products" className="adm-muted">Products /</Link> {isNew ? 'New product' : p.name}</h1>
        <div className="adm-actions">
          {!isNew && p.active && <a className="adm-btn" href={`/product/${p.slug}`} target="_blank" rel="noreferrer">View on store ↗</a>}
          <button className="adm-btn adm-btn--dark" onClick={save} disabled={saving || uploading > 0}>{saving ? 'Saving…' : 'Save'}</button>
        </div>
      </header>

      <div className="adm-grid">
        <div>
          <section className="adm-card">
            <h2>Details</h2>
            <div className="adm-form">
              <label className="adm-span2">Name<input className="adm-input" value={p.name} onChange={(e) => up('name', e.target.value)} placeholder="Jordan 1 Retro High OG Chicago" /></label>
              <label>Brand<input className="adm-input" list="adm-brands" value={p.brand} onChange={(e) => up('brand', e.target.value)} /></label>
              <label>Category<input className="adm-input" list="adm-cats" value={p.category} onChange={(e) => up('category', e.target.value)} /></label>
              <label>Model line <small>(optional, e.g. Air Jordan 1)</small><input className="adm-input" value={p.line} onChange={(e) => up('line', e.target.value)} /></label>
              <label>Colourway<input className="adm-input" value={p.colorway} onChange={(e) => up('colorway', e.target.value)} /></label>
              <label className="adm-span2">Web address<div className="adm-prefix"><span>/product/</span><input className="adm-input" value={p.slug} onChange={(e) => { setSlugTouched(true); up('slug', slugify(e.target.value)) }} /></div></label>
              <label className="adm-span2">Description<textarea className="adm-input" rows={6} value={p.description} onChange={(e) => up('description', e.target.value)} /></label>
            </div>
            <datalist id="adm-brands">{BRANDS.map((b) => <option key={b.name} value={b.name} />)}</datalist>
            <datalist id="adm-cats">{CATEGORIES.map((c) => <option key={c} value={c} />)}</datalist>
          </section>

          <section className="adm-card">
            <div className="adm-card-head"><h2>Sizes, prices and stock</h2><small className="adm-muted">Listed price: <b>{inr(price)}</b>{mrp > price && <> · MRP {inr(mrp)}</>}</small></div>
            <table className="adm-table adm-sizes">
              <thead><tr><th>Size label</th><th>Price ₹</th><th>MRP ₹</th><th>In stock</th><th /></tr></thead>
              <tbody>
                {p.sizes.map((z, i) => (
                  <tr key={i}>
                    <td><input className="adm-input" value={z.s} onChange={(e) => setSize(i, 's', e.target.value)} placeholder="UK 9" /></td>
                    <td><input className="adm-input" type="number" min="1" value={z.p} onChange={(e) => setSize(i, 'p', e.target.value)} /></td>
                    <td><input className="adm-input" type="number" min="0" value={z.m} onChange={(e) => setSize(i, 'm', e.target.value)} /></td>
                    <td><label className="adm-switch"><input type="checkbox" checked={!!z.ok} onChange={(e) => setSize(i, 'ok', e.target.checked)} /><span /></label></td>
                    <td><button className="adm-link adm-danger" onClick={() => up('sizes', p.sizes.filter((_, j) => j !== i))}>Remove</button></td>
                  </tr>
                ))}
                {!p.sizes.length && <tr><td colSpan={5} className="adm-empty">No sizes yet.</td></tr>}
              </tbody>
            </table>
            <div className="adm-row">
              <button className="adm-btn adm-btn--sm" onClick={() => up('sizes', [...p.sizes, { s: '', p: p.sizes.at(-1)?.p || '', m: p.sizes.at(-1)?.m || '', ok: true }])}>+ Add size</button>
              <button className="adm-btn adm-btn--sm" onClick={addUkRun}>+ Add UK 6–12</button>
              <button className="adm-btn adm-btn--sm" onClick={() => up('sizes', p.sizes.map((z) => ({ ...z, ok: true })))}>All in stock</button>
              <button className="adm-btn adm-btn--sm" onClick={() => up('sizes', p.sizes.map((z) => ({ ...z, ok: false })))}>All sold out</button>
            </div>
            <div className="adm-row">
              <span className="adm-muted">Set every size to</span>
              <input className="adm-input adm-input--sm" type="number" placeholder="Price" value={bulk.p} onChange={(e) => setBulk({ ...bulk, p: e.target.value })} />
              <input className="adm-input adm-input--sm" type="number" placeholder="MRP" value={bulk.m} onChange={(e) => setBulk({ ...bulk, m: e.target.value })} />
              <button className="adm-btn adm-btn--sm" onClick={applyBulk}>Apply</button>
            </div>
          </section>
        </div>

        <div>
          <section className="adm-card">
            <h2>Visibility</h2>
            <label className="adm-check"><span className="adm-switch"><input type="checkbox" checked={p.active} onChange={(e) => up('active', e.target.checked)} /><span /></span> {p.active ? 'Live on the store' : 'Hidden from the store'}</label>
            <h3>Labels</h3>
            {TAGS.map(([t, l]) => (
              <label key={t} className="adm-check"><input type="checkbox" checked={p.tags.includes(t)} onChange={(e) => up('tags', e.target.checked ? [...p.tags, t] : p.tags.filter((x) => x !== t))} /> {l}</label>
            ))}
            <label className="adm-stack">Release date <small className="adm-muted">(sorts "Newest")</small><input className="adm-input" type="date" value={p.published_at} onChange={(e) => up('published_at', e.target.value)} /></label>
          </section>

          <section className="adm-card">
            <h2>Photos</h2>
            <p className="adm-muted adm-small">The first photo is the main one. White backgrounds look best.</p>
            <div className="adm-photos">
              {p.gallery.map((u, i) => (
                <figure key={u + i}>
                  <img src={u.includes('cdn.shopify.com') ? `${u}?width=300` : u} alt="" />
                  <figcaption>
                    <button disabled={!i} onClick={() => move(i, -1)} aria-label="Move left">←</button>
                    <button disabled={i === p.gallery.length - 1} onClick={() => move(i, 1)} aria-label="Move right">→</button>
                    <button className="adm-danger" onClick={() => up('gallery', p.gallery.filter((_, j) => j !== i))} aria-label="Remove">✕</button>
                  </figcaption>
                </figure>
              ))}
            </div>
            <input ref={file} type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple hidden onChange={(e) => { onFiles(e.target.files); e.target.value = '' }} />
            <button className="adm-btn adm-block" onClick={() => file.current.click()} disabled={uploading > 0}>{uploading ? `Uploading ${uploading}…` : 'Upload photos'}</button>
            <div className="adm-row">
              <input className="adm-input" value={imgUrl} onChange={(e) => setImgUrl(e.target.value)} placeholder="…or paste an image link" />
              <button className="adm-btn adm-btn--sm" onClick={addUrl}>Add</button>
            </div>
          </section>

          {!isNew && (
            <section className="adm-card">
              <h2>Danger zone</h2>
              <p className="adm-muted adm-small">Hiding keeps the product (and its order history) but takes it off the store. Deleting removes it for good.</p>
              <button className="adm-btn adm-btn--danger adm-block" onClick={remove}>Delete product</button>
            </section>
          )}
        </div>
      </div>
    </>
  )
}
