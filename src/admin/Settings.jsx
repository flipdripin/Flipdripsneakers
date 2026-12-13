import { useEffect, useState } from 'react'
import { useStore } from '../context/StoreContext'
import { db, day, run } from './lib'

export default function Settings() {
  const { toast, user } = useStore()
  const [s, setS] = useState(null)
  const [admins, setAdmins] = useState([])
  const [email, setEmail] = useState('')
  const [err, setErr] = useState('')
  const [saving, setSaving] = useState(false)

  const loadAdmins = () => run(db.from('admins').select('*').order('added_at')).then(setAdmins).catch((e) => setErr(e.message))
  useEffect(() => {
    run(db.from('settings').select('key,value'))
      .then((rows) => {
        const m = Object.fromEntries(rows.map((r) => [r.key, r.value]))
        setS({ announcements: Array.isArray(m.announcements) ? m.announcements : [], free_shipping_over: m.free_shipping_over ?? 5000, shipping_fee: m.shipping_fee ?? 199, sale_percent: m.sale_percent ?? 0 })
      })
      .catch((e) => setErr(e.message))
    loadAdmins()
  }, [])

  const save = async () => {
    const free = Math.round(Number(s.free_shipping_over)), fee = Math.round(Number(s.shipping_fee))
    if (!(free >= 0) || !(fee >= 0)) return toast('Shipping amounts must be 0 or more', 'err')
    const sale = Number(s.sale_percent || 0)
    if (!Number.isInteger(sale) || sale < 0 || sale > 90) return toast('Sale must be a whole number from 0 to 90', 'err')
    const ann = s.announcements.map((a) => a.trim()).filter(Boolean)
    setSaving(true)
    try {
      await run(db.from('settings').upsert([
        { key: 'announcements', value: ann, updated_at: new Date().toISOString() },
        { key: 'free_shipping_over', value: free, updated_at: new Date().toISOString() },
        { key: 'shipping_fee', value: fee, updated_at: new Date().toISOString() },
        { key: 'sale_percent', value: sale, updated_at: new Date().toISOString() },
      ]))
      setS({ ...s, announcements: ann, sale_percent: sale })
      toast('Settings saved. Live on the store within a minute')
    } catch (e) { toast(e.message, 'err') } finally { setSaving(false) }
  }

  const addAdmin = async (e) => {
    e.preventDefault()
    if (!/^\S+@\S+\.\S+$/.test(email)) return toast('Enter an email', 'err')
    try { await run(db.rpc('add_admin', { p_email: email })); toast(`${email} is now an admin`); setEmail(''); loadAdmins() } catch (ex) { toast(ex.message, 'err') }
  }
  const removeAdmin = async (a) => {
    if (!window.confirm(`Remove admin access for ${a.email}?`)) return
    try { await run(db.rpc('remove_admin', { p_user: a.user_id })); loadAdmins() } catch (ex) { toast(ex.message, 'err') }
  }

  if (err) return <p className="adm-error">{err}</p>
  if (!s) return <div className="adm-loading"><span className="spinner" /></div>
  const setAnn = (i, v) => setS({ ...s, announcements: s.announcements.map((a, j) => (j === i ? v : a)) })
  return (
    <>
      <header className="adm-head">
        <h1>Settings</h1>
        <button className="adm-btn adm-btn--dark" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save settings'}</button>
      </header>
      <div className="adm-grid">
        <section className="adm-card">
          <h2>Announcement bar</h2>
          <p className="adm-muted adm-small">The scrolling messages at the top of every page.</p>
          {s.announcements.map((a, i) => (
            <div className="adm-row" key={i}>
              <input className="adm-input" value={a} onChange={(e) => setAnn(i, e.target.value)} maxLength={80} />
              <button className="adm-link adm-danger" onClick={() => setS({ ...s, announcements: s.announcements.filter((_, j) => j !== i) })}>Remove</button>
            </div>
          ))}
          <button className="adm-btn adm-btn--sm" onClick={() => setS({ ...s, announcements: [...s.announcements, ''] })}>+ Add message</button>
        </section>
        <div>
          <section className="adm-card">
            <h2>Store-wide sale</h2>
            <p className="adm-muted adm-small">Take a % off every product at once. Each product keeps its own price in Products; the sale is applied on top, and the old price shows struck through.</p>
            <div className="adm-form">
              <label>Discount on all products (%)<input className="adm-input" type="number" min="0" max="90" step="1" value={s.sale_percent} onChange={(e) => setS({ ...s, sale_percent: e.target.value === '' ? '' : Number(e.target.value) })} /></label>
            </div>
            <div className="adm-row">
              {[0, 10, 15, 20, 30].map((v) => (
                <button key={v} type="button" className={`adm-btn adm-btn--sm ${Number(s.sale_percent) === v ? 'adm-btn--dark' : ''}`} onClick={() => setS({ ...s, sale_percent: v })}>{v ? `${v}% off` : 'No sale'}</button>
              ))}
            </div>
            <p className="adm-muted adm-small">
              {Number(s.sale_percent) > 0
                ? `Example: a ₹10,000 pair will sell for ₹${Math.round(10000 * (100 - Number(s.sale_percent)) / 100).toLocaleString('en-IN')}. Checkout charges the sale price. Promo codes still apply on top.`
                : 'No sale running. Products sell at their normal price.'}
            </p>
          </section>
          <section className="adm-card">
            <h2>Shipping</h2>
            <div className="adm-form">
              <label>Free shipping on orders over ₹<input className="adm-input" type="number" min="0" value={s.free_shipping_over} onChange={(e) => setS({ ...s, free_shipping_over: e.target.value })} /></label>
              <label>Shipping fee below that ₹<input className="adm-input" type="number" min="0" value={s.shipping_fee} onChange={(e) => setS({ ...s, shipping_fee: e.target.value })} /></label>
            </div>
            <p className="adm-muted adm-small">Checkout charges exactly these amounts.</p>
          </section>
          <section className="adm-card">
            <h2>Admins</h2>
            {admins.map((a) => (
              <div key={a.user_id} className="adm-line">
                <span>{a.email}<br /><small className="adm-muted">since {day(a.added_at)}</small></span>
                {a.email !== user.email ? <button className="adm-link adm-danger" onClick={() => removeAdmin(a)}>Remove</button> : <small className="adm-muted">you</small>}
              </div>
            ))}
            <form className="adm-row" onSubmit={addAdmin}>
              <input className="adm-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="their@email.com" />
              <button className="adm-btn adm-btn--sm">Add admin</button>
            </form>
            <p className="adm-muted adm-small">They need an account on the website first. Admins can change everything here, so only add people you trust.</p>
          </section>
        </div>
      </div>
    </>
  )
}
