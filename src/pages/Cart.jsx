import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useStore } from '../context/StoreContext'
import { PRODUCTS, formatINR } from '../data/products'
import Img from '../components/Img'
import QtyStepper from '../components/QtyStepper'
import ProductRail from '../components/ProductRail'
import { FreeShipMeter } from '../components/CartDrawer'
import { Bag, Heart, Lock, Trash, Arrow } from '../components/Icons'

export function OrderSummary({ cta }) {
  const { subtotal, savings, shipping, total, promo, promoOff, promoInfo, applyPromo, clearPromo, toast } = useStore()
  const [code, setCode] = useState('')
  const apply = async (e) => {
    e.preventDefault()
    if (await applyPromo(code)) { toast(`Code ${code.toUpperCase()} applied`); setCode('') }
    else toast('That code is not valid', 'err')
  }
  return (
    <aside className="summary">
      <h3>Order summary</h3>
      <div className="row-between"><span>Subtotal</span><span>{formatINR(subtotal)}</span></div>
      {savings > 0 && <div className="row-between ok-text"><span>You save on MRP</span><span>−{formatINR(savings)}</span></div>}
      {promo && (
        <div className="row-between ok-text">
          <span>Promo {promo} <button className="link-btn" onClick={clearPromo}>remove</button></span>
          <span>−{formatINR(promoOff)}</span>
        </div>
      )}
      {promo && promoOff === 0 && <small className="muted">{promoInfo.label}</small>}
      <div className="row-between"><span>Shipping</span><span>{shipping ? formatINR(shipping) : 'Free'}</span></div>
      <div className="row-between total"><strong>Total</strong><strong>{formatINR(total)}</strong></div>
      {!promo && (
        <form className="promo" onSubmit={apply}>
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Promo code (try KICK10)" />
          <button className="btn btn--outline btn--sm">Apply</button>
        </form>
      )}
      {cta}
      <p className="secure"><Lock width={14} /> Secure checkout · UPI · Cards · COD</p>
    </aside>
  )
}

export default function Cart() {
  const { cart, subtotal, setQty, removeFromCart, changeSize, toggleWish, wishlist, count } = useStore()
  const picks = PRODUCTS.filter((p) => p.inStock && p.tags.includes('bestseller') && !cart.some((l) => l.id === p.id)).slice(0, 12)

  if (!cart.length)
    return (
      <div className="container">
        <div className="empty empty--page">
          <motion.div initial={{ rotate: -10, y: 10 }} animate={{ rotate: 0, y: 0 }} transition={{ type: 'spring' }}><Bag width={64} height={64} /></motion.div>
          <h1 className="display">Your bag is empty</h1>
          <p className="muted">Nothing in here yet. The best sellers are a good place to start.</p>
          <Link to="/shop" className="btn btn--dark">Shop sneakers <Arrow width={16} /></Link>
        </div>
        <ProductRail title="Best sellers" products={picks} />
      </div>
    )

  return (
    <>
      <div className="container cart-page">
        <h1 className="display">Your bag <small className="mono-sub">({count} items)</small></h1>
        <div className="cart-grid">
          <div>
            <FreeShipMeter subtotal={subtotal} />
            <AnimatePresence initial={false}>
              {cart.map((l) => (
                <motion.div key={l.key} layout className="cart-line" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -80, height: 0, padding: 0, margin: 0 }}>
                  <Link to={`/product/${l.product.slug}`} className="cart-thumb"><Img id={l.product.image} w={400} h={360} alt={l.product.name} /></Link>
                  <div className="cart-info">
                    <span className="card-brand">{l.product.brand}</span>
                    <Link to={`/product/${l.product.slug}`}><strong>{l.product.name}</strong></Link>
                    {l.product.colorway && <small className="muted">{l.product.colorway}</small>}
                    <div className="cart-controls">
                      {!l.product.single && <label className="mini-select">
                        {l.product.sized ? 'Size' : 'Option'}
                        <select value={l.size} onChange={(e) => changeSize(l.key, e.target.value)}>
                          {l.product.sizes.filter((s) => s.ok || s.label === l.size).map((s) => <option key={s.label} value={s.label}>{s.label}{l.product.priceVaries ? ` · ${formatINR(s.price)}` : ''}</option>)}
                        </select>
                      </label>}
                      <QtyStepper value={l.qty} onChange={(q) => setQty(l.key, q)} />
                    </div>
                    <div className="cart-actions">
                      <button className="link-btn" onClick={() => { if (!wishlist.includes(l.id)) toggleWish(l.id); removeFromCart(l.key) }}><Heart width={15} /> Move to wishlist</button>
                      <button className="link-btn" onClick={() => removeFromCart(l.key)}><Trash width={15} /> Remove</button>
                    </div>
                  </div>
                  <div className="cart-price">
                    <strong>{formatINR(l.price * l.qty)}</strong>
                    {l.mrp > l.price && <s>{formatINR(l.mrp * l.qty)}</s>}
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
          <OrderSummary cta={<Link to="/checkout" className="btn btn--dark btn--block">Proceed to checkout <Arrow width={16} /></Link>} />
        </div>
      </div>
      <ProductRail title="Complete the rotation" products={picks} />
    </>
  )
}
