import { Link, useParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useStore } from '../context/StoreContext'
import { findById, formatINR, sizeLabel } from '../data/products'
import Img from '../components/Img'
import { Check } from '../components/Icons'

export default function OrderSuccess() {
  const { id } = useParams()
  const { orders } = useStore()
  const o = orders.find((x) => x.id === id)
  return (
    <div className="container success">
      <motion.div className="success-badge" initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 160, damping: 12 }}>
        <Check width={44} height={44} />
      </motion.div>
      <motion.h1 className="display" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>Order confirmed!</motion.h1>
      <p className="muted">Order <b>#{id}</b> is in the vault. Your pairs are off to legit check, and we'll email tracking once they ship.</p>
      {o && (
        <div className="success-items">
          {o.items.map((it, i) => {
            const p = findById(it.id)
            return (
              <motion.div key={i} className="mini-line" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + i * 0.1 }}>
                <div className="mini-thumb"><Img id={p?.image} w={220} h={220} alt={p?.name || it.name} /></div>
                <div><strong>{p?.name || it.name}</strong><small>{sizeLabel(it.size)} × {it.qty}</small></div>
                <span>{formatINR(it.price * it.qty)}</span>
              </motion.div>
            )
          })}
          {o.paymentStatus === 'advance_paid' ? (
            <>
              <div className="row-between total"><strong>Advance paid</strong><strong>{formatINR(o.amountPaid)}</strong></div>
              <div className="row-between"><span>Pay on delivery</span><span>{formatINR(o.total - o.amountPaid)}</span></div>
            </>
          ) : (
            <div className="row-between total"><strong>{o.paymentStatus === 'paid' ? 'Total paid' : 'Order total'}</strong><strong>{formatINR(o.total)}</strong></div>
          )}
        </div>
      )}
      <div className="hero-ctas">
        <Link to="/profile?tab=orders" className="btn btn--dark">Track order</Link>
        <Link to="/shop" className="btn btn--outline">Keep shopping</Link>
      </div>
    </div>
  )
}
