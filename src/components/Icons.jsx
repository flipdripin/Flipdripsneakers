const base = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }
const I = (paths) => (props) => <svg {...base} {...props}>{paths}</svg>

export const Search = I(<><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>)
export const Heart = ({ filled, ...p }) => (
  <svg {...base} {...p} fill={filled ? 'currentColor' : 'none'}><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" /></svg>
)
export const Bag = I(<><path d="M5 8h14l-1 12H6L5 8Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></>)
export const User = I(<><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>)
export const Arrow = I(<path d="M5 12h14m-6-6 6 6-6 6" />)
export const ArrowLeft = I(<path d="M19 12H5m6-6-6 6 6 6" />)
export const Close = I(<path d="M6 6l12 12M18 6 6 18" />)
export const Menu = I(<path d="M4 7h16M4 12h16M4 17h16" />)
export const Truck = I(<><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7" /><circle cx="7" cy="17" r="1.8" /><circle cx="17" cy="17" r="1.8" /></>)
export const Return = I(<><path d="M4 12a8 8 0 1 0 2.5-5.8" /><path d="M4 4v4h4" /></>)
export const Shield = I(<><path d="M12 3 5 6v6c0 4 3 7 7 9 4-2 7-5 7-9V6l-7-3Z" /><path d="m9 12 2 2 4-4" /></>)
export const Clock = I(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>)
export const Lock = I(<><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>)
export const Bolt = I(<path d="M13 3 5 14h6l-1 7 8-11h-6l1-7Z" />)
export const Star = (p) => <svg {...base} {...p} fill="currentColor" stroke="none"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z" /></svg>
export const Chevron = I(<path d="m6 9 6 6 6-6" />)
export const Plus = I(<path d="M12 5v14M5 12h14" />)
export const Minus = I(<path d="M5 12h14" />)
export const Trash = I(<><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></>)
export const Chat = I(<path d="M4 5h16v11H9l-5 4V5Z" />)
export const Filter = I(<path d="M4 6h16M7 12h10M10 18h4" />)
export const Check = I(<path d="m5 12 5 5 9-10" />)
export const Box = I(<><path d="M3 7 12 3l9 4v10l-9 4-9-4V7Z" /><path d="m3 7 9 4 9-4M12 11v10" /></>)
export const Ruler = I(<><rect x="2" y="8" width="20" height="8" rx="1" /><path d="M6 8v3M10 8v4M14 8v3M18 8v4" /></>)
export const Logout = I(<><path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10" /></>)
export const Pin = I(<><path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11Z" /><circle cx="12" cy="10" r="2.5" /></>)
export const Gear = I(<><circle cx="12" cy="12" r="3" /><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2Z" /></>)
export const Instagram = (p) => (
  <svg {...base} {...p}><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4.2" /><circle cx="17.4" cy="6.6" r="1.1" fill="currentColor" stroke="none" /></svg>
)
export const WhatsApp = (p) => (
  <svg {...base} {...p}><path d="M4.5 19.5 5.6 16A8 8 0 1 1 8.4 18.6l-3.9.9Z" /><path d="M9.3 8.6c.2-.4.5-.4.7-.4h.5c.2 0 .4.1.5.4l.6 1.4c.1.2 0 .5-.1.6l-.4.5c-.1.2-.1.4 0 .5a6 6 0 0 0 2.6 2.4c.2.1.4.1.5-.1l.5-.6c.2-.2.4-.2.6-.1l1.4.7c.2.1.3.3.3.5 0 .9-.6 1.6-1.5 1.7-1 .1-2.4-.3-4-1.7-1.6-1.4-2.4-2.9-2.5-3.9 0-.6.1-1.2.4-1.6Z" fill="currentColor" stroke="none" /></svg>
)
export const Phone = I(<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z" />)
export const Mail = I(<><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>)
