import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { db, day, downloadCsv, inr, PAID, payLabel, run, tone, when } from './lib'

async function all(table, cols) {
  const out = []
  for (let from = 0; ; from += 1000) {
    const page = await run(db.from(table).select(cols).range(from, from + 999))
    out.push(...page)
    if (page.length < 1000) break
  }
  return out
}

export default function Customers() {
  const [people, setPeople] = useState(null)
  const [orders, setOrders] = useState([])
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(null)
  const [err, setErr] = useState('')

  useEffect(() => {
    Promise.all([all('profiles', 'id,email,full_name,phone,shoe_size,created_at,last_seen_at'), all('orders', 'id,user_id,email,total,amount_paid,payment_status,status,created_at')])
      .then(([p, o]) => { setPeople(p.sort((a, b) => (b.created_at > a.created_at ? 1 : -1))); setOrders(o) })
      .catch((e) => setErr(e.message))
  }, [])

  // Accounts plus guest buyers (orders without an account), keyed by email.
  const list = useMemo(() => {
    if (!people) return []
    const byEmail = new Map()
    const byId = new Map()
    for (const p of people) {
      const c = { ...p, account: true, orders: [] }
      byId.set(p.id, c)
      if (p.email) byEmail.set(p.email.toLowerCase(), c)
    }
    for (const o of orders) {
      const key = o.email.toLowerCase()
      const acc = byId.get(o.user_id) || byEmail.get(key)
      if (acc) acc.orders.push(o)
      else byEmail.set(key, { id: key, email: o.email, full_name: null, account: false, created_at: o.created_at, orders: [o] })
    }
    return [...new Set([...byId.values(), ...byEmail.values()])].map((c) => {
      const paid = c.orders.filter((o) => PAID.includes(o.payment_status))
      return { ...c, paidCount: paid.length, spent: paid.reduce((s, o) => s + o.amount_paid, 0) }
    })
  }, [people, orders])

  const shown = list.filter((c) => !q || `${c.email} ${c.full_name || ''} ${c.phone || ''}`.toLowerCase().includes(q.toLowerCase()))

  if (err) return <p className="adm-error">{err}</p>
  if (!people) return <div className="adm-loading"><span className="spinner" /></div>
  return (
    <>
      <header className="adm-head">
        <h1>Customers <small>{list.length}</small></h1>
        <button className="adm-btn" onClick={() => downloadCsv('customers', shown.map((c) => ({ email: c.email, name: c.full_name, phone: c.phone, account: c.account ? 'yes' : 'guest', joined: c.created_at, paid_orders: c.paidCount, spent: c.spent })))}>Export CSV</button>
      </header>
      <div className="adm-filters"><input className="adm-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email or phone" /></div>
      <section className="adm-card adm-card--flush">
        <table className="adm-table adm-table--click">
          <thead><tr><th>Customer</th><th>Phone</th><th>Type</th><th>Joined</th><th>Last seen</th><th>Paid orders</th><th>Spent</th></tr></thead>
          <tbody>
            {shown.slice(0, 300).map((c) => (
              <tr key={c.id} onClick={() => setOpen(c)}>
                <td><b>{c.full_name || '—'}</b><br /><small className="adm-muted">{c.email}</small></td>
                <td>{c.phone || '—'}</td>
                <td><span className={`pill pill--${c.account ? 'info' : 'mute'}`}>{c.account ? 'Account' : 'Guest'}</span></td>
                <td>{day(c.created_at)}</td>
                <td>{c.last_seen_at ? day(c.last_seen_at) : '—'}</td>
                <td>{c.paidCount}</td>
                <td>{inr(c.spent)}</td>
              </tr>
            ))}
            {!shown.length && <tr><td colSpan={7} className="adm-empty">No customers match.</td></tr>}
          </tbody>
        </table>
      </section>
      {shown.length > 300 && <p className="adm-muted adm-small">Showing 300 of {shown.length}. Search to narrow down, or export CSV for all.</p>}
      {open && <CustomerPanel c={open} onClose={() => setOpen(null)} />}
    </>
  )
}

function CustomerPanel({ c, onClose }) {
  const [addresses, setAddresses] = useState(null)
  useEffect(() => {
    if (!c.account) return setAddresses([])
    run(db.from('addresses').select('*').eq('user_id', c.id)).then(setAddresses).catch(() => setAddresses([]))
  }, [c])
  return (
    <div className="adm-drawer-bg" onClick={onClose}>
      <aside className="adm-drawer" onClick={(e) => e.stopPropagation()}>
        <button className="adm-x" onClick={onClose} aria-label="Close">×</button>
        <h2>{c.full_name || c.email}</h2>
        <p><a href={`mailto:${c.email}`}>{c.email}</a>{c.phone && <> · <a href={`tel:${c.phone}`}>{c.phone}</a></>}</p>
        <p className="adm-muted">{c.account ? `Account since ${day(c.created_at)}` : 'Guest checkout (no account)'}{c.shoe_size && ` · UK ${c.shoe_size}`}</p>
        <h3>Orders</h3>
        {c.orders.sort((a, b) => (b.created_at > a.created_at ? 1 : -1)).map((o) => (
          <Link key={o.id} to={`/admin/orders?id=${o.id}`} className="adm-line">
            <span><b>#{o.id}</b><br /><small className="adm-muted">{when(o.created_at)}</small></span>
            <span className="adm-right">{inr(o.total)}<br /><span className={`pill pill--${tone(o.payment_status)}`}>{payLabel(o.payment_status)}</span> <span className={`pill pill--${tone(o.status)}`}>{o.status}</span></span>
          </Link>
        ))}
        {!c.orders.length && <p className="adm-muted">No orders yet.</p>}
        {c.account && (
          <>
            <h3>Saved addresses</h3>
            {addresses === null ? <span className="spinner" /> : addresses.length ? addresses.map((a) => (
              <p key={a.id}><b>{a.label}</b>{a.is_default && ' (default)'}<br />{a.line1}{a.line2 && `, ${a.line2}`}, {a.city}{a.state && `, ${a.state}`} {a.pin}</p>
            )) : <p className="adm-muted">None saved.</p>}
          </>
        )}
      </aside>
    </div>
  )
}
