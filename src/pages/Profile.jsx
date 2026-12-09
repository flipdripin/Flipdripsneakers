import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useStore } from '../context/StoreContext'
import { SIZES, findById, formatINR } from '../data/products'
import Img from '../components/Img'
import ProductCard from '../components/ProductCard'
import { Box, Gear, Heart, Logout, Pin, User, Trash, Plus } from '../components/Icons'

const TABS = [
  ['overview', 'Overview', User],
  ['orders', 'Orders', Box],
  ['wishlist', 'Wishlist', Heart],
  ['addresses', 'Addresses', Pin],
  ['settings', 'Settings', Gear],
]
const STATUS = ['Placed', 'Legit check', 'Shipped', 'Delivered']

export default function Profile() {
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') || 'overview'
  const { user, setUser, orders, wishlist, toast } = useStore()
  const navigate = useNavigate()
  const initials = user.name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()
  const spent = orders.reduce((s, o) => s + o.total, 0)
  const tier = spent > 50000 ? 'Grail' : spent > 15000 ? 'Heat' : 'Rookie'

  const logout = () => {
    setUser({ ...user, loggedIn: false })
    toast('Signed out')
    navigate('/login')
  }

  return (
    <div className="container profile">
      <motion.div className="profile-hero" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <div className="avatar">{initials}</div>
        <div>
          <span className="eyebrow">{user.loggedIn ? 'Welcome back' : 'Guest profile'}</span>
          <h1 className="display">{user.name}</h1>
          <p className="muted">{user.email} · Member since {new Date(user.joined).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}</p>
        </div>
        <div className="tier">
          <small>Vault tier</small>
          <strong>{tier}</strong>
          <div className="progress progress--gold"><span style={{ width: `${Math.min(100, (spent / 50000) * 100)}%` }} /></div>
          <small>{spent >= 50000 ? 'Top tier unlocked' : `${formatINR(50000 - spent)} to Grail tier`}</small>
        </div>
        {!user.loggedIn && <Link to="/login" className="btn btn--dark">Sign in</Link>}
      </motion.div>

      <div className="profile-grid">
        <nav className="profile-tabs">
          {TABS.map(([k, l, Icon]) => (
            <button key={k} className={tab === k ? 'on' : ''} onClick={() => setParams({ tab: k })}>
              {tab === k && <motion.span layoutId="tab-pill" className="tab-pill" />}
              <Icon width={18} /> <span>{l}</span>
            </button>
          ))}
          <button onClick={logout}><Logout width={18} /> <span>Sign out</span></button>
        </nav>
        <AnimatePresence mode="wait">
          <motion.div key={tab} className="profile-panel" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.25 }}>
            {tab === 'overview' && (
              <>
                <div className="stat-cards">
                  <div><strong>{orders.length}</strong><small>Orders</small></div>
                  <div><strong>{wishlist.length}</strong><small>Wishlist</small></div>
                  <div><strong>UK {user.size}</strong><small>Saved size</small></div>
                  <div><strong>{formatINR(spent)}</strong><small>Total spent</small></div>
                </div>
                <h3>Latest order</h3>
                {orders[0] ? <OrderCard o={orders[0]} /> : <p className="muted">No orders yet. <Link to="/shop" className="link-btn">Find your next pair →</Link></p>}
                <h3>From your wishlist</h3>
                {wishlist.length ? (
                  <div className="grid grid--3">{wishlist.slice(0, 3).map((id) => findById(id)).filter(Boolean).map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}</div>
                ) : <p className="muted">Tap the ♥ on any pair to save it here.</p>}
              </>
            )}
            {tab === 'orders' && (
              <>
                <h3>Your orders</h3>
                {orders.length ? orders.map((o) => <OrderCard key={o.id} o={o} />) : <p className="muted">No orders yet.</p>}
              </>
            )}
            {tab === 'wishlist' && (
              <>
                <h3>Wishlist ({wishlist.length})</h3>
                {wishlist.length ? (
                  <div className="grid grid--3">{wishlist.map(findById).filter(Boolean).map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}</div>
                ) : <p className="muted">Nothing saved yet.</p>}
              </>
            )}
            {tab === 'addresses' && <Addresses />}
            {tab === 'settings' && <Settings />}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  )
}

