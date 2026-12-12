import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { db, inr, PAID, payLabel, run, tone, when } from './lib'

export default function Dashboard() {
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')

  useEffect(() => {
    ;(async () => {
      const orders = []
      for (let from = 0; ; from += 1000) {
        const page = await run(db.from('orders').select('id,email,total,amount_paid,payment_status,status,created_at').order('created_at', { ascending: false }).range(from, from + 999))
        orders.push(...page)
        if (page.length < 1000) break
      }
      const head = (q) => run(q).then((r) => r.count)
      const [active, hidden, customers, messages] = await Promise.all([
        head(db.from('products').select('id', { count: 'exact', head: true }).eq('active', true)),
        head(db.from('products').select('id', { count: 'exact', head: true }).eq('active', false)),
        head(db.from('profiles').select('id', { count: 'exact', head: true })),
        head(db.from('support_messages').select('id', { count: 'exact', head: true })),
      ])
      const paid = orders.filter((o) => PAID.includes(o.payment_status) && o.status !== 'Cancelled')
      const since = (days) => Date.now() - days * 864e5
      const sum = (list, from) => list.filter((o) => new Date(o.created_at) >= from).reduce((s, o) => s + o.amount_paid, 0)
      const today = new Date(); today.setHours(0, 0, 0, 0)
      setD({
        revenue: { today: sum(paid, today), week: sum(paid, since(7)), month: sum(paid, since(30)), all: sum(paid, 0) },
        paidCount: paid.length,
        toShip: paid.filter((o) => ['Placed', 'Legit check'].includes(o.status)).length,
        awaiting: orders.filter((o) => o.status === 'Awaiting payment').length,
        codDue: paid.filter((o) => o.payment_status === 'advance_paid' && o.status !== 'Delivered').reduce((s, o) => s + (o.total - o.amount_paid), 0),
        recent: orders.slice(0, 10),
        active, hidden, customers, messages,
      })
    })().catch((e) => setErr(e.message))
  }, [])

  if (err) return <p className="adm-error">{err}</p>
  if (!d) return <div className="adm-loading"><span className="spinner" /></div>
  return (
    <>
      <header className="adm-head"><h1>Dashboard</h1></header>
      <div className="adm-stats">
        <Stat label="Revenue today" value={inr(d.revenue.today)} />
        <Stat label="Last 7 days" value={inr(d.revenue.week)} />
        <Stat label="Last 30 days" value={inr(d.revenue.month)} />
        <Stat label="All time" value={inr(d.revenue.all)} sub={`${d.paidCount} paid orders`} />
      </div>
      <div className="adm-stats">
        <Stat label="To ship" value={d.toShip} sub="paid, not shipped yet" to="/admin/orders?status=Placed" warn={d.toShip > 0} />
        <Stat label="COD still to collect" value={inr(d.codDue)} />
        <Stat label="Awaiting payment" value={d.awaiting} sub="checkout started, not paid" to="/admin/orders?status=Awaiting%20payment" />
        <Stat label="Products live" value={d.active} sub={`${d.hidden} hidden`} to="/admin/products" />
        <Stat label="Customers" value={d.customers} to="/admin/customers" />
        <Stat label="Messages" value={d.messages} to="/admin/messages" />
      </div>
      <section className="adm-card">
        <div className="adm-card-head"><h2>Latest orders</h2><Link to="/admin/orders">All orders →</Link></div>
        <table className="adm-table">
          <thead><tr><th>Order</th><th>Customer</th><th>Placed</th><th>Total</th><th>Payment</th><th>Status</th></tr></thead>
          <tbody>
            {d.recent.map((o) => (
              <tr key={o.id}>
                <td><Link to={`/admin/orders?id=${o.id}`}><b>#{o.id}</b></Link></td>
                <td>{o.email}</td>
                <td>{when(o.created_at)}</td>
                <td>{inr(o.total)}</td>
                <td><span className={`pill pill--${tone(o.payment_status)}`}>{payLabel(o.payment_status)}</span></td>
                <td><span className={`pill pill--${tone(o.status)}`}>{o.status}</span></td>
              </tr>
            ))}
            {!d.recent.length && <tr><td colSpan={6} className="adm-empty">No orders yet.</td></tr>}
          </tbody>
        </table>
      </section>
    </>
  )
}

function Stat({ label, value, sub, to, warn }) {
  const body = (
    <>
      <small>{label}</small>
      <strong className={warn ? 'adm-warn' : ''}>{value}</strong>
      {sub && <span>{sub}</span>}
    </>
  )
  return to ? <Link className="adm-stat" to={to}>{body}</Link> : <div className="adm-stat">{body}</div>
}
