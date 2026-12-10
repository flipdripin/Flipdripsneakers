import { useCallback, useState } from 'react'

// Every shoe photo is served as a background-free cutout (transparent WebP in /public/shoes),
// made from the original Unsplash photo. Two sizes: -sm (600px) and full (1400px).
export const cutout = (id, small) => `/shoes/${id}${small ? '-sm' : ''}.webp`
const setFor = (id) => `${cutout(id, true)} 600w, ${cutout(id)} 1400w`
const sizesFor = (w, sizes) => sizes || `${Math.min(w, 1400)}px`

// Kept for callers that still pass a full-bleed sizes string.
export const responsiveSet = (id) => setFor(id)
export const srcSetFor = (id) => setFor(id)

const cache = new Map()
// Warm the browser cache so an image is ready before it is shown.
// Resolves once the image is downloaded and decoded (never rejects).
export function preload(id, w = 800, h, sizes) {
  const key = `${id}|${w}|${sizes || ''}`
  if (cache.has(key)) return cache.get(key)
  const im = new Image()
  im.sizes = sizesFor(w, sizes)
  im.srcset = setFor(id)
  im.src = cutout(id, w <= 600)
  const p = (im.decode ? im.decode() : new Promise((r) => { im.onload = r })).catch(() => {})
  cache.set(key, p)
  return p
}

export default function Img({ id, w = 800, alt = '', className = '', eager = false, style, sizes }) {
  const [loaded, setLoaded] = useState(false)
  const ref = useCallback((el) => {
    if (el?.complete && el.naturalWidth) setLoaded(true)
  }, [])
  return (
    <span className={`img ${loaded ? 'img--loaded' : ''} ${className}`} style={style}>
      <img
        ref={ref}
        src={cutout(id, w <= 600)}
        srcSet={setFor(id)}
        sizes={sizesFor(w, sizes)}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        draggable={false}
        onLoad={() => setLoaded(true)}
      />
    </span>
  )
}
