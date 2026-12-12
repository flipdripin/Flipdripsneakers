import { ANNOUNCEMENTS as ITEMS } from '../data/products'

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
