import Reveal from './Reveal'
import { Box, Lock, Shield, Truck } from './Icons'
import { FREE_SHIPPING_OVER, formatINR } from '../data/products'

const PERKS = [
  [Truck, 'Free shipping', `On orders over ${formatINR(FREE_SHIPPING_OVER)}`],
  [Box, 'Delivery in 15–25 days', 'Tracked to your door'],
  [Shield, '100% authentic', '9-step legit check'],
  [Lock, 'Secure payments', 'UPI, cards, COD'],
]

export default function Perks() {
  return (
    <section className="container perks">
      {PERKS.map(([Icon, t, d], i) => (
        <Reveal key={t} delay={i * 0.08} className="perk">
          <span className="perk-icon"><Icon /></span>
          <div><strong>{t}</strong><small>{d}</small></div>
        </Reveal>
      ))}
    </section>
  )
}
