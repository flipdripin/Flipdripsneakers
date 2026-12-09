import Reveal from './Reveal'
import { Lock, Return, Shield, Truck } from './Icons'

const PERKS = [
  [Truck, 'Free shipping', 'On orders over ₹5,000'],
  [Return, '7-day returns', 'Hassle-free exchanges'],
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
