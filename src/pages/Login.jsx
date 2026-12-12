import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useStore } from '../context/StoreContext'
import { PRODUCTS } from '../data/products'
import Img from '../components/Img'

// Supabase error messages → friendlier copy.
const friendly = (msg = '') => {
  if (/invalid login credentials/i.test(msg)) return 'Wrong email or password.'
  if (/email not confirmed/i.test(msg)) return 'Please confirm your email first. Check your inbox for the link.'
  if (/already registered|already been registered/i.test(msg)) return 'An account with this email already exists. Sign in instead.'
  if (/rate limit|too many/i.test(msg)) return 'Too many attempts. Please wait a minute and try again.'
  return msg || 'Something went wrong. Please try again.'
}

// Side panel: four random in-stock sneakers from four different brands, new on every visit
// and never the same pairs as the last visit.
const POOL = PRODUCTS.filter((p) => p.inStock && p.image && p.category !== 'Slides' && !/boot|mule|clog|slide|sandal|\((ps|td|gs)\)|kids|toddler/i.test(p.name))
function pickFour() {
  let last = []
  try { last = JSON.parse(sessionStorage.getItem('fd.authPicks') || '[]') } catch { /* ignore */ }
  const pool = POOL.filter((p) => !last.includes(p.id))
  const brands = new Set()
  const out = []
  for (let tries = 0; out.length < 4 && tries < 400; tries++) {
    const p = pool[Math.floor(Math.random() * pool.length)]
    if (p && !brands.has(p.brand)) { brands.add(p.brand); out.push(p) }
  }
  try { sessionStorage.setItem('fd.authPicks', JSON.stringify(out.map((p) => p.id))) } catch { /* ignore */ }
  return out
}

export default function Login() {
  const [PICKS] = useState(pickFour)
  const [mode, setMode] = useState('in') // in | up | reset
  const [f, setF] = useState({ name: '', email: '', password: '' })
  const [err, setErr] = useState('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)
  const { user, signIn, signUp, resetPassword, resendConfirmation, toast, cloud } = useStore()
  const [needsConfirm, setNeedsConfirm] = useState(false)
  // Arrived from an expired/used confirmation link?
  useEffect(() => {
    const code = sessionStorage.getItem('fd.authError')
    if (!code) return
    sessionStorage.removeItem('fd.authError')
    setErr(code === 'otp_expired'
      ? 'That confirmation link has expired or was already used. Enter your email below and resend a fresh one.'
      : 'That link didn’t work. Please try again.')
    setNeedsConfirm(true)
  }, [])
  const resend = async () => {
    if (!/^\S+@\S+\.\S+$/.test(f.email)) return setErr('Enter your email above, then tap resend.')
    setBusy(true)
    try {
      await resendConfirmation(f.email.trim())
      setErr('')
      setInfo(`Fresh confirmation link sent to ${f.email}. Use the newest email: older links stop working.`)
    } catch (ex) {
      setErr(friendly(ex.message))
    } finally {
      setBusy(false)
    }
  }
  const navigate = useNavigate()

  // ?next=/admin sends you back where you came from (same-site paths only).
  const next = new URLSearchParams(window.location.search).get('next')
  const dest = next && /^\/(?!\/)/.test(next) ? next : '/profile'
  useEffect(() => { if (user.loggedIn) navigate(dest, { replace: true }) }, [user.loggedIn, navigate, dest])

  const switchMode = (m) => { setMode(m); setErr(''); setInfo('') }

  const submit = async (e) => {
    e.preventDefault()
    setErr(''); setInfo('')
    if (!cloud) return setErr('Accounts are not connected yet (missing Supabase settings).')
    if (!/^\S+@\S+\.\S+$/.test(f.email)) return setErr('Enter a valid email')
    if (mode !== 'reset' && f.password.length < 6) return setErr('Password needs 6+ characters')
    if (mode === 'up' && !f.name.trim()) return setErr('Tell us your name')
    setBusy(true)
    try {
      if (mode === 'up') {
        const { needsConfirmation } = await signUp({ name: f.name.trim(), email: f.email.trim(), password: f.password })
        if (needsConfirmation) {
          setNeedsConfirm(true)
          setInfo(`Almost there! We sent a confirmation link to ${f.email}. Click it, then sign in.`)
          switchModeKeepInfo('in')
        } else toast('Welcome to FlipDrip 🎉')
      } else if (mode === 'reset') {
        await resetPassword(f.email.trim())
        setInfo(`If an account exists for ${f.email}, a reset link is on its way.`)
      } else {
        await signIn({ email: f.email.trim(), password: f.password })
        toast('Signed in')
      }
    } catch (ex) {
      if (/email not confirmed/i.test(ex.message)) setNeedsConfirm(true)
      setErr(friendly(ex.message))
    } finally {
      setBusy(false)
    }
  }
  const switchModeKeepInfo = (m) => { setMode(m); setErr('') }

  return (
    <div className="container auth">
      <div className="auth-art">
        <div className="auth-grid">
          {PICKS.map((p, i) => (
            <motion.div key={p.id} className="auth-tile" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.08 * i, ease: [0.22, 1, 0.36, 1] }}>
              <Img id={p.image} w={400} eager alt={p.name} />
            </motion.div>
          ))}
        </div>
        <h2 className="display">Join the vault.</h2>
        <p>Early access to drops, saved sizes, faster checkout and order tracking on every device.</p>
      </div>
      <form className="auth-form" onSubmit={submit}>
        {mode !== 'reset' ? (
          <div className="seg seg--wide">
            <button type="button" className={mode === 'in' ? 'on' : ''} onClick={() => switchMode('in')}>Sign in</button>
            <button type="button" className={mode === 'up' ? 'on' : ''} onClick={() => switchMode('up')}>Create account</button>
          </div>
        ) : (
          <h3>Reset your password</h3>
        )}
        <AnimatePresence initial={false}>
          {mode === 'up' && (
            <motion.label className="field" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
              <span>Full name</span><input autoComplete="name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
            </motion.label>
          )}
        </AnimatePresence>
        <label className="field"><span>Email</span><input type="email" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
        {mode !== 'reset' && (
          <label className="field"><span>Password</span><input type="password" autoComplete={mode === 'up' ? 'new-password' : 'current-password'} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></label>
        )}
        {err && <p className="err-text">{err}</p>}
        {info && <p className="ok-text">{info}</p>}
        <button className="btn btn--dark btn--block" disabled={busy}>
          {busy ? 'Please wait…' : mode === 'in' ? 'Sign in' : mode === 'up' ? 'Create account' : 'Send reset link'}
        </button>
        {needsConfirm && mode !== 'reset' && <button type="button" className="btn btn--outline btn--block" onClick={resend} disabled={busy}>Resend confirmation email</button>}
        {mode === 'in' && <button type="button" className="link-btn" onClick={() => switchMode('reset')}>Forgot password?</button>}
        {mode === 'reset' && <button type="button" className="link-btn" onClick={() => switchMode('in')}>← Back to sign in</button>}
      </form>
    </div>
  )
}
