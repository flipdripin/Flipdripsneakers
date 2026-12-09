// Demo catalogue. Photos are free-licence images from Unsplash (unsplash.com/license),
// served from their CDN. Product names follow what is in each photo.

export const photo = (id, w = 800, h) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}${h ? `&h=${h}` : ''}&q=80`

// Editorial / on-feet shots used in heroes, banners and product galleries.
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

export const SIZES = [6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10, 10.5, 11, 12] // UK

export const BRANDS = [
  { name: 'Nike', tagline: 'Just the classics', image: '1542291026-7eec264c27ff', count: 0 },
  { name: 'Jordan', tagline: 'Flight heritage', image: '1552346154-21d32810aba3', count: 0 },
  { name: 'Adidas', tagline: 'Three stripes, all eras', image: '1718220095476-7916e897fc55', count: 0 },
  { name: 'New Balance', tagline: 'Made for the grey days', image: '1621315271772-28b1f3a5df87', count: 0 },
  { name: 'Puma', tagline: 'Forever faster', image: '1608231387042-66d1773070a5', count: 0 },
  { name: 'Vans', tagline: 'Off the wall', image: '1525966222134-fcfa99b8ae77', count: 0 },
]

export const CATEGORIES = [
  { name: 'Lifestyle', image: '1600185365483-26d7a4cc7519' },
  { name: 'Basketball', image: '1656944227421-416b1d2186c9' },
  { name: 'Running', image: '1491553895911-0055eca6402d' },
  { name: 'Retro Runner', image: '1667453799963-5509cd48986a' },
  { name: 'Hi-Tops', image: '1512374382149-233c42b6a83b' },
  { name: 'Training', image: '1606107557195-0e29a4b5b4aa' },
]

const ON_FEET = {
  Nike: [LIFESTYLE.af1Grass, LIFESTYLE.courtLow],
  Jordan: [LIFESTYLE.jordanFeet, LIFESTYLE.jordanSky],
  Adidas: [LIFESTYLE.spezialFeet, LIFESTYLE.deerupt],
  'New Balance': [LIFESTYLE.nbFeet, LIFESTYLE.nbBench],
  Puma: [LIFESTYLE.wall, LIFESTYLE.courtLow],
  Vans: [LIFESTYLE.wall, LIFESTYLE.nbShadow],
}

const p = (o) => ({
  rating: 4.6,
  reviews: 120,
  tags: [],
  soldOut: [],
  ...o,
  gallery: [o.image, ...(o.extra || []), ...ON_FEET[o.brand]],
  slug: `${o.brand === 'Jordan' || o.brand === 'Nike' ? '' : o.brand + ' '}${o.name}`
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
})

export const PRODUCTS = [
  p({ id: 1, name: 'Air Force 1 ’07 Triple White', brand: 'Nike', category: 'Lifestyle', image: '1600269452121-4f2416e55c28', colorway: 'White / White', price: 8495, mrp: 9695, rating: 4.8, reviews: 2400, tags: ['bestseller', 'instant'] }),
  p({ id: 2, name: 'Air Force 1 Low Wheat', brand: 'Nike', category: 'Lifestyle', image: '1549298916-b41d501d3772', colorway: 'Wheat / Flax / Gum', price: 11495, mrp: 12995, rating: 4.7, reviews: 860, tags: ['new'] }),
  p({ id: 3, name: 'Air Force 1 Low Black Utility', brand: 'Nike', category: 'Lifestyle', image: '1543508282-6319a3e2621f', colorway: 'Black / White', price: 9695, mrp: 10795, rating: 4.6, reviews: 540 }),
  p({ id: 4, name: 'Air Force 1 Shadow Pastel', brand: 'Nike', category: 'Lifestyle', image: '1595950653106-6c9ebd614d3a', colorway: 'Pale Ivory / Pastel Multi', price: 10295, mrp: 11895, rating: 4.7, reviews: 690, tags: ['new'], soldOut: [10, 11, 12] }),
  p({ id: 5, name: 'Air Force 1 Mid ’07 White', brand: 'Nike', category: 'Hi-Tops', image: '1512374382149-233c42b6a83b', colorway: 'White / White', price: 10795, mrp: 10795, rating: 4.6, reviews: 410 }),
  p({ id: 6, name: 'Air Max 1 Bright Crimson', brand: 'Nike', category: 'Lifestyle', image: '1600185365926-3a2ce3cdb9eb', colorway: 'Summit White / Bright Crimson', price: 12995, mrp: 14995, rating: 4.8, reviews: 1200, tags: ['bestseller'] }),
  p({ id: 7, name: 'Air Max SC Crimson Tint', brand: 'Nike', category: 'Running', image: '1600185365483-26d7a4cc7519', colorway: 'White / Crimson Tint', price: 6995, mrp: 7495, rating: 4.5, reviews: 380, tags: ['instant'] }),
  p({ id: 8, name: 'Free RN Flyknit University Red', brand: 'Nike', category: 'Running', image: '1542291026-7eec264c27ff', colorway: 'University Red / White', price: 9995, mrp: 11995, rating: 4.7, reviews: 1800, tags: ['bestseller'] }),
  p({ id: 9, name: 'SuperRep Go Volt', brand: 'Nike', category: 'Training', image: '1606107557195-0e29a4b5b4aa', colorway: 'Volt / Black', price: 7495, mrp: 9695, rating: 4.5, reviews: 260, tags: ['new'] }),
  p({ id: 10, name: 'Zoom Fly Smoke Grey', brand: 'Nike', category: 'Running', image: '1491553895911-0055eca6402d', colorway: 'Smoke Grey / Black', price: 13995, mrp: 15995, rating: 4.6, reviews: 310 }),
  p({ id: 11, name: 'Kyrie 7 Black White', brand: 'Nike', category: 'Basketball', image: '1605348532760-6753d2c43329', colorway: 'Black / White', price: 11995, mrp: 13995, rating: 4.7, reviews: 450 }),
  p({ id: 12, name: 'Air Jordan 1 High Panda', brand: 'Jordan', category: 'Hi-Tops', image: '1787461361732-b147a1a2d886', colorway: 'Black / White', price: 18995, mrp: 22995, rating: 4.9, reviews: 3200, tags: ['hype', 'bestseller'], soldOut: [6, 6.5, 11] }),
  p({ id: 13, name: 'Air Jordan 1 Low Gym Red', brand: 'Jordan', category: 'Basketball', image: '1656944227421-416b1d2186c9', colorway: 'White / Gym Red / Black', price: 10995, mrp: 11495, rating: 4.8, reviews: 1500, tags: ['bestseller', 'instant'] }),
  p({ id: 14, name: 'Air Jordan 1 Low Bred Toe', brand: 'Jordan', category: 'Basketball', image: '1552346154-21d32810aba3', colorway: 'Black / Gym Red / White', price: 12495, mrp: 14995, rating: 4.8, reviews: 980, tags: ['hype'], soldOut: [7.5, 12] }),
  p({ id: 15, name: 'Air Jordan 1 Low Shattered Backboard', brand: 'Jordan', category: 'Lifestyle', image: '1556906781-9a412961c28c', colorway: 'Black / Starfish / White', price: 13995, mrp: 16995, rating: 4.9, reviews: 640, tags: ['new', 'hype'], soldOut: [6, 12] }),
  p({ id: 16, name: 'Samba OG Cloud White Gum', brand: 'Adidas', category: 'Lifestyle', image: '1718220095476-7916e897fc55', colorway: 'Cloud White / Core Black / Gum', price: 10999, mrp: 10999, rating: 4.8, reviews: 2100, tags: ['bestseller', 'instant'] }),
  p({ id: 17, name: 'Handball Spezial Earth Brown', brand: 'Adidas', category: 'Lifestyle', image: '1774200449073-14837773dcf2', colorway: 'Earth Brown / Cream / Gum', price: 9999, mrp: 10999, rating: 4.7, reviews: 720, tags: ['new'] }),
  p({ id: 18, name: 'Superstar Cloud White Core Black', brand: 'Adidas', category: 'Lifestyle', image: '1593287073863-c992914cb3e3', colorway: 'Cloud White / Core Black', price: 8999, mrp: 9999, rating: 4.7, reviews: 1900, tags: ['bestseller'] }),
  p({ id: 19, name: 'Top Ten Hi White Black', brand: 'Adidas', category: 'Hi-Tops', image: '1651013691313-81b822df0044', colorway: 'Cloud White / Core Black', price: 9499, mrp: 11999, rating: 4.5, reviews: 230 }),
  p({ id: 20, name: 'Gazelle Indoor Mint Pink', brand: 'Adidas', category: 'Lifestyle', image: '1725900351486-f342d4743c1b', colorway: 'Mint / Semi Pink / Gum', price: 10999, mrp: 11999, rating: 4.6, reviews: 410, tags: ['new'] }),
  p({ id: 21, name: 'Adizero Blue Rush', brand: 'Adidas', category: 'Running', image: '1691067951700-138ca8f4841f', colorway: 'Blue Rush / Solar Red', price: 11999, mrp: 14999, rating: 4.6, reviews: 280, tags: ['instant'] }),
  p({ id: 22, name: 'Superstar Collegiate Navy', brand: 'Adidas', category: 'Lifestyle', image: '1711719745936-ff93f602246e', colorway: 'Cloud White / Collegiate Navy', price: 8999, mrp: 8999, rating: 4.6, reviews: 520 }),
  p({ id: 23, name: '574 Grey Day', brand: 'New Balance', category: 'Retro Runner', image: '1621315271772-28b1f3a5df87', colorway: 'Grey / White', price: 8999, mrp: 9999, rating: 4.7, reviews: 1600, tags: ['bestseller', 'instant'] }),
  p({ id: 24, name: '247 Olive Surplus', brand: 'New Balance', category: 'Retro Runner', image: '1539185441755-769473a23570', colorway: 'Olive / Navy', price: 7999, mrp: 9999, rating: 4.5, reviews: 330 }),
  p({ id: 25, name: '2002R Grey Purple', brand: 'New Balance', category: 'Retro Runner', image: '1667453799963-5509cd48986a', colorway: 'Rain Cloud / Purple', price: 14999, mrp: 16999, rating: 4.7, reviews: 290, tags: ['new'] }),
  p({ id: 26, name: '327 Pink Moonbeam', brand: 'New Balance', category: 'Retro Runner', image: '1551107696-a4b0c5a0d9a2', colorway: 'Moonbeam / Pink Haze', price: 9999, mrp: 10999, rating: 4.6, reviews: 450 }),
  p({ id: 27, name: '9060 Rain Cloud Red', brand: 'New Balance', category: 'Retro Runner', image: '1610630879511-3f6a23c19a02', colorway: 'Rain Cloud / Team Red', price: 16999, mrp: 17999, rating: 4.8, reviews: 520, tags: ['hype'] }),
  p({ id: 28, name: '2002R Teal Sea Salt', brand: 'New Balance', category: 'Retro Runner', image: '1628429437853-40ec8ebe3386', colorway: 'Vintage Teal / Sea Salt', price: 14999, mrp: 14999, rating: 4.7, reviews: 210, tags: ['new'] }),
  p({ id: 29, name: 'Smash v2 Leather White', brand: 'Puma', category: 'Lifestyle', image: '1608231387042-66d1773070a5', colorway: 'Puma White / Puma White', price: 4499, mrp: 5999, rating: 4.4, reviews: 880, tags: ['instant'] }),
  p({ id: 30, name: 'RS-X Peach Cream', brand: 'Puma', category: 'Retro Runner', image: '1608667508764-33cf0726b13a', colorway: 'Peach / Cream / White', price: 8999, mrp: 10999, rating: 4.5, reviews: 260 }),
  p({ id: 31, name: 'Old Skool Burgundy', brand: 'Vans', category: 'Lifestyle', image: '1525966222134-fcfa99b8ae77', colorway: 'Port Royale / True White', price: 5999, mrp: 6499, rating: 4.7, reviews: 2300, tags: ['bestseller'] }),
  // ── added drop ──
  p({ id: 32, name: 'Air Jordan 1 Retro High Off-White Chicago', brand: 'Jordan', category: 'Hi-Tops', image: '1695748966450-3abe5c25b481', colorway: 'White / Varsity Red / Black', price: 249995, mrp: 249995, rating: 4.9, reviews: 2800, tags: ['hype', 'bestseller'], soldOut: [6, 6.5, 12] }),
  p({ id: 33, name: 'Air Jordan 1 Mid Smoke Grey', brand: 'Jordan', category: 'Hi-Tops', image: '1771445653477-8af04719436e', colorway: 'Light Smoke Grey / Black / White', price: 11995, mrp: 12995, rating: 4.7, reviews: 1300, tags: ['instant'] }),
  p({ id: 34, name: 'Air Jordan 1 High Black Toe', brand: 'Jordan', category: 'Hi-Tops', image: '1597045566677-8cf032ed6634', colorway: 'Black / White / Varsity Red', price: 27995, mrp: 31995, rating: 4.8, reviews: 940, tags: ['hype', 'new'], soldOut: [7, 11] }),
  p({ id: 35, name: 'Air Jordan 1 High Fire Red Cement', brand: 'Jordan', category: 'Hi-Tops', image: '1663856548834-3b5814f6dc11', colorway: 'Fire Red / Cement Grey / Black', price: 21995, mrp: 24995, rating: 4.7, reviews: 410, tags: ['new'] }),
  p({ id: 36, name: 'Air Jordan 1 High Lost & Found', brand: 'Jordan', category: 'Hi-Tops', image: '1695697104675-429f5fcdede6', colorway: 'Varsity Red / Sail / Black', price: 29995, mrp: 34995, rating: 4.9, reviews: 1600, tags: ['hype', 'bestseller'], soldOut: [6, 12] }),
  p({ id: 37, name: 'Air Jordan 1 High Taxi', brand: 'Jordan', category: 'Hi-Tops', image: '1661324257527-ce9379163e1b', colorway: 'Taxi / Black / Sail', price: 17995, mrp: 19995, rating: 4.7, reviews: 520, tags: ['instant'] }),
  p({ id: 38, name: 'Air Jordan 1 Mid Sail Gym Red', brand: 'Jordan', category: 'Basketball', image: '1686931463322-916e93213d86', colorway: 'Sail / Gym Red / Black', price: 12495, mrp: 12995, rating: 4.6, reviews: 380, tags: ['instant'] }),
  p({ id: 39, name: 'Air Jordan 1 High Fearless', brand: 'Jordan', category: 'Hi-Tops', image: '1657801566558-23dcdee5a7b5', colorway: 'University Red / Blue / White', price: 24995, mrp: 29995, rating: 4.8, reviews: 300, tags: ['new', 'hype'], soldOut: [6.5, 10.5] }),
  p({ id: 40, name: 'Dunk Low Black White', brand: 'Nike', category: 'Lifestyle', image: '1696954895451-701b481056d8', colorway: 'Black / White', price: 9695, mrp: 10795, rating: 4.7, reviews: 1700, tags: ['bestseller', 'instant'] }),
  p({ id: 41, name: 'Dunk Low Orange Pearl', brand: 'Nike', category: 'Lifestyle', image: '1692620334820-355161f652a8', colorway: 'Orange / Worn Blue / Sail', price: 10295, mrp: 11895, rating: 4.6, reviews: 420, tags: ['new'] }),
  p({ id: 42, name: 'SB Dunk Low Multicolour', brand: 'Nike', category: 'Lifestyle', image: '1605771943938-9bce3f19dbc7', colorway: 'Teal / Gold / Black', price: 15995, mrp: 18995, rating: 4.8, reviews: 260, tags: ['hype', 'new'], soldOut: [6, 12] }),
  p({ id: 43, name: 'Dunk Low Grey Fog', brand: 'Nike', category: 'Lifestyle', image: '1623684225794-a8f1f5037f5c', colorway: 'Grey Fog / White', price: 9695, mrp: 9695, rating: 4.6, reviews: 980, tags: ['bestseller', 'instant'] }),
  p({ id: 44, name: 'Dunk High Sunset Pulse', brand: 'Nike', category: 'Hi-Tops', image: '1584735175315-9d5df23860e6', colorway: 'Sail / Sunset Pulse / Black', price: 11495, mrp: 12995, rating: 4.5, reviews: 210 }),
  p({ id: 45, name: 'SB Dunk Low Orange Suede', brand: 'Nike', category: 'Lifestyle', image: '1679111513962-762e14317937', colorway: 'Safety Orange / Gum', price: 13995, mrp: 15995, rating: 4.7, reviews: 190, tags: ['new'] }),
  p({ id: 46, name: 'Blazer Low ’77 Sail', brand: 'Nike', category: 'Lifestyle', image: '1750929471162-c8b9a7e3613b', colorway: 'Sail / Light Bone', price: 7495, mrp: 8295, rating: 4.5, reviews: 640, tags: ['instant'] }),
  p({ id: 47, name: 'Dunk High Game Royal', brand: 'Nike', category: 'Hi-Tops', image: '1615451210353-cbcf249f392a', colorway: 'Game Royal / White', price: 11995, mrp: 12995, rating: 4.6, reviews: 330 }),
  p({ id: 48, name: 'SB Dunk Low Orange Teal', brand: 'Nike', category: 'Lifestyle', image: '1692620334814-9ebda2153f49', colorway: 'Pale Teal / Safety Orange', price: 16995, mrp: 19995, rating: 4.8, reviews: 150, tags: ['hype'], soldOut: [7, 7.5] }),
  p({ id: 49, name: 'Dunk Low Mint Jade', brand: 'Nike', category: 'Lifestyle', image: '1692482386532-7a3c6a051144', colorway: 'Mint Foam / Jade', price: 9995, mrp: 10795, rating: 4.6, reviews: 280, tags: ['new'] }),
  p({ id: 50, name: 'Dunk Low Chile Red', brand: 'Nike', category: 'Lifestyle', image: '1592962879424-fab5e296b7d9', colorway: 'Chile Red / Black', price: 10295, mrp: 10795, rating: 4.6, reviews: 360, tags: ['bestseller'] }),
  p({ id: 51, name: 'Dunk Low Cacao Wow', brand: 'Nike', category: 'Lifestyle', image: '1693115297088-bf53ff941cd9', colorway: 'Cacao Wow / Sail', price: 10795, mrp: 11895, rating: 4.7, reviews: 520, tags: ['bestseller', 'instant'] }),
  p({ id: 52, name: '480 White Black', brand: 'New Balance', category: 'Lifestyle', image: '1582076197780-20fab84bc271', colorway: 'White / Black', price: 8999, mrp: 9999, rating: 4.6, reviews: 310, tags: ['new', 'instant'] }),
  p({ id: 53, name: 'Fresh Foam 880 White Gold', brand: 'New Balance', category: 'Running', image: '1714158508782-dc8393449f7c', colorway: 'White / Gold / Grey', price: 13999, mrp: 15999, rating: 4.7, reviews: 260 }),
  p({ id: 54, name: '327 Vintage Orange', brand: 'New Balance', category: 'Retro Runner', image: '1593169158019-e33d5a325c4c', colorway: 'Vintage Orange / Sea Salt', price: 9999, mrp: 10999, rating: 4.6, reviews: 370, tags: ['bestseller'] }),
  p({ id: 55, name: '237 Grey Sky', brand: 'New Balance', category: 'Retro Runner', image: '1542272604-78d13c1f741a', colorway: 'Rain Cloud / Sky Blue', price: 7999, mrp: 8999, rating: 4.5, reviews: 240, tags: ['instant'] }),
  p({ id: 56, name: '574 Lilac Glow', brand: 'New Balance', category: 'Retro Runner', image: '1662569147974-e1d38128cc02', colorway: 'Lilac / Sea Salt', price: 8499, mrp: 9999, rating: 4.6, reviews: 290, tags: ['new'] }),
  p({ id: 57, name: 'Fresh Foam Hierro Black', brand: 'New Balance', category: 'Running', image: '1738951878885-407c329b80eb', colorway: 'Black / Gum', price: 12999, mrp: 14999, rating: 4.7, reviews: 180 }),
  p({ id: 58, name: 'Cali Dream Pastel', brand: 'Puma', category: 'Lifestyle', image: '1680204101400-aeac783c9d87', colorway: 'White / Pastel Multi', price: 7999, mrp: 8999, rating: 4.5, reviews: 300, tags: ['new'] }),
  p({ id: 59, name: 'Court Classic White Gold', brand: 'Puma', category: 'Lifestyle', image: '1715003132895-b10a23d3c90f', colorway: 'White / Gold', price: 5999, mrp: 6999, rating: 4.4, reviews: 420, tags: ['instant'] }),
  p({ id: 60, name: 'Rider FV Pink Black', brand: 'Puma', category: 'Retro Runner', image: '1604868189265-219ba7bf7ea3', colorway: 'White / Pink / Black', price: 7499, mrp: 8999, rating: 4.5, reviews: 180, tags: ['new'] }),
  p({ id: 61, name: 'RS-Z Grey Navy', brand: 'Puma', category: 'Retro Runner', image: '1715773150368-55945728385a', colorway: 'Grey Violet / Peacoat', price: 8999, mrp: 10999, rating: 4.5, reviews: 210 }),
  p({ id: 62, name: 'Suede Classic Burgundy', brand: 'Puma', category: 'Lifestyle', image: '1626298038175-e9f383124e1f', colorway: 'Burgundy / White', price: 6499, mrp: 7499, rating: 4.7, reviews: 1400, tags: ['bestseller', 'instant'] }),
  p({ id: 63, name: 'Suede Classic Navy', brand: 'Puma', category: 'Lifestyle', image: '1545289414-1c3cb1c06238', colorway: 'Peacoat / White', price: 6499, mrp: 7499, rating: 4.6, reviews: 980, tags: ['instant'] }),
  p({ id: 64, name: 'R78 Navy Lime', brand: 'Puma', category: 'Running', image: '1715692965448-770874c71e7c', colorway: 'Peacoat / Lime / Grey', price: 5999, mrp: 7999, rating: 4.4, reviews: 260 }),
  p({ id: 65, name: 'Future Rider White Red', brand: 'Puma', category: 'Retro Runner', image: '1676379748664-86dc37244f6b', colorway: 'White / High Risk Red', price: 7999, mrp: 8999, rating: 4.5, reviews: 230, tags: ['bestseller'] }),
  p({ id: 66, name: 'Suede Classic Grey', brand: 'Puma', category: 'Lifestyle', image: '1680254418556-3980c19d4304', colorway: 'Steeple Grey / White', price: 6499, mrp: 6999, rating: 4.6, reviews: 710 }),
]

for (const b of BRANDS) b.count = PRODUCTS.filter((x) => x.brand === b.name).length

export const discount = (p) => (p.mrp > p.price ? Math.round(((p.mrp - p.price) / p.mrp) * 100) : 0)
export const findBySlug = (slug) => PRODUCTS.find((x) => x.slug === slug)
export const findById = (id) => PRODUCTS.find((x) => x.id === id)
export const fullName = (p) => (p.brand === 'Jordan' || p.name.startsWith(p.brand) ? p.name : `${p.brand} ${p.name}`)

export const formatINR = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)

// UK -> US (men) / EU / cm, close enough for a size guide
export const sizeIn = (uk, system) => {
  if (system === 'US') return uk + 1
  if (system === 'EU') return Math.round((uk + 33.5) * 2) / 2
  return uk
}
export const ukToCm = (uk) => (22.8 + uk * 0.85).toFixed(1)

export const FREE_SHIPPING_OVER = 5000
export const SHIPPING_FEE = 199
export const PROMO_CODES = {
  KICK10: { label: '10% off your order', pct: 10 },
  VAULT500: { label: '₹500 off orders over ₹10,000', flat: 500, min: 10000 },
}
