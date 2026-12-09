import { Link } from 'react-router-dom'
import { useStore } from '../context/StoreContext'
import { findById } from '../data/products'
import ProductCard from '../components/ProductCard'
import { Heart } from '../components/Icons'

export default function Wishlist() {
  const { wishlist } = useStore()
  const items = wishlist.map(findById).filter(Boolean)
  return (
    <div className="container section">
      <h1 className="display">Wishlist</h1>
      <p className="mono-sub">{items.length} saved pairs</p>
      {items.length ? (
        <div className="grid grid--4">{items.map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}</div>
      ) : (
        <div className="empty empty--page">
          <Heart width={56} height={56} />
          <p className="muted">Tap the heart on any pair and it lands here.</p>
          <Link to="/shop" className="btn btn--dark">Browse sneakers</Link>
        </div>
      )}
    </div>
  )
}
