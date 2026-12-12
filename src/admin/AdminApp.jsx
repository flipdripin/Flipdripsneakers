import { useEffect, useState } from 'react'
import { Link, NavLink, Route, Routes } from 'react-router-dom'
import { useStore } from '../context/StoreContext'
import { db } from './lib'
import Dashboard from './Dashboard'
import Orders from './Orders'
import Products from './Products'
import ProductEdit from './ProductEdit'
import Promos from './Promos'
import Customers from './Customers'
import Messages from './Messages'
import Settings from './Settings'
import './admin.css'

const NAV = [
  ['/admin', 'Dashboard', true],
  ['/admin/orders', 'Orders'],
  ['/admin/products', 'Products'],
  ['/admin/promos', 'Promo codes'],
  ['/admin/customers', 'Customers'],
  ['/admin/messages', 'Messages'],
  ['/admin/settings', 'Settings'],
]

export default function AdminApp() {
  const { user, authReady, signOut } = useStore()
  const [state, setState] = useState('checking') // checking | out | denied | setup | ok
  const [menu, setMenu] = useState(false)

  useEffect(() => {
    document.title = 'FlipDrip Admin'
    if (!db) return setState('setup')
    if (!authReady) return
    if (!user.loggedIn) return setState('out')
    setState('checking')
    db.rpc('is_admin').then(({ data, error }) => setState(error ? (/is_admin/.test(error.message) ? 'setup' : 'denied') : data ? 'ok' : 'denied'))
  }, [authReady, user.loggedIn, user.email])

  if (state !== 'ok') return <Gate state={state} email={user.email} signOut={signOut} />

  return (
    <div className="adm">
      <aside className={`adm-side ${menu ? 'adm-side--open' : ''}`}>
        <Link to="/admin" className="adm-brand"><img src="/flipdrip-logo.png" alt="FlipDrip" /> <span>Admin</span></Link>
        <nav onClick={() => setMenu(false)}>
          {NAV.map(([to, label, end]) => <NavLink key={to} to={to} end={end}>{label}</NavLink>)}
        </nav>
        <div className="adm-side-foot">
          <a href="/" target="_blank" rel="noreferrer">View store ↗</a>
          <small title={user.email}>{user.email}</small>
          <button className="adm-link" onClick={signOut}>Sign out</button>
        </div>
      </aside>
      <button className="adm-burger" onClick={() => setMenu((m) => !m)} aria-label="Menu">☰</button>
      <main className="adm-main">
        <Routes>
          <Route path="/admin" element={<Dashboard />} />
          <Route path="/admin/orders" element={<Orders />} />
          <Route path="/admin/products" element={<Products />} />
          <Route path="/admin/products/:id" element={<ProductEdit />} />
          <Route path="/admin/promos" element={<Promos />} />
          <Route path="/admin/customers" element={<Customers />} />
          <Route path="/admin/messages" element={<Messages />} />
          <Route path="/admin/settings" element={<Settings />} />
          <Route path="*" element={<p className="adm-empty">Page not found. <Link to="/admin">Back to dashboard</Link></p>} />
        </Routes>
      </main>
    </div>
  )
}

function Gate({ state, email, signOut }) {
  return (
    <div className="adm-gate">
      <div className="adm-card adm-gate-card">
        <img src="/flipdrip-logo.png" alt="FlipDrip" height="56" />
        <h1>Admin</h1>
        {state === 'checking' && <span className="spinner" />}
        {state === 'out' && (
          <>
            <p>Sign in with the store owner's account to continue.</p>
            <Link className="adm-btn adm-btn--dark" to="/login?next=/admin">Sign in</Link>
          </>
        )}
        {state === 'denied' && (
          <>
            <p>{email} is not an admin of this store.</p>
            <p className="adm-muted">An existing admin can add you under Settings → Admins.</p>
            <button className="adm-btn" onClick={signOut}>Sign out</button>
          </>
        )}
        {state === 'setup' && (
          <>
            <p>The admin portal isn't set up in the database yet.</p>
            <p className="adm-muted">Run <code>supabase/admin.sql</code> in Supabase → SQL Editor, then <code>npm run admin:add -- your@email</code>.</p>
          </>
        )}
        <Link to="/" className="adm-link">← Back to the store</Link>
      </div>
    </div>
  )
}
