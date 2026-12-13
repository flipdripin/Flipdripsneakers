import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { findById, FREE_SHIPPING_OVER, mrpFor, priceFor, promoDiscount, SHIPPING_FEE, sizeLabel } from '../data/products'

// Used only if the database has no promo_codes table yet (before supabase/admin.sql is run).
const FALLBACK_PROMOS = {
  KICK10: { code: 'KICK10', label: '10% off your order', kind: 'percent', value: 10, min: 0 },
  VAULT500: { code: 'VAULT500', label: '₹500 off orders over ₹10,000', kind: 'flat', value: 500, min: 10000 },
}
import { supabase } from '../lib/supabase'
import { setTrackedUser, track } from '../lib/track'

const StoreContext = createContext(null)

function usePersisted(key, initial) {
  const [value, setValue] = useState(() => {
    try {
      const raw = localStorage.getItem(key)
      return raw ? JSON.parse(raw) : initial
    } catch {
      return initial
    }
  })
  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(value))
  }, [key, value])
  return [value, setValue]
}

const GUEST = { name: 'Guest Sneakerhead', email: '', phone: '', size: 9, addresses: [], prefs: { drops: true, restock: true, sms: false } }

// DB row → the shape the pages use.
const toAddress = (a) => ({ id: a.id, label: a.label, line1: a.line1, line2: a.line2 || '', city: a.city, state: a.state || '', pin: a.pin, default: a.is_default })
const toOrder = (o) => ({
  id: o.id,
  date: o.created_at,
  items: (o.order_items || []).map((i) => ({ id: i.product_id, name: i.name, size: sizeLabel(i.size), qty: i.qty, price: i.unit_price })),
  total: o.total,
  status: o.status,
  payment: o.payment_method,
  paymentStatus: o.payment_status,
  amountPaid: o.amount_paid,
  shipTo: o.ship_to,
})
const cartKey = (id, size) => `${id}-${size}`

