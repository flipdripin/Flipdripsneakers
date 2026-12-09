import { useCallback, useState } from 'react'
import { photo } from '../data/products'

// Photo with a shimmer placeholder that fades in once decoded.
export const srcSetFor = (id, w, h) =>
  `${photo(id, w, h)} 1x, ${photo(id, Math.round(w * 1.6), h ? Math.round(h * 1.6) : undefined)} 2x`

// Warm the browser cache so an image is ready before it is shown.
export function preload(id, w, h) {
  const im = new Image()
  im.srcset = srcSetFor(id, w, h)
  im.src = photo(id, w, h)
}

export default function Img({ id, w = 800, h, alt = '', className = '', eager = false, style }) {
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
        srcSet={srcSetFor(id, w, h)}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        draggable={false}
        onLoad={() => setLoaded(true)}
      />
    </span>
  )
}
