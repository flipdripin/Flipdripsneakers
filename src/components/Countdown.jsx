import { useEffect, useState } from 'react'

function nextSundayMidnight() {
  const d = new Date()
  d.setDate(d.getDate() + ((7 - d.getDay()) % 7 || 7))
  d.setHours(23, 59, 59, 0)
  return d
}

export default function Countdown() {
  const [end] = useState(nextSundayMidnight)
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  const ms = Math.max(0, end - now)
  const parts = [
    ['Days', Math.floor(ms / 864e5)],
    ['Hrs', Math.floor(ms / 36e5) % 24],
    ['Min', Math.floor(ms / 6e4) % 60],
    ['Sec', Math.floor(ms / 1e3) % 60],
  ]
  return (
    <div className="countdown">
      {parts.map(([l, v]) => (
        <div key={l}><strong>{String(v).padStart(2, '0')}</strong><small>{l}</small></div>
      ))}
    </div>
  )
}
