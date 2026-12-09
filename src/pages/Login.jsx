import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useStore } from '../context/StoreContext'
import { LIFESTYLE } from '../data/products'
import Img from '../components/Img'

export default function Login() {
  const [mode, setMode] = useState('in')
  const [f, setF] = useState({ name: '', email: '', password: '' })
  const [err, setErr] = useState('')
  const { user, setUser, toast } = useStore()
  const navigate = useNavigate()
  const submit = (e) => {
    e.preventDefault()
    if (!/^\S+@\S+\.\S+$/.test(f.email)) return setErr('Enter a valid email')
    if (f.password.length < 6) return setErr('Password needs 6+ characters')
    if (mode === 'up' && !f.name.trim()) return setErr('Tell us your name')
    const name = mode === 'up' ? f.name : user.name === 'Guest Sneakerhead' ? f.email.split('@')[0] : user.name
    setUser({ ...user, name, email: f.email, loggedIn: true })
    toast(mode === 'up' ? 'Welcome to the vault 🎉' : 'Signed in')
    navigate('/profile')
  }
  return (
    <div className="container auth">
      <div className="auth-art">
        <motion.div className="auth-photo" initial={{ scale: 1.1, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}>
          <Img id={LIFESTYLE.wall} w={900} h={700} eager alt="Sneaker wall" />
        </motion.div>
        <h2 className="display">Join the vault.</h2>
        <p>Early access to drops, saved sizes, faster checkout and order tracking.</p>
      </div>
      <form className="auth-form" onSubmit={submit}>
        <div className="seg seg--wide">
          <button type="button" className={mode === 'in' ? 'on' : ''} onClick={() => { setMode('in'); setErr('') }}>Sign in</button>
          <button type="button" className={mode === 'up' ? 'on' : ''} onClick={() => { setMode('up'); setErr('') }}>Create account</button>
        </div>
        <AnimatePresence initial={false}>
          {mode === 'up' && (
            <motion.label className="field" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
              <span>Full name</span><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
            </motion.label>
          )}
        </AnimatePresence>
        <label className="field"><span>Email</span><input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
        <label className="field"><span>Password</span><input type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></label>
        {err && <p className="err-text">{err}</p>}
        <button className="btn btn--dark btn--block">{mode === 'in' ? 'Sign in' : 'Create account'}</button>
        <small className="muted">Demo only: any email and a 6+ character password works. Nothing leaves your browser.</small>
      </form>
    </div>
  )
}
