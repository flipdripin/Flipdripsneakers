import { useCallback, useState } from 'react'
import { photo } from '../data/products'

// Photo with a shimmer placeholder that fades in once decoded.
export const srcSetFor = (id, w, h) =>
  `${photo(id, w, h)} 1x, ${photo(id, Math.round(w * 1.6), h ? Math.round(h * 1.6) : undefined)} 2x`

// Width-based srcset for full-bleed images: phones get a phone-sized file.
const WIDTHS = [640, 960, 1280, 1700, 2200]
export const responsiveSet = (id, w, h) =>
  WIDTHS.filter((x) => x <= w * 1.3).map((x) => `${photo(id, x, h ? Math.round((h / w) * x) : undefined)} ${x}w`).join(', ')

const cache = new Map()
// Warm the browser cache so an image is ready before it is shown.
// Resolves once the image is downloaded and decoded (never rejects).
export function preload(id, w, h, sizes) {
  const key = `${id}|${w}|${h}|${sizes || ''}`
  if (cache.has(key)) return cache.get(key)
  const im = new Image()
  if (sizes) { im.sizes = sizes; im.srcset = responsiveSet(id, w, h) }
  else im.srcset = srcSetFor(id, w, h)
  im.src = photo(id, w, h)
  const p = (im.decode ? im.decode() : new Promise((r) => { im.onload = r })).catch(() => {})
  cache.set(key, p)
  return p
}

export default function Img({ id, w = 800, h, alt = '', className = '', eager = false, style, sizes }) {
  const [loaded, setLoaded] = useState(false)
  const src = photo(id, w, h)
  const ref = useCallback((el) => {
    if (el?.complete && el.naturalWidth) setLoaded(true)
  }, [])
  return (
    <span className={`img ${loaded ? 'img--loaded' : ''} ${className}`} style={style}>
      <img
        ref={ref}
        src={src}
        srcSet={sizes ? responsiveSet(id, w, h) : srcSetFor(id, w, h)}
        sizes={sizes}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        draggable={false}
        onLoad={() => setLoaded(true)}
      />
    </span>
  )
}
