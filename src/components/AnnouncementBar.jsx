const ITEMS = [
  '100% authentic, 9-step legit check',
  'Free shipping over ₹5,000',
  'Use code KICK10 for 10% off',
  'Easy 7-day returns',
  'Cash on delivery available',
  'Instant ship: dispatched in 24 hrs',
]

export default function AnnouncementBar() {
  const row = ITEMS.map((t) => (
    <span key={t} className="ticker-item">
      {t} <i>✦</i>
    </span>
  ))
  return (
    <div className="ticker" aria-label="Store announcements">
      <div className="ticker-track">
        {row}
        {row}
      </div>
    </div>
  )
}
