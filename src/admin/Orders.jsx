import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useStore } from '../context/StoreContext'
import { db, downloadCsv, inr, ORDER_STATUSES, PAY_STATUSES, payLabel, run, safeTerm, tone, when } from './lib'

const PAGE = 50

export default function Orders() {
  const [params, setParams] = useSearchParams()
  const status = params.get('status') || ''
  const pay = params.get('pay') || ''
  const openId = params.get('id')
  const [q, setQ] = useState(params.get('q') || '')
  const [rows, setRows] = useState([])
  const [count, setCount] = useState(0)
  const [busy, setBusy] = useState(true)
  const [err, setErr] = useState('')

  const set = (k, v) => { const p = new URLSearchParams(params); v ? p.set(k, v) : p.delete(k); setParams(p, { replace: true }) }

  const load = useCallback(async (from = 0) => {
    setBusy(true); setErr('')
    try {
      let query = db.from('orders').select('*', { count: 'exact' }).order('created_at', { ascending: false }).range(from, from + PAGE - 1)
      if (status) query = query.eq('status', status)
      if (pay) query = query.eq('payment_status', pay)
      const term = safeTerm(params.get('q') || '')
      if (term) query = query.or(`id.ilike.*${term}*,email.ilike.*${term}*,phone.ilike.*${term}*`)
      const { data, count } = await run(query)
      setRows((r) => (from ? [...r, ...data] : data)); setCount(count)
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }, [status, pay, params])

  useEffect(() => { load(0) }, [load])

  const saved = (o) => setRows((r) => r.map((x) => (x.id === o.id ? { ...x, ...o } : x)))

  return (
    <>
      <header className="adm-head">
        <h1>Orders <small>{count}</small></h1>
        <button className="adm-btn" onClick={() => downloadCsv('orders', rows.map(({ ship_to, ...o }) => ({ ...o, name: ship_to?.name, address: [ship_to?.line1, ship_to?.line2, ship_to?.city, ship_to?.state, ship_to?.pin].filter(Boolean).join(', ') })))}>Export CSV</button>
      </header>
      <div className="adm-filters">
        <form onSubmit={(e) => { e.preventDefault(); set('q', q.trim()) }}>
          <input className="adm-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search order #, email or phone" />
        </form>
        <select className="adm-input" value={status} onChange={(e) => set('status', e.target.value)}>
          <option value="">All statuses</option>
          {ORDER_STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
        <select className="adm-input" value={pay} onChange={(e) => set('pay', e.target.value)}>
          <option value="">All payments</option>
          {PAY_STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>
      {err && <p className="adm-error">{err}</p>}
      <section className="adm-card adm-card--flush">
        <table className="adm-table adm-table--click">
          <thead><tr><th>Order</th><th>Customer</th><th>Placed</th><th>Method</th><th>Total</th><th>Paid</th><th>Payment</th><th>Status</th></tr></thead>
          <tbody>
            {rows.map((o) => (
              <tr key={o.id} onClick={() => set('id', o.id)} className={o.id === openId ? 'is-on' : ''}>
                <td><b>#{o.id}</b></td>
                <td>{o.ship_to?.name || '—'}<br /><small className="adm-muted">{o.email}</small></td>
                <td>{when(o.created_at)}</td>
                <td>{/cash/i.test(o.payment_method) ? 'Partial COD' : 'Online'}</td>
                <td>{inr(o.total)}</td>
                <td>{inr(o.amount_paid)}</td>
                <td><span className={`pill pill--${tone(o.payment_status)}`}>{payLabel(o.payment_status)}</span></td>
                <td><span className={`pill pill--${tone(o.status)}`}>{o.status}</span></td>
              </tr>
            ))}
            {!busy && !rows.length && <tr><td colSpan={8} className="adm-empty">No orders match.</td></tr>}
          </tbody>
        </table>
      </section>
      {busy ? <div className="adm-loading"><span className="spinner" /></div>
        : rows.length < count && <button className="adm-btn adm-more" onClick={() => load(rows.length)}>Load more ({count - rows.length} left)</button>}
      {openId && <OrderPanel id={openId} onClose={() => set('id', '')} onSaved={saved} />}
    </>
  )
}

function OrderPanel({ id, onClose, onSaved }) {
  const { toast } = useStore()
  const [o, setO] = useState(null)
  const [f, setF] = useState(null)
  const [err, setErr] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setO(null); setErr('')
    run(db.from('orders').select('*, order_items(*)').eq('id', id).maybeSingle())
      .then((d) => {
        if (!d) return setErr('Order not found')
        setO(d)
        setF({ status: d.status, payment_status: d.payment_status, amount_paid: d.amount_paid, courier: d.courier || '', tracking_number: d.tracking_number || '', admin_note: d.admin_note || '' })
      })
      .catch((e) => setErr(e.message))
  }, [id])

  const save = async () => {
    setSaving(true)
    try {
      const patch = { ...f, amount_paid: Math.max(0, Math.round(Number(f.amount_paid) || 0)), courier: f.courier.trim() || null, tracking_number: f.tracking_number.trim() || null, admin_note: f.admin_note.trim() || null }
      const d = await run(db.from('orders').update(patch).eq('id', id).select().single())
      setO((x) => ({ ...x, ...d })); onSaved(d); toast('Order updated')
    } catch (e) { toast(e.message, 'err') } finally { setSaving(false) }
  }

  const s = o?.ship_to || {}
  // Money still owed: only for orders that are going ahead and were (part-)paid.
  const due = o && o.status !== 'Cancelled' && ['paid', 'advance_paid'].includes(o.payment_status) ? o.total - o.amount_paid : 0
  return (
    <div className="adm-drawer-bg" onClick={onClose}>
      <aside className="adm-drawer" onClick={(e) => e.stopPropagation()}>
        <button className="adm-x" onClick={onClose} aria-label="Close">×</button>
        {err && <p className="adm-error">{err}</p>}
        {!o && !err && <div className="adm-loading"><span className="spinner" /></div>}
        {o && f && (
          <>
            <h2>Order #{o.id}</h2>
            <p className="adm-muted">{when(o.created_at)} · {o.payment_method}</p>

            <h3>Items</h3>
            {o.order_items.map((it) => (
              <div key={it.id} className="adm-line">
                <span><Link to={`/admin/products/${it.product_id}`}>{it.name}</Link><br /><small className="adm-muted">{it.size} × {it.qty}</small></span>
                <b>{inr(it.unit_price * it.qty)}</b>
              </div>
            ))}
            <div className="adm-sum">
              <span>Subtotal</span><span>{inr(o.subtotal)}</span>
              {o.discount > 0 && <><span>Discount {o.promo_code && `(${o.promo_code})`}</span><span>−{inr(o.discount)}</span></>}
              <span>Shipping</span><span>{o.shipping ? inr(o.shipping) : 'Free'}</span>
              <b>Total</b><b>{inr(o.total)}</b>
              <span>Paid</span><span>{inr(o.amount_paid)}</span>
              {due > 0 && <><b className="adm-warn">Still to collect</b><b className="adm-warn">{inr(due)}</b></>}
            </div>

            <h3>Ship to</h3>
            <p>{s.name}<br />{s.line1}{s.line2 && <>, {s.line2}</>}<br />{s.city}{s.state && `, ${s.state}`} {s.pin}<br />
              <a href={`tel:${s.phone || o.phone}`}>{s.phone || o.phone}</a> · <a href={`mailto:${o.email}`}>{o.email}</a></p>

            {(o.razorpay_payment_id || o.razorpay_order_id) && (
              <>
                <h3>Razorpay</h3>
                <p className="adm-mono">{o.razorpay_payment_id || '—'}<br /><small className="adm-muted">{o.razorpay_order_id}{o.paid_at && ` · paid ${when(o.paid_at)}`}</small></p>
              </>
            )}

            <h3>Update</h3>
            <div className="adm-form">
              <label>Order status<select className="adm-input" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>{ORDER_STATUSES.map((x) => <option key={x}>{x}</option>)}</select></label>
              <label>Payment<select className="adm-input" value={f.payment_status} onChange={(e) => setF({ ...f, payment_status: e.target.value })}>{PAY_STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
              <label>Amount received (₹)<input className="adm-input" type="number" min="0" value={f.amount_paid} onChange={(e) => setF({ ...f, amount_paid: e.target.value })} /></label>
              <label>Courier<input className="adm-input" value={f.courier} onChange={(e) => setF({ ...f, courier: e.target.value })} placeholder="Delhivery, Blue Dart…" /></label>
              <label className="adm-span2">Tracking number<input className="adm-input" value={f.tracking_number} onChange={(e) => setF({ ...f, tracking_number: e.target.value })} /></label>
              <label className="adm-span2">Private note<textarea className="adm-input" rows={3} value={f.admin_note} onChange={(e) => setF({ ...f, admin_note: e.target.value })} placeholder="Only admins see this" /></label>
            </div>
            {due > 0 && f.payment_status === 'advance_paid' && (
              <button className="adm-link" onClick={() => setF({ ...f, amount_paid: o.total, payment_status: 'paid', status: 'Delivered' })}>Mark delivered and COD balance collected</button>
            )}
            <p className="adm-muted adm-small">Refunds go through the Razorpay dashboard; set Payment to "Refunded" here afterwards.</p>
            <button className="adm-btn adm-btn--dark adm-block" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button>
          </>
        )}
      </aside>
    </div>
  )
}
