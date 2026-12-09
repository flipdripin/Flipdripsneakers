import { Link } from 'react-router-dom'
import { BRANDS, PRODUCTS } from '../data/products'
import Img from '../components/Img'
import Reveal from '../components/Reveal'
import { Arrow } from '../components/Icons'

export default function Brands() {
  return (
    <div className="container section">
      <h1 className="display">Brands</h1>
      <p className="mono-sub">{BRANDS.length} houses · {PRODUCTS.length} styles</p>
      <div className="brand-grid">
        {BRANDS.map((b, i) => {
          return (
            <Reveal key={b.name} delay={(i % 4) * 0.06}>
              <Link to={`/shop?brand=${encodeURIComponent(b.name)}`} className="brand-card">
                <div className="brand-art"><Img id={b.image} w={520} h={500} alt={b.name} /></div>
                <div className="cat-label">
                  <div><strong>{b.name}</strong><small>{b.tagline} · {b.count} styles</small></div>
                  <span className="circle-arrow"><Arrow width={16} /></span>
                </div>
              </Link>
            </Reveal>
          )
        })}
      </div>
    </div>
  )
}