function OrderCard({ o }) {
  // Demo: status advances with order age (minutes).
  const age = (Date.now() - new Date(o.date)) / 60000
  const stage = age > 30 ? 3 : age > 10 ? 2 : age > 2 ? 1 : 0
  return (
    <div className="order-card">
      <div className="row-between">
        <div><strong>#{o.id}</strong><small className="muted"> · {new Date(o.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</small></div>
        <span className="tag tag--dark">{STATUS[stage]}</span>
      </div>
      <div className="order-thumbs">
        {o.items.map((it, i) => {
          const p = findById(it.id)
          return p && <Link key={i} to={`/product/${p.slug}`} className="mini-thumb" title={p.name}><Img id={p.image} w={220} h={220} alt={p.name} /></Link>
        })}
      </div>
      <div className="track">
        {STATUS.map((s, i) => (
          <div key={s} className={`track-step ${i <= stage ? 'on' : ''}`}><span /><small>{s}</small></div>
        ))}
      </div>
      <div className="row-between"><small className="muted">{o.items.reduce((s, i) => s + i.qty, 0)} items · {o.payment}</small><strong>{formatINR(o.total)}</strong></div>
    </div>
  )
}

function Addresses() {
  const { user, setUser, toast } = useStore()
  const [adding, setAdding] = useState(false)
  const [f, setF] = useState({ label: 'Work', line1: '', line2: '', city: '', state: '', pin: '' })
  const save = (e) => {
    e.preventDefault()
    if (!f.line1 || !f.city || !/^\d{6}$/.test(f.pin)) return toast('Fill address, city and a 6-digit pincode', 'err')
    setUser({ ...user, addresses: [...user.addresses, { ...f, id: 'a' + Date.now(), default: !user.addresses.length }] })
    setAdding(false)
    setF({ label: 'Work', line1: '', line2: '', city: '', state: '', pin: '' })
    toast('Address saved')
  }
  const setDefault = (id) => setUser({ ...user, addresses: user.addresses.map((a) => ({ ...a, default: a.id === id })) })
  const remove = (id) => setUser({ ...user, addresses: user.addresses.filter((a) => a.id !== id) })
  return (
    <>
      <div className="row-between"><h3>Saved addresses</h3><button className="btn btn--outline btn--sm" onClick={() => setAdding(!adding)}><Plus width={14} /> Add new</button></div>
      <AnimatePresence>
        {adding && (
          <motion.form onSubmit={save} className="form-grid addr-form" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
            {[['label', 'Label'], ['pin', 'Pincode'], ['line1', 'Address line 1'], ['line2', 'Address line 2'], ['city', 'City'], ['state', 'State']].map(([k, l]) => (
              <label key={k} className="field"><span>{l}</span><input value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>
            ))}
            <button className="btn btn--dark">Save address</button>
          </motion.form>
        )}
      </AnimatePresence>
      <div className="addr-grid">
        {user.addresses.map((a) => (
          <motion.div layout key={a.id} className={`addr ${a.default ? 'addr--default' : ''}`}>
            <div className="row-between"><strong>{a.label}</strong>{a.default && <span className="tag tag--dark">Default</span>}</div>
            <p>{a.line1}{a.line2 && <>, {a.line2}</>}<br />{a.city}, {a.state} {a.pin}</p>
            <div className="cart-actions">
              {!a.default && <button className="link-btn" onClick={() => setDefault(a.id)}>Make default</button>}
              <button className="link-btn" onClick={() => remove(a.id)}><Trash width={14} /> Remove</button>
            </div>
          </motion.div>
        ))}
      </div>
    </>
  )
}

function Settings() {
  const { user, setUser, toast } = useStore()
  const [f, setF] = useState({ name: user.name, email: user.email, phone: user.phone, size: user.size })
  const [prefs, setPrefs] = useState({ drops: true, restock: true, sms: false })
  const save = (e) => {
    e.preventDefault()
    setUser({ ...user, ...f, size: Number(f.size) })
    toast('Profile updated')
  }
  return (
    <form onSubmit={save}>
      <h3>Personal details</h3>
      <div className="form-grid">
        <label className="field"><span>Full name</span><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
        <label className="field"><span>Email</span><input value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
        <label className="field"><span>Phone</span><input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
        <label className="field"><span>My sneaker size (UK)</span>
          <select value={f.size} onChange={(e) => setF({ ...f, size: e.target.value })}>{SIZES.map((s) => <option key={s}>{s}</option>)}</select>
        </label>
      </div>
      <h3>Notifications</h3>
      {[['drops', 'New drop alerts'], ['restock', 'Wishlist restock alerts'], ['sms', 'SMS updates']].map(([k, l]) => (
        <label key={k} className="toggle-row">
          <span>{l}</span>
          <button type="button" className={`toggle ${prefs[k] ? 'toggle--on' : ''}`} onClick={() => setPrefs({ ...prefs, [k]: !prefs[k] })}><motion.span layout /></button>
        </label>
      ))}
      <button className="btn btn--dark">Save changes</button>
    </form>
  )
}
