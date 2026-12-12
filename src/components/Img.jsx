import { useCallback, useState } from 'react'

// Two kinds of image ids:
//  • product photos: full URLs on Shopify's CDN (white background). Resized by the CDN with
//    ?width=, which also serves AVIF/WebP to browsers that take it.
//  • editorial shots: Unsplash ids served as background-free cutouts from /public/shoes
//    (-sm = 600px, full = 1400px).
const isUrl = (id) => typeof id === 'string' && /^https?:\/\//.test(id)
export const cutout = (id, small) => `/shoes/${id}${small ? '-sm' : ''}.webp`
const cdn = (url, w) => `${url}${url.includes('?') ? '&' : '?'}width=${w}`
const CDN_WIDTHS = [300, 600, 900, 1400]

const srcFor = (id, w) => (isUrl(id) ? cdn(id, CDN_WIDTHS.find((x) => x >= Math.min(w, 1400)) || 1400) : cutout(id, w <= 600))
const setFor = (id) => (isUrl(id) ? CDN_WIDTHS.map((x) => `${cdn(id, x)} ${x}w`).join(', ') : `${cutout(id, true)} 600w, ${cutout(id)} 1400w`)
const sizesFor = (w, sizes) => sizes || `${Math.min(w, 1400)}px`

// Kept for callers that still pass a full-bleed sizes string.
export const responsiveSet = (id) => setFor(id)
export const srcSetFor = (id) => setFor(id)

const cache = new Map()
// Warm the browser cache so an image is ready before it is shown.
// Resolves once the image is downloaded and decoded (never rejects).
export function preload(id, w = 800, h, sizes) {
  if (!id) return Promise.resolve()
  const key = `${id}|${w}|${sizes || ''}`
  if (cache.has(key)) return cache.get(key)
  const im = new Image()
  im.sizes = sizesFor(w, sizes)
  im.srcset = setFor(id)
  im.src = srcFor(id, w)
  const p = (im.decode ? im.decode() : new Promise((r) => { im.onload = r })).catch(() => {})
  cache.set(key, p)
  return p
}

export default function Img({ id, w = 800, alt = '', className = '', eager = false, style, sizes }) {
  const [loaded, setLoaded] = useState(false)
  const ref = useCallback((el) => {
    if (el?.complete && el.naturalWidth) setLoaded(true)
  }, [])
  if (!id) return <span className={`img img--loaded ${className}`} style={style} />
  return (
    <span className={`img ${isUrl(id) ? 'img--photo' : ''} ${loaded ? 'img--loaded' : ''} ${className}`} style={style}>
      <img
        ref={ref}
        src={srcFor(id, w)}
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
