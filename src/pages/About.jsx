import LegitChecks from '../components/LegitChecks'
import Perks from '../components/Perks'
import CountUp from '../components/CountUp'
import Reveal from '../components/Reveal'

export default function About() {
  return (
    <>
      <section className="container section about-hero">
        <Reveal>
          <span className="mono-label">About FlipDrip</span>
          <h1 className="display about-title">For the culture.<br />Verified by hand.</h1>
          <p className="lead">We started as two friends flipping one pair of Jordans. Today FlipDrip is where sneakerheads across India buy grails without second-guessing: every pair authenticated, every order tracked, every box sealed.</p>
        </Reveal>
      </section>
      <section className="container stats">
        <div><strong><CountUp to={50000} suffix="+" /></strong><small>Sneakerheads served</small></div>
        <div><strong><CountUp to={9} /></strong><small>Legit checks per pair</small></div>
        <div><strong><CountUp to={0} /></strong><small>Fakes shipped, ever</small></div>
      </section>
      <LegitChecks />
      <Perks />
    </>
  )
}
