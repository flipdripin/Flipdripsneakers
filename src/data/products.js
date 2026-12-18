import { SIZE_CHARTS } from './sizeCharts'

// ── Catalogue ────────────────────────────────────────────────────────────────
// Loaded once, before the app renders (top-level await), so every page can keep using
// PRODUCTS / findById synchronously. /api/catalog builds it live from the database (what the
// admin portal edits, cached ~1 minute); /catalog.json is the static copy from the last import,
// used if the API is unreachable.
async function fetchJson(url) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${url} ${res.status}`)
  const data = await res.json()
  if (!Array.isArray(data.products) || !data.products.length) throw new Error(`${url} empty`)
  return data
}
async function loadCatalog() {
  try {
    return await fetchJson('/api/catalog')
  } catch (e) {
    console.warn('[FlipDrip] live catalogue unavailable, using the static copy:', e.message)
  }
  try {
    return await fetchJson('/catalog.json')
  } catch (e) {
    console.warn('[FlipDrip] catalogue failed to load:', e.message)
    return { cdn: '', products: [] }
  }
}

const raw = await loadCatalog()
const full = (u) => (u.startsWith('~') ? raw.cdn + u.slice(1) : u)

export const PRODUCTS = raw.products.map((r) => {
  const sizes = r.z.map(([label, uk, price, mrp, ok]) => ({ label, uk, price, mrp, ok: !!ok }))
  // Sneakers come in sizes ("UK 9"); other gear (MorningBlues audio) in options ("Record Speaker").
  const sized = sizes.some((s) => /^(UK|US|EU)\b/.test(s.label))
  // One photo per shoe (only the first image is shown); gear keeps its full photo set.
  const gallery = (sized ? r.g.slice(0, 1) : r.g).map(full)
  return {
    id: r.i,
    slug: r.s,
    name: r.n,
    brand: r.b,
    line: r.l,
    category: r.c,
    colorway: r.w || '',
    price: r.p,
    mrp: r.m,
    image: gallery[0],
    gallery,
    sizes,
    sized,
    // The one choice is picked for you when there is nothing to choose ("Standard").
    single: !sized && sizes.length === 1,
    soldOut: sizes.filter((s) => !s.ok).map((s) => s.label),
    inStock: sizes.some((s) => s.ok),
    priceVaries: new Set(sizes.filter((s) => s.ok).map((s) => s.price)).size > 1,
    tags: r.t,
    published: r.d,
  }
})
const byId = new Map(PRODUCTS.map((p) => [p.id, p]))
const bySlug = new Map(PRODUCTS.map((p) => [p.slug, p]))

// ── Editorial photos (Unsplash, served as cutouts from /public/shoes) ─────────
export const LIFESTYLE = {
  jordanFeet: '1556906781-9a412961c28c',
  jordanSky: '1767684807239-56bf9d81be4a',
  courtLow: '1695643912330-f07fd5b3fc59',
  spezialFeet: '1771781803566-692e9dd39e2f',
  nbFeet: '1559745206-ca4056293ddc',
  nbBench: '1675449257797-3661354024f4',
  nbShadow: '1659738495795-f0aef20e809c',
  wall: '1689830570678-956587526e75',
  runners: '1590333748338-d629e4564ad9',
  roadRun: '1571008887538-b36bb32f4571',
  desertRun: '1581889470536-467bdbe30cd0',
  af1Grass: '1771726588700-e3baad15ae16',
  deerupt: '1562183241-b937e95585b6',
}

// UK sizes offered in the size filter and the profile "my size" picker.
export const SIZES = [3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10, 10.5, 11, 11.5, 12, 13]
// Rows shown in the size-guide tables (the charts cover UK 6–12).
export const CHART_SIZES = [6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10, 10.5, 11, 12]

const firstImage = (match) => (PRODUCTS.find((p) => p.inStock && match(p)) || PRODUCTS.find(match))?.image

// ── Brands: every brand in the catalogue, biggest first ──────────────────────
const TAGLINES = {
  Jordan: 'Flight heritage', Nike: 'Just the classics', Adidas: 'Three stripes, all eras', 'New Balance': 'Made for the grey days',
  On: 'Swiss-engineered run', Yeezy: 'Foam, knit and hype', Salomon: 'Trail to street', Puma: 'Forever faster', Vans: 'Off the wall',
  ASICS: 'Gel, since forever', Hoka: 'Max cushion', 'Onitsuka Tiger': 'Tokyo heritage', Saucony: 'Run your world',
  'Louis Vuitton': 'Maison grails', Hermès: 'Paris, quietly', Dior: 'Couture kicks', 'Loro Piana': 'Quiet luxury',
}
const BRAND_ART = { Nike: '1542291026-7eec264c27ff', Jordan: '1552346154-21d32810aba3', Adidas: '1718220095476-7916e897fc55', 'New Balance': '1621315271772-28b1f3a5df87', Puma: '1608231387042-66d1773070a5', Vans: '1525966222134-fcfa99b8ae77' }
const brandCounts = PRODUCTS.reduce((m, p) => m.set(p.brand, (m.get(p.brand) || 0) + 1), new Map())
export const BRANDS = [...brandCounts.entries()]
  .sort((a, b) => b[1] - a[1])
  .map(([name, count]) => ({ name, count, tagline: TAGLINES[name] || `${count} styles`, image: BRAND_ART[name] || firstImage((p) => p.brand === name) }))
export const TOP_BRANDS = BRANDS.slice(0, 8)

// ── Categories ───────────────────────────────────────────────────────────────
const CATEGORY_ART = { Lifestyle: '1600185365483-26d7a4cc7519', Basketball: '1656944227421-416b1d2186c9', Running: '1491553895911-0055eca6402d', 'Retro Runner': '1667453799963-5509cd48986a', 'Hi-Tops': '1512374382149-233c42b6a83b', Training: '1606107557195-0e29a4b5b4aa' }
export const CATEGORIES = ['Lifestyle', 'Running', 'Hi-Tops', 'Basketball', 'Retro Runner', 'Training', 'Slides', 'Luxury']
  .map((name) => ({ name, image: CATEGORY_ART[name] || firstImage((p) => p.category === name), count: PRODUCTS.filter((p) => p.category === name).length }))
  .filter((c) => c.count)

// ── Search ───────────────────────────────────────────────────────────────────
// Every word must start a word of the product (name, brand, line, category, colour), so
// "cloud 5" finds Cloud 5s but not a Cloudmonster that happens to contain a 5.
const words = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(Boolean)
const tokens = new Map(PRODUCTS.map((p) => [p.id, words(`${p.name} ${p.brand} ${p.line || ''} ${p.category} ${p.colorway}`)]))
export const matches = (p, query) => {
  const q = words(query || '')
  if (!q.length) return true
  const t = tokens.get(p.id) || []
  return q.every((w) => t.some((x) => x.startsWith(w)))
}

// ── Helpers ──────────────────────────────────────────────────────────────────
export const discount = (p) => (p.mrp > p.price ? Math.round(((p.mrp - p.price) / p.mrp) * 100) : 0)
export const findBySlug = (slug) => bySlug.get(slug)
export const findById = (id) => byId.get(Number(id))
export const fullName = (p) => (p.name.toLowerCase().startsWith(p.brand.toLowerCase()) ? p.name : `${p.brand} ${p.name}`)

// One size of a product, by its label ("UK 9"). Older carts stored bare numbers, so 9 → "UK 9".
export const sizeLabel = (s) => (s == null ? '' : /^\d+(\.\d+)?$/.test(String(s)) ? `UK ${s}` : String(s))
export const sizeOf = (p, label) => p?.sizes.find((s) => s.label === sizeLabel(label))
export const priceFor = (p, label) => sizeOf(p, label)?.price ?? p.price
export const mrpFor = (p, label) => Math.max(sizeOf(p, label)?.mrp ?? p.mrp, priceFor(p, label))
// Short label for tight size grids: "UK 9" → "9", "UK 1 (Kids)" → "1K", "UK 7 (EU 41)" → "7".
export const shortSize = (label) =>
  label.replace(/^UK (\d+(?:\.5)?) \(Kids\)$/, '$1K').replace(/^UK (\d+(?:\.5)?)( \(EU [^)]+\))?$/, '$1')

export const formatINR = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)

// A size in UK / US / EU using that brand's own chart (see sizeCharts.js). Sizes the chart
// does not cover (EU-only, kids, very small or large) are shown as listed.
export const hasChart = (brand) => !!SIZE_CHARTS[brand]
export const sizeIn = (size, system, brand) => {
  const row = size.uk != null && SIZE_CHARTS[brand]?.chart[size.uk]
  return system !== 'UK' && row ? row[system] : shortSize(size.label)
}
export const DELIVERY = { min: 15, max: 25, label: '15–25 days' }

// Store settings, edited in the admin portal (Settings). Defaults apply until then.
const S = raw.settings || {}
const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d)
export const FREE_SHIPPING_OVER = num(S.free_shipping_over, 5000)
export const SHIPPING_FEE = num(S.shipping_fee, 199)
export const ANNOUNCEMENTS = Array.isArray(S.announcements) && S.announcements.length ? S.announcements : [
  '100% authentic, 9-step legit check',
  `Free shipping over ${new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(FREE_SHIPPING_OVER)}`,
  'Use code KICK10 for 10% off',
  'Delivery across India in 15–25 days',
  'Partial COD: 50% advance, rest on delivery',
]
// Discount a checked promo code gives on a subtotal (the database applies the same rule at checkout).
export const promoDiscount = (info, subtotal) => {
  if (!info || subtotal < (info.min || 0)) return 0
  let v = info.kind === 'percent' ? Math.round((subtotal * info.value) / 100) : info.value
  if (info.max) v = Math.min(v, info.max)
  return Math.min(v, subtotal)
}
