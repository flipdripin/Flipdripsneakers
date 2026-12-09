import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { findById, FREE_SHIPPING_OVER, PROMO_CODES, SHIPPING_FEE } from '../data/products'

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

const DEFAULT_USER = {
  name: 'Guest Sneakerhead',
  email: 'you@example.com',
  phone: '+91 98765 43210',
  size: 9,
  loggedIn: false,
  joined: '2026-12-09',
  addresses: [
    { id: 'a1', label: 'Home', line1: '21 Linking Road', line2: 'Bandra West', city: 'Mumbai', state: 'Maharashtra', pin: '400050', default: true },
  ],
}

export function StoreProvider({ children }) {
  const [cart, setCart] = usePersisted('kv.cart', [])
  const [wishlist, setWishlist] = usePersisted('kv.wishlist', [])
  const [user, setUser] = usePersisted('kv.user', DEFAULT_USER)
  const [orders, setOrders] = usePersisted('kv.orders', [])
  const [recent, setRecent] = usePersisted('kv.recent', [])
  const [promo, setPromo] = usePersisted('kv.promo', null)
  const [cartOpen, setCartOpen] = useState(false)
  const [toasts, setToasts] = useState([])

  const toast = useCallback((msg, kind = 'ok') => {
    const id = Math.random().toString(36).slice(2)
    setToasts((t) => [...t, { id, msg, kind }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2600)
  }, [])

  const addToCart = useCallback(
    (product, size, qty = 1) => {
      setCart((c) => {
        const key = `${product.id}-${size}`
        const hit = c.find((x) => x.key === key)
        if (hit) return c.map((x) => (x.key === key ? { ...x, qty: Math.min(x.qty + qty, 5) } : x))
        return [...c, { key, id: product.id, size, qty }]
      })
      setCartOpen(true)
    },
    [setCart],
  )

  const setQty = (key, qty) =>
    setCart((c) => (qty <= 0 ? c.filter((x) => x.key !== key) : c.map((x) => (x.key === key ? { ...x, qty: Math.min(qty, 5) } : x))))
  const removeFromCart = (key) => setCart((c) => c.filter((x) => x.key !== key))
  const changeSize = (key, size) =>
    setCart((c) => {
      const item = c.find((x) => x.key === key)
      if (!item) return c
      const newKey = `${item.id}-${size}`
      const rest = c.filter((x) => x.key !== key && x.key !== newKey)
      const merged = c.find((x) => x.key === newKey)
      return [...rest, { ...item, key: newKey, size, qty: Math.min(item.qty + (merged?.qty || 0), 5) }]
    })

  const toggleWish = (id) => {
    const has = wishlist.includes(id)
    setWishlist((w) => (has ? w.filter((x) => x !== id) : [...w, id]))
    toast(has ? 'Removed from wishlist' : 'Saved to wishlist ♥')
  }

  const viewed = useCallback((id) => setRecent((r) => [id, ...r.filter((x) => x !== id)].slice(0, 8)), [setRecent])

  const lines = useMemo(
    () => cart.map((l) => ({ ...l, product: findById(l.id) })).filter((l) => l.product),
    [cart],
  )
  const count = lines.reduce((s, l) => s + l.qty, 0)
  const subtotal = lines.reduce((s, l) => s + l.qty * l.product.price, 0)
  const savings = lines.reduce((s, l) => s + l.qty * (l.product.mrp - l.product.price), 0)
  const promoInfo = promo ? PROMO_CODES[promo] : null
  let promoOff = 0
  if (promoInfo?.pct) promoOff = Math.round((subtotal * promoInfo.pct) / 100)
  if (promoInfo?.flat && subtotal >= promoInfo.min) promoOff = promoInfo.flat
  const shipping = subtotal === 0 || subtotal >= FREE_SHIPPING_OVER ? 0 : SHIPPING_FEE
  const total = Math.max(subtotal - promoOff + shipping, 0)

  const applyPromo = (code) => {
    const c = code.trim().toUpperCase()
    if (!PROMO_CODES[c]) return false
    setPromo(c)
    return true
  }

  const placeOrder = (details) => {
    const id = 'FD' + Date.now().toString().slice(-7)
    const order = {
      id,
      date: new Date().toISOString(),
      items: lines.map(({ id, size, qty, product }) => ({ id, size, qty, price: product.price })),
      total,
      status: 'Processing',
      ...details,
    }
    setOrders((o) => [order, ...o])
    setCart([])
    setPromo(null)
    return id
  }

  const value = {
    cart: lines, count, subtotal, savings, shipping, total, promo, promoOff, promoInfo,
    addToCart, setQty, removeFromCart, changeSize, applyPromo, clearPromo: () => setPromo(null),
    wishlist, toggleWish,
    user, setUser,
    orders, placeOrder,
    recent, viewed,
    cartOpen, setCartOpen,
    toasts, toast,
  }
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export const useStore = () => useContext(StoreContext)
