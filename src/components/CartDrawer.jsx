import { Link, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useStore } from '../context/StoreContext'
import { FREE_SHIPPING_OVER, formatINR } from '../data/products'
import Img from './Img'
import QtyStepper from './QtyStepper'
import { useScrollLock } from './SmoothScroll'
import { Bag, Close, Trash } from './Icons'

export function FreeShipMeter({ subtotal }) {
  const left = FREE_SHIPPING_OVER - subtotal
  const pct = Math.min(100, (subtotal / FREE_SHIPPING_OVER) * 100)
  return (
    <div className="ship-meter">
      <p>{left > 0 ? <>You're <b>{formatINR(left)}</b> away from free shipping</> : <>🎉 You've unlocked <b>free shipping</b></>}</p>
      <div className="progress progress--gold"><motion.span initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.6 }} /></div>
    </div>
  )
}

export default function CartDrawer() {
  const { cartOpen, setCartOpen, cart, subtotal, setQty, removeFromCart, count } = useStore()
  const navigate = useNavigate()
  useScrollLock(cartOpen)
  const go = (to) => { setCartOpen(false); navigate(to) }

  return (
    <AnimatePresence>
      {cartOpen && (
        <motion.div className="drawer-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setCartOpen(false)}>
          <motion.aside className="cart-drawer" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'tween', duration: 0.32, ease: [0.22, 1, 0.36, 1] }} onClick={(e) => e.stopPropagation()}>
            <div className="drawer-head">
              <h3>Your bag <small>({count})</small></h3>
              <button className="icon-btn" onClick={() => setCartOpen(false)} aria-label="Close cart"><Close /></button>
            </div>
            {cart.length === 0 ? (
              <div className="empty">
                <Bag width={48} height={48} />
                <p>Your bag is empty. The vault is not.</p>
                <button className="btn btn--dark" onClick={() => go('/shop')}>Start shopping</button>
              </div>
            ) : (
              <>
                <FreeShipMeter subtotal={subtotal} />
                <div className="drawer-lines" data-lenis-prevent>
                  <AnimatePresence initial={false}>
                    {cart.map((l) => (
                      <motion.div key={l.key} className="line" layout initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 60, height: 0, marginBottom: 0 }}>
                        <Link to={`/product/${l.product.slug}`} className="line-thumb" onClick={() => setCartOpen(false)}>
                          <Img id={l.product.image} w={220} h={220} alt={l.product.name} />
                        </Link>
                        <div className="line-info">
                          <strong>{l.product.name}</strong>
                          <small>{[!l.product.single && l.size, l.product.colorway].filter(Boolean).join(' · ')}</small>
                          <div className="line-row">
                            <QtyStepper value={l.qty} onChange={(q) => setQty(l.key, q)} />
                            <span className="price">{formatINR(l.price * l.qty)}</span>
                          </div>
                        </div>
                        <button className="icon-btn" onClick={() => removeFromCart(l.key)} aria-label="Remove"><Trash width={18} height={18} /></button>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
                <div className="drawer-foot">
                  <div className="row-between"><span>Subtotal</span><strong>{formatINR(subtotal)}</strong></div>
                  <small className="muted">Taxes included. Shipping and promo codes at checkout.</small>
                  <button className="btn btn--dark btn--block" onClick={() => go('/checkout')}>Checkout</button>
                  <button className="btn btn--ghost btn--block" onClick={() => go('/cart')}>View bag</button>
                </div>
              </>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
