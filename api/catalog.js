// GET /api/catalog → the live catalogue in the compact shape of public/catalog.json, built from the
// database, so changes made in the admin portal reach the shop within about a minute (CDN cache).
// Also returns the store settings (announcement bar, shipping). Read-only, public data only.
import { createClient } from '@supabase/supabase-js'

const CDN = 'https://cdn.shopify.com/s/files/1/0360/6491/9692/files/'
const COLS = 'id,slug,name,brand,line,category,colorway,price,mrp,image,gallery,sizes,tags,published_at'
const short = (u) => (u.startsWith(CDN) ? '~' + u.slice(CDN.length) : u)
const ukOf = (label) => {
  if (/kids|\(gs\)|\(td\)|\(ps\)/i.test(label)) return null
  const m = /^UK (\d{1,2}(?:\.5)?)\b/.exec(label)
  return m ? Number(m[1]) : null
}
const DEFAULTS = { announcements: [], free_shipping_over: 5000, shipping_fee: 199, sale_percent: 0 }
// Store-wide sale (Admin → Settings): same rounding as place_order in supabase/sale.sql,
// so the price shown is the price charged. The old price stays as the struck-through MRP.
const saleOf = (v) => Math.min(Math.max(Math.round(Number(v) || 0), 0), 90)
const cut = (price, pct) => (pct ? Math.round((price * (100 - pct)) / 100) : price)

export async function GET() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const key = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY
  if (!url || !key) return send({ error: 'Catalogue not configured' }, 503)
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })

  const rows = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from('products').select(COLS).eq('active', true).order('id', { ascending: false }).range(from, from + 999)
    if (error) return send({ error: error.message }, 502)
    rows.push(...data)
    if (data.length < 1000) break
  }

  const settings = { ...DEFAULTS }
  const { data: srows } = await db.from('settings').select('key,value') // missing table → defaults
  for (const r of srows || []) settings[r.key] = r.value

  const sale = saleOf(settings.sale_percent)
  settings.sale_percent = sale
  const products = rows.map((r) => {
    const sizes = (r.sizes || []).map((z) => [z.s, ukOf(z.s), cut(z.p, sale), Math.max(z.m || 0, z.p), z.ok ? 1 : 0])
    const open = sizes.filter((z) => z[4])
    const pool = open.length ? open : sizes
    const cheapest = pool.length ? pool.reduce((a, b) => (b[2] < a[2] ? b : a)) : null
    const gallery = (r.gallery?.length ? r.gallery : r.image ? [r.image] : []).map(short)
    const tags = (r.tags || []).filter((t) => t !== 'soldout')
    if (sizes.length && !open.length) tags.push('soldout')
    return {
      i: r.id, s: r.slug, n: r.name, b: r.brand, l: r.line || null, c: r.category, w: r.colorway || null,
      p: cheapest ? cheapest[2] : cut(r.price, sale), m: cheapest ? cheapest[3] : Math.max(r.mrp || 0, r.price), g: gallery, z: sizes, t: tags,
      d: (r.published_at || '').slice(0, 10),
    }
  })
  // Same order as the import: in stock first, best sellers, then newest.
  products.sort((a, b) => (a.t.includes('soldout') - b.t.includes('soldout')) || (b.t.includes('bestseller') - a.t.includes('bestseller')) || (b.d > a.d ? 1 : b.d < a.d ? -1 : 0) || b.i - a.i)

  return send({ cdn: CDN, products, settings }, 200, 'public, max-age=0, s-maxage=60, stale-while-revalidate=86400')
}

const send = (body, status, cache = 'no-store') =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': cache } })