export function StoreProvider({ children }) {
  const [cart, setCart] = usePersisted('kv.cart', [])
  const [wishlist, setWishlist] = usePersisted('kv.wishlist', [])
  const [guest, setGuest] = usePersisted('fd.guest', GUEST)
  const [guestOrders, setGuestOrders] = usePersisted('kv.orders', [])
  const [recent, setRecent] = usePersisted('kv.recent', [])
  // The checked promo code: { code, label, kind, value, max, min }.
  const [promoInfo, setPromoInfo] = usePersisted('kv.promoInfo', null)
  const promo = promoInfo?.code || null
  const setPromo = (v) => setPromoInfo(v)
  const [cartOpen, setCartOpen] = useState(false)
  const [toasts, setToasts] = useState([])

  const [session, setSession] = useState(null)
  const [authReady, setAuthReady] = useState(!supabase)
  const [profile, setProfile] = useState(null)
  const [addresses, setAddresses] = useState([])
  const [dbOrders, setDbOrders] = useState([])
  const uid = session?.user?.id || null
  const uidRef = useRef(null)
  uidRef.current = uid
  // Cart/wishlist changes made before the account has finished loading (the session restores a moment
  // after the page opens) are queued here and replayed on top of the account's copy, so they aren't lost.
  // The queue is also kept in localStorage, so a change made just before a reload isn't lost.
  const syncedRef = useRef(false)
  const pendingRef = useRef(null)
  if (pendingRef.current === null) {
    try { pendingRef.current = JSON.parse(localStorage.getItem('kv.pending') || '[]') } catch { pendingRef.current = [] }
  }
  const queueOp = (op) => {
    pendingRef.current.push(op)
    try { localStorage.setItem('kv.pending', JSON.stringify(pendingRef.current.slice(-50))) } catch { /* storage full or blocked */ }
  }
  const clearQueue = () => { pendingRef.current = []; localStorage.removeItem('kv.pending') }

  const toast = useCallback((msg, kind = 'ok') => {
    const id = Math.random().toString(36).slice(2)
    setToasts((t) => [...t, { id, msg, kind }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2600)
  }, [])

  const dbError = useCallback((error, what) => {
    if (!error) return false
    console.warn(`[FlipDrip] ${what}:`, error.message)
    return true
  }, [])

  // ── Auth session ──
  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setAuthReady(true) })
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  const loadOrders = useCallback(async (id) => {
    const { data, error } = await supabase.from('orders').select('*, order_items(*)').eq('user_id', id).order('created_at', { ascending: false })
    if (!dbError(error, 'load orders')) setDbOrders(data.filter((o) => o.status !== 'Awaiting payment').map(toOrder))
  }, [dbError])

  useEffect(() => {
    if (authReady && !uid) { syncedRef.current = true; clearQueue() }
  }, [authReady, uid])

  // ── Load the signed-in account, merging in what was done as a guest ──
  useEffect(() => {
    setTrackedUser(uid)
    if (!supabase || !uid) { setProfile(null); setAddresses([]); setDbOrders([]); return }
    syncedRef.current = false
    let cancelled = false
    ;(async () => {
      const [p, a, c, w] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', uid).single(),
        supabase.from('addresses').select('*').eq('user_id', uid).order('created_at'),
        supabase.from('cart_items').select('product_id, size, qty').eq('user_id', uid),
        supabase.from('wishlist_items').select('product_id').eq('user_id', uid).order('created_at'),
      ])
      if (cancelled) return
      if (!dbError(p.error, 'load profile')) setProfile(p.data)
      if (!dbError(a.error, 'load addresses')) setAddresses(a.data.map(toAddress))

      // This browser's copy belongs to this account already (not a guest bag): the account's copy wins,
      // so items removed on another device don't come back from a stale copy here.
      const ownCopy = localStorage.getItem('kv.owner') === uid
      const ops = pendingRef.current
      clearQueue()
      if (!dbError(c.error, 'load cart')) {
        const saved = c.data.map((r) => ({ key: cartKey(r.product_id, r.size), id: r.product_id, size: r.size, qty: r.qty }))
        const local = JSON.parse(localStorage.getItem('kv.cart') || '[]')
        const extra = ownCopy ? [] : local.filter((l) => findById(l.id) && !saved.some((s) => s.key === l.key))
        const lines = new Map([...saved, ...extra].map((l) => [l.key, l]))
        const touched = new Set()
        for (const o of ops) {
          if (o.t !== 'cart') continue
          const key = cartKey(o.id, o.size)
          touched.add(key)
          if (o.qty > 0) lines.set(key, { key, id: o.id, size: o.size, qty: o.qty }); else lines.delete(key)
        }
        setCart([...lines.values()].filter((l) => findById(l.id)))
        // Write guest lines and queued changes to the account.
        const up = [...lines.values()].filter((l) => findById(l.id) && (touched.has(l.key) || extra.some((x) => x.key === l.key)))
        if (up.length)
          supabase.from('cart_items').upsert(up.map((l) => ({ user_id: uid, product_id: l.id, size: l.size, qty: l.qty, updated_at: new Date().toISOString() })))
            .then(({ error }) => dbError(error, 'merge cart'))
        for (const key of touched) {
          if (lines.has(key)) continue
          const o = ops.find((x) => x.t === 'cart' && cartKey(x.id, x.size) === key)
          supabase.from('cart_items').delete().match({ user_id: uid, product_id: o.id, size: o.size }).then(({ error }) => dbError(error, 'merge cart'))
        }
      }
      if (!dbError(w.error, 'load wishlist')) {
        const saved = w.data.map((r) => r.product_id)
        const local = JSON.parse(localStorage.getItem('kv.wishlist') || '[]')
        const extra = ownCopy ? [] : local.filter((id) => !saved.includes(id) && findById(id))
        let next = [...saved, ...extra]
        const changed = new Map()
        for (const o of ops) if (o.t === 'wish') changed.set(o.id, o.on)
        for (const [id, on] of changed) next = on ? (next.includes(id) ? next : [...next, id]) : next.filter((x) => x !== id)
        setWishlist(next)
        const add = [...extra, ...[...changed].filter(([, on]) => on).map(([id]) => id)].filter((id) => next.includes(id))
        if (add.length)
          supabase.from('wishlist_items').upsert([...new Set(add)].map((product_id) => ({ user_id: uid, product_id })))
            .then(({ error }) => dbError(error, 'merge wishlist'))
        const del = [...changed].filter(([, on]) => !on).map(([id]) => id)
        if (del.length)
          supabase.from('wishlist_items').delete().eq('user_id', uid).in('product_id', del).then(({ error }) => dbError(error, 'merge wishlist'))
      }
      localStorage.setItem('kv.owner', uid)
      syncedRef.current = true
      loadOrders(uid)
      supabase.from('profiles').update({ last_seen_at: new Date().toISOString() }).eq('id', uid).then(() => {})
    })()
    return () => { cancelled = true }
  }, [uid, dbError, loadOrders, setCart, setWishlist])

  // ── Cart (kept in the browser for speed, mirrored to the DB when signed in) ──
  const saveLine = useCallback((id, size, qty) => {
    if (!syncedRef.current) queueOp({ t: 'cart', id, size, qty })
    const u = uidRef.current
    if (!supabase || !u) return
    const q = qty > 0
      ? supabase.from('cart_items').upsert({ user_id: u, product_id: id, size, qty, updated_at: new Date().toISOString() })
      : supabase.from('cart_items').delete().match({ user_id: u, product_id: id, size })
    q.then(({ error }) => dbError(error, 'save cart'))
  }, [dbError])

  const addToCart = useCallback(
    // open: false skips the drawer, e.g. for "Buy it now", which goes straight to checkout.
    (product, size, qty = 1, { open = true } = {}) => {
      const key = cartKey(product.id, size)
      const hit = cart.find((x) => x.key === key)
      const newQty = Math.min((hit?.qty || 0) + qty, 5)
      saveLine(product.id, size, newQty)
      setCart((c) => (c.some((x) => x.key === key) ? c.map((x) => (x.key === key ? { ...x, qty: newQty } : x)) : [...c, { key, id: product.id, size, qty: newQty }]))
      track('add_to_cart', { product_id: product.id, name: product.name, size, qty, price: priceFor(product, size) })
      if (open) setCartOpen(true)
    },
    [cart, saveLine, setCart],
  )

  const setQty = (key, qty) => {
    const item = cart.find((x) => x.key === key)
    if (!item) return
    const q = Math.min(qty, 5)
    saveLine(item.id, item.size, q)
    track(q <= 0 ? 'remove_from_cart' : 'cart_qty_changed', { product_id: item.id, size: item.size, qty: q })
    setCart((c) => (q <= 0 ? c.filter((x) => x.key !== key) : c.map((x) => (x.key === key ? { ...x, qty: q } : x))))
  }
  const removeFromCart = (key) => setQty(key, 0)
  const changeSize = (key, size) => {
    const item = cart.find((x) => x.key === key)
    if (!item || item.size === size) return
    const newKey = cartKey(item.id, size)
    const merged = cart.find((x) => x.key === newKey)
    const qty = Math.min(item.qty + (merged?.qty || 0), 5)
    saveLine(item.id, item.size, 0)
    saveLine(item.id, size, qty)
    track('cart_size_changed', { product_id: item.id, from: item.size, to: size })
    setCart((c) => [...c.filter((x) => x.key !== key && x.key !== newKey), { ...item, key: newKey, size, qty }])
  }

  // ── Wishlist ──
  const toggleWish = (id) => {
    const has = wishlist.includes(id)
    if (!syncedRef.current) queueOp({ t: 'wish', id, on: !has })
    setWishlist((w) => (has ? w.filter((x) => x !== id) : [...w, id]))
    if (supabase && uid) {
      const q = has
        ? supabase.from('wishlist_items').delete().match({ user_id: uid, product_id: id })
        : supabase.from('wishlist_items').upsert({ user_id: uid, product_id: id })
      q.then(({ error }) => dbError(error, 'save wishlist'))
    }
    track(has ? 'wishlist_remove' : 'wishlist_add', { product_id: id })
    toast(has ? 'Removed from wishlist' : 'Saved to wishlist ♥')
  }

  const viewed = useCallback((id) => {
    setRecent((r) => [id, ...r.filter((x) => x !== id)].slice(0, 8))
    track('product_view', { product_id: id, name: findById(id)?.name })
  }, [setRecent])

  // ── Totals (display; the database recalculates when the order is placed) ──
  // A line is kept only if its product and size still exist (older carts may hold retired pairs).
  const lines = useMemo(() => cart
    .map((l) => ({ ...l, product: findById(l.id) }))
    .filter((l) => l.product && l.product.sizes.some((s) => s.label === l.size))
    .map((l) => ({ ...l, price: priceFor(l.product, l.size), mrp: mrpFor(l.product, l.size) })), [cart])
  const count = lines.reduce((s, l) => s + l.qty, 0)
  const subtotal = lines.reduce((s, l) => s + l.qty * l.price, 0)
  const savings = lines.reduce((s, l) => s + l.qty * (l.mrp - l.price), 0)
  const promoOff = promoDiscount(promoInfo, subtotal)
  const shipping = subtotal === 0 || subtotal >= FREE_SHIPPING_OVER ? 0 : SHIPPING_FEE
  const total = Math.max(subtotal - promoOff + shipping, 0)

  // Asks the database whether the code is valid (it never lists codes).
  const applyPromo = async (code) => {
    const c = code.trim().toUpperCase()
    let info = null
    if (supabase && c) {
      const { data, error } = await supabase.rpc('check_promo', { p_code: c })
      info = error ? FALLBACK_PROMOS[c] || null : data
    } else info = FALLBACK_PROMOS[c] || null
    track(info ? 'promo_applied' : 'promo_invalid', { code: c })
    if (info) setPromo(info)
    return !!info
  }

  // ── Orders: priced and saved by the database ──
  // Step 1: create the order in the database (prices and total computed there). It starts as
  // "Awaiting payment"; the bag is kept until payment succeeds so a cancelled payment loses nothing.
  const createOrder = async ({ shipTo, payment }) => {
    const items = lines.map(({ id, size, qty }) => ({ product_id: id, size, qty }))
    let order
    if (supabase) {
      const { data, error } = await supabase.rpc('place_order', { p_items: items, p_ship_to: shipTo, p_payment: payment, p_promo: promo })
      if (error) throw new Error(error.message)
      order = { id: data.id, date: data.created_at, total: data.total, status: 'Awaiting payment' }
    } else {
      order = { id: 'FD' + Date.now().toString().slice(-7), date: new Date().toISOString(), total, status: 'Placed' }
    }
    return { ...order, items: lines.map(({ id, size, qty, price, product }) => ({ id, name: product.name, size, qty, price })), payment, shipTo }
  }
  // Step 2: once paid, record it in the account and empty the bag.
  const completeOrder = (order) => {
    if (uid) setDbOrders((o) => [order, ...o.filter((x) => x.id !== order.id)])
    else setGuestOrders((o) => [order, ...o.filter((x) => x.id !== order.id)])
    setCart([])
    setPromo(null)
    track('order_paid', { order_id: order.id, total: order.total, amount_paid: order.amountPaid })
    return order.id
  }

  // ── Account ──
  const signUp = async ({ name, email, password }) => {
    const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: name }, emailRedirectTo: `${location.origin}/profile` } })
    if (error) throw error
    track('sign_up', { email, needs_confirmation: !data.session })
    return { needsConfirmation: !data.session }
  }
  const resendConfirmation = async (email) => {
    const { error } = await supabase.auth.resend({ type: 'signup', email, options: { emailRedirectTo: `${location.origin}/profile` } })
    if (error) throw error
    track('confirmation_resent')
  }
  const signIn = async ({ email, password }) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
    track('sign_in', { email })
  }
  const resetPassword = async (email) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/profile?tab=settings` })
    if (error) throw error
    track('password_reset_requested', { email })
  }
  const changePassword = async (password) => {
    const { error } = await supabase.auth.updateUser({ password })
    if (error) throw error
    track('password_changed')
  }
  const signOut = async () => {
    track('sign_out')
    if (supabase) await supabase.auth.signOut()
    localStorage.removeItem('kv.owner')
    clearQueue()
    setCart([]); setWishlist([]); setPromo(null)
  }

  const user = useMemo(() => {
    if (uid) {
      const email = profile?.email || session.user.email
      return {
        loggedIn: true,
        // False until the profile row arrives: forms must not show or save the placeholder name before then.
        loaded: !!profile,
        id: uid,
        name: profile?.full_name || email.split('@')[0],
        email,
        phone: profile?.phone || '',
        size: Number(profile?.shoe_size) || 9,
        prefs: profile?.prefs || GUEST.prefs,
        joined: profile?.created_at || session.user.created_at,
        addresses,
      }
    }
    return { ...GUEST, ...guest, loggedIn: false, loaded: true, joined: null }
  }, [uid, profile, session, addresses, guest])

  const updateProfile = async ({ name, phone, size, prefs }) => {
    track('profile_updated')
    if (!uid) return setGuest((g) => ({ ...g, name, phone, size, ...(prefs && { prefs }) }))
    const patch = { full_name: name, phone, shoe_size: size }
    if (prefs) patch.prefs = prefs
    const { data, error } = await supabase.from('profiles').update(patch).eq('id', uid).select().single()
    if (error) throw error
    setProfile(data)
  }

  const addAddress = async (a) => {
    const isDefault = !user.addresses.length
    track('address_added', { city: a.city })
    if (!uid) return setGuest((g) => ({ ...g, addresses: [...(g.addresses || []), { ...a, id: 'a' + Date.now(), default: isDefault }] }))
    const { data, error } = await supabase.from('addresses')
      .insert({ user_id: uid, label: a.label || 'Home', line1: a.line1, line2: a.line2, city: a.city, state: a.state, pin: a.pin, is_default: isDefault })
      .select().single()
    if (error) throw error
    setAddresses((list) => [...list, toAddress(data)])
  }
  const removeAddress = async (id) => {
    track('address_removed')
    if (!uid) return setGuest((g) => ({ ...g, addresses: g.addresses.filter((a) => a.id !== id) }))
    const { error } = await supabase.from('addresses').delete().eq('id', id)
    if (error) throw error
    setAddresses((list) => list.filter((a) => a.id !== id))
  }
  const setDefaultAddress = async (id) => {
    if (!uid) return setGuest((g) => ({ ...g, addresses: g.addresses.map((a) => ({ ...a, default: a.id === id })) }))
    const { error } = await supabase.from('addresses').update({ is_default: true }).eq('id', id)
    if (error) throw error
    setAddresses((list) => list.map((a) => ({ ...a, default: a.id === id })))
  }

  // ── Forms that only write ──
  const subscribe = async (email) => {
    track('newsletter_subscribe')
    if (!supabase) return
    const { error } = await supabase.from('newsletter_subscribers').insert({ email: email.toLowerCase(), user_id: uid })
    if (error && error.code !== '23505') throw error // 23505 = already subscribed
  }
  const sendMessage = async ({ name, email, message }) => {
    track('support_message')
    if (!supabase) return
    const { error } = await supabase.from('support_messages').insert({ name, email, message, user_id: uid })
    if (error) throw error
  }

  const value = {
    cart: lines, count, subtotal, savings, shipping, total, promo, promoOff, promoInfo,
    addToCart, setQty, removeFromCart, changeSize, applyPromo, clearPromo: () => setPromo(null),
    wishlist, toggleWish,
    user, authReady, cloud: !!supabase,
    signUp, signIn, signOut, resetPassword, changePassword, resendConfirmation, updateProfile, addAddress, removeAddress, setDefaultAddress,
    orders: uid ? dbOrders : guestOrders, createOrder, completeOrder, payOnline: !!supabase,
    recent, viewed,
    subscribe, sendMessage,
    cartOpen, setCartOpen,
    toasts, toast,
  }
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export const useStore = () => useContext(StoreContext)
