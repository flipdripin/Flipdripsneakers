import { useEffect, useState } from 'react'
import { useStore } from '../context/StoreContext'
import { db, day, inr, PAID, run } from './lib'

const BLANK = { code: '', label: '', kind: 'percent', value: 10, max_discount: '', min_subtotal: 0, usage_limit: '', starts_at: '', ends_at: '', active: true }
const toDate = (d) => (d ? d.slice(0, 10) : '')

export default function Promos() {
  const { toast } = useStore()
  const [rows, setRows] = useState(null)
  const [uses, setUses] = useState({})
  const [f, setF] = useState(null) // the code being edited
  const [isNew, setIsNew] = useState(false)
  const [err, setErr] = useState('')

  const load = async () => {
    try {
      setRows(await run(db.from('promo_codes').select('*').order('created_at', { ascending: false })))
      const used = await run(db.from('orders').select('promo_code,discount').not('promo_code', 'is', null).in('payment_status', PAID))
      setUses(used.reduce((m, o) => ({ ...m, [o.promo_code]: { n: (m[o.promo_code]?.n || 0) + 1, off: (m[o.promo_code]?.off || 0) + o.discount } }), {}))
    } catch (e) { setErr(e.message) }
  }
  useEffect(() => { load() }, [])

  const edit = (r) => { setIsNew(!r); setF(r ? { ...r, max_discount: r.max_discount ?? '', usage_limit: r.usage_limit ?? '', starts_at: toDate(r.starts_at), ends_at: toDate(r.ends_at) } : BLANK) }

  const save = async (e) => {
    e.preventDefault()
    const code = f.code.trim().toUpperCase()
    if (!/^[A-Z0-9_-]{3,30}$/.test(code)) return toast('Code: 3–30 letters, numbers, - or _', 'err')
    const value = Math.round(Number(f.value))
    if (!(value > 0) || (f.kind === 'percent' && value > 90)) return toast(f.kind === 'percent' ? 'Percent must be 1–90' : 'Amount must be above ₹0', 'err')
    const row = {
      code, kind: f.kind, value, active: f.active,
      label: f.label.trim() || (f.kind === 'percent' ? `${value}% off your order` : `${inr(value)} off`) + (Number(f.min_subtotal) ? ` over ${inr(f.min_subtotal)}` : ''),
      max_discount: f.kind === 'percent' && Number(f.max_discount) > 0 ? Math.round(f.max_discount) : null,
      min_subtotal: Math.max(0, Math.round(Number(f.min_subtotal) || 0)),
      usage_limit: Number(f.usage_limit) > 0 ? Math.round(f.usage_limit) : null,
      starts_at: f.starts_at ? new Date(f.starts_at + 'T00:00:00').toISOString() : null,
      ends_at: f.ends_at ? new Date(f.ends_at + 'T23:59:59').toISOString() : null,
    }
    try {
      if (isNew) await run(db.from('promo_codes').insert(row))
      else await run(db.from('promo_codes').update(row).eq('code', f.code))
      toast(`Code ${code} saved`); setF(null); load()
    } catch (ex) { toast(/duplicate/i.test(ex.message) ? 'That code already exists' : ex.message, 'err') }
  }

  const remove = async (r) => {
    if (!window.confirm(`Delete code ${r.code}? Past orders keep their discount.`)) return
    try { await run(db.from('promo_codes').delete().eq('code', r.code)); toast('Code deleted'); load() } catch (e) { toast(e.message, 'err') }
  }

  const toggle = async (r) => {
    try { await run(db.from('promo_codes').update({ active: !r.active }).eq('code', r.code)); load() } catch (e) { toast(e.message, 'err') }
  }

  if (err) return <p className="adm-error">{err}</p>
  return (
    <>
      <header className="adm-head">
        <h1>Promo codes</h1>
        <button className="adm-btn adm-btn--dark" onClick={() => edit(null)}>+ New code</button>
      </header>
      <section className="adm-card adm-card--flush">
        <table className="adm-table">
          <thead><tr><th>Code</th><th>Discount</th><th>Rules</th><th>Used (paid)</th><th>Status</th><th /></tr></thead>
          <tbody>
            {(rows || []).map((r) => (
              <tr key={r.code}>
                <td><b className="adm-mono">{r.code}</b><br /><small className="adm-muted">{r.label}</small></td>
                <td>{r.kind === 'percent' ? `${r.value}%` : inr(r.value)}{r.max_discount && <small className="adm-muted"> (max {inr(r.max_discount)})</small>}</td>
                <td className="adm-small">
                  {r.min_subtotal > 0 && <>Min order {inr(r.min_subtotal)}<br /></>}
                  {r.usage_limit && <>Limit {r.usage_limit} orders<br /></>}
                  {(r.starts_at || r.ends_at) && <>{r.starts_at ? day(r.starts_at) : 'Now'} → {r.ends_at ? day(r.ends_at) : 'no end'}</>}
                  {!r.min_subtotal && !r.usage_limit && !r.starts_at && !r.ends_at && <span className="adm-muted">None</span>}
                </td>
                <td>{uses[r.code]?.n || 0}{uses[r.code] && <small className="adm-muted"> · {inr(uses[r.code].off)} off</small>}</td>
                <td><button onClick={() => toggle(r)} className={`pill pill--${r.active ? 'ok' : 'mute'}`}>{r.active ? 'Active' : 'Off'}</button></td>
                <td className="adm-actions"><button className="adm-btn adm-btn--sm" onClick={() => edit(r)}>Edit</button><button className="adm-btn adm-btn--sm adm-danger" onClick={() => remove(r)}>Delete</button></td>
              </tr>
            ))}
            {rows && !rows.length && <tr><td colSpan={6} className="adm-empty">No promo codes yet.</td></tr>}
          </tbody>
        </table>
        {!rows && <div className="adm-loading"><span className="spinner" /></div>}
      </section>

      {f && (
        <div className="adm-drawer-bg" onClick={() => setF(null)}>
          <form className="adm-drawer" onClick={(e) => e.stopPropagation()} onSubmit={save}>
            <button type="button" className="adm-x" onClick={() => setF(null)} aria-label="Close">×</button>
            <h2>{isNew ? 'New promo code' : `Edit ${f.code}`}</h2>
            <div className="adm-form">
              <label>Code<input className="adm-input adm-mono" value={f.code} disabled={!isNew} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} placeholder="DIWALI15" /></label>
              <label>Type<select className="adm-input" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}><option value="percent">Percent off</option><option value="flat">Fixed ₹ off</option></select></label>
              <label>{f.kind === 'percent' ? 'Percent' : 'Amount (₹)'}<input className="adm-input" type="number" min="1" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} /></label>
              {f.kind === 'percent'
                ? <label>Max discount ₹ <small>(optional)</small><input className="adm-input" type="number" min="0" value={f.max_discount} onChange={(e) => setF({ ...f, max_discount: e.target.value })} /></label>
                : <span />}
              <label>Minimum order ₹<input className="adm-input" type="number" min="0" value={f.min_subtotal} onChange={(e) => setF({ ...f, min_subtotal: e.target.value })} /></label>
              <label>Usage limit <small>(paid orders, optional)</small><input className="adm-input" type="number" min="0" value={f.usage_limit} onChange={(e) => setF({ ...f, usage_limit: e.target.value })} /></label>
              <label>Starts <small>(optional)</small><input className="adm-input" type="date" value={f.starts_at} onChange={(e) => setF({ ...f, starts_at: e.target.value })} /></label>
              <label>Ends <small>(optional)</small><input className="adm-input" type="date" value={f.ends_at} onChange={(e) => setF({ ...f, ends_at: e.target.value })} /></label>
              <label className="adm-span2">Shown to customers <small>(optional)</small><input className="adm-input" value={f.label} onChange={(e) => setF({ ...f, label: e.target.value })} placeholder="15% off for Diwali" /></label>
              <label className="adm-check adm-span2"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> Active</label>
            </div>
            <button className="adm-btn adm-btn--dark adm-block">Save code</button>
          </form>
        </div>
      )}
    </>
  )
}
