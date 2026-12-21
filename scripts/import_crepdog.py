#!/usr/bin/env python3
"""
Turn scrape_shopify.py's export into FlipDrip's catalogue.

  python3 scripts/import_crepdog.py            # writes public/catalog.json
  python3 scripts/import_crepdog.py --push     # ...and upserts every product into Supabase

--push needs VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env, and supabase/catalog.sql run once.
Products that are no longer in the export are switched off (active = false), never deleted, so old
orders keep pointing at a real row.

public/catalog.json is what the site loads at startup (no descriptions, to keep it small).
The database gets the full record, including the description and the per-size price list,
and place_order() prices every order from it.
"""
import argparse, json, os, re, ssl, sys, urllib.error, urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CDN = 'https://cdn.shopify.com/s/files/1/0360/6491/9692/files/'  # shortened to "~" in catalog.json

BRANDS = {
    'NIKE AIR JORDAN': ('Jordan', None), 'JORDAN': ('Jordan', None),
    'NIKE': ('Nike', None), 'NIKE DUNK': ('Nike', 'Dunk'), 'NIKE RUNNING': ('Nike', 'Running'),
    'NIKE KIDS': ('Nike', 'Kids'), 'NIKE X OFF WHITE': ('Nike', 'Off-White'),
    'ADIDAS': ('Adidas', None), 'ADIDAS RUNNING': ('Adidas', 'Running'),
    'ADIDAS YEEZY': ('Yeezy', None), 'ADIDAS YEEZY KIDS': ('Yeezy', 'Kids'),
    'ON': ('On', None), 'NEW BALANCE': ('New Balance', None), 'SALOMON': ('Salomon', None),
    'HERMES': ('Hermès', None), 'ONITSUKA': ('Onitsuka Tiger', None), 'ANTA': ('Anta', None),
    'SAUCONY': ('Saucony', None), 'ASICS': ('ASICS', None), 'ASICS RUNNING': ('ASICS', 'Running'),
    'COACH SNEAKER': ('Coach', None), 'VANS': ('Vans', None), 'LI-NING': ('Li-Ning', None),
    'HOKA': ('Hoka', None), 'LORO PIANA': ('Loro Piana', None), 'LOUIS VUITTON': ('Louis Vuitton', None),
    'PUMA': ('Puma', None), 'PUMA RUNNING': ('Puma', 'Running'), 'TIMBERLAND': ('Timberland', None),
    'AMIRI': ('Amiri', None), 'BALENCIAGA': ('Balenciaga', None), 'BROOKS RUNNING': ('Brooks', 'Running'),
    'DIOR': ('Dior', None), 'DYNAFISH': ('Dynafish', None), 'CROCS': ('Crocs', None),
    'CONVERSE': ('Converse', None), 'GUCCI': ('Gucci', None), 'BAPE SLIDES': ('BAPE', 'Slides'),
    'CHLOE': ('Chloé', None), 'GIVENCHY': ('Givenchy', None), 'UGG': ('UGG', None),
    'VERSACE': ('Versace', None), 'CELINE': ('Celine', None), 'MIZUNO': ('Mizuno', None),
    'MSCHF': ('MSCHF', None), 'PALM ANGELS SLIDE': ('Palm Angels', 'Slides'),
}
LUXURY = {'Hermès', 'Louis Vuitton', 'Dior', 'Gucci', 'Balenciaga', 'Amiri', 'Loro Piana', 'Givenchy',
          'Versace', 'Celine', 'Chloé', 'Coach'}
RUN_BRANDS = {'On', 'Hoka', 'Saucony', 'Brooks', 'Mizuno'}
KEEP_UPPER = {'OG', 'SB', 'AJ', 'AJ1', 'AJ4', 'LV', 'UK', 'US', 'EU', 'GS', 'PS', 'TD', 'II', 'III', 'IV', 'VI',
              'GTX', 'SP', 'QS', 'PRM', 'SE', 'LX', 'RS', 'XT', 'ASICS', 'GT', 'NB', 'CDG', 'UGG', 'MSCHF',
              'BAPE', 'KAWS', 'NOCTA', 'ACG', 'TN', 'ZX', 'NMD', 'FOG', 'CPFM', 'OFF', 'W', 'GORE-TEX'}




# FlipDrip sells every pair 5% under the source store's price (Dec 2026). MRP stays as listed.
PRICE_FACTOR = 0.95
# Pairs whose cheapest size is under ₹15,000 (after the 5% cut) go up 40%, MRP included, so the discount badge is unchanged (Dec 2026).
LOW_PRICE_LINE, LOW_PRICE_BUMP = 15000, 1.4

def rebrand(text):
    """The source store's copy names itself ("...only on Crepdog Crew"); FlipDrip shows its own name."""
    return re.sub(r'crep\s*dog(\s+crew)?', 'FlipDrip', text, flags=re.I)

def nice(text):
    """Title-case ALL-CAPS product text; leave mixed-case text alone."""
    text = re.sub(r'\s+', ' ', (text or '').strip())
    if not text or re.search(r'[a-z]', text):
        return text
    out = []
    for w in text.split(' '):
        core = re.sub(r'[^\w\-]', '', w)
        if core.upper() in KEEP_UPPER or re.search(r'\d', core):
            out.append(w)
        elif core.upper() == 'X':
            out.append('x')
        else:
            out.append('-'.join(p[:1].upper() + p[1:].lower() for p in w.split('-')))
    return ' '.join(out)


def size_label(raw):
    s = re.sub(r'\s+', ' ', (raw or '').strip())
    kids = re.search(r'(?i)\(?\s*kids?\s*\)?', s)
    s = re.sub(r'(?i)\(?\s*kids?\s*\)?', '', s).strip()
    s = re.sub(r'(?i)^(UK|EU|US)\s*', lambda m: m.group(1).upper() + ' ', s)
    s = re.sub(r'(?i)\(\s*(EU|US)\s*', lambda m: '(' + m.group(1).upper() + ' ', s)
    s = re.sub(r'\s+\)', ')', s)
    if re.fullmatch(r'\d{1,2}(\.5)?', s):
        s = 'UK ' + s
    return (s + ' (Kids)') if kids else s, bool(kids)


def uk_of(label, kids):
    if kids: return None
    m = re.match(r'UK (\d{1,2}(?:\.5)?)\b', label)
    return float(m.group(1)) if m else None


def category(name, brand, line, tags):
    n, t = name.lower(), {x.lower() for x in tags}
    if re.search(r'\bslides?\b|\bclogs?\b|\bmules?\b|\bsandals?\b|foam ?runner|\bslippers?\b', n): return 'Slides'
    if brand in LUXURY: return 'Luxury'
    if 'hyrox' in t: return 'Training'
    if line == 'Running' or brand in RUN_BRANDS or t & {'runrun', 'roadrun', 'onrun', 'run'}: return 'Running'
    if 'basketball' in t or re.search(r'lebron|kobe|\bkd ?\d|\bja \d|sabrina|giannis|curry|harden|way of wade|\bgt cut|zoom freak', n): return 'Basketball'
    if re.search(r'\bhigh\b|\bhi\b|\bmid\b|\bboots?\b', n): return 'Hi-Tops'
    if re.search(r'\b(990|991|992|993|2002r|9060|1906[rlad]?|530|574|327|1000|740|860|610)\b|gel[- ]|p-6000|vomero|air max|zoom vomero|initiator|v2k|\b480\b', n): return 'Retro Runner'
    return 'Lifestyle'


def convert(r, now):
    raw_brand = (r.get('brand') or r.get('vendor') or '').strip().upper()
    brand, line = BRANDS.get(raw_brand, (nice(raw_brand) or 'Other', None))
    name = nice(r['title'])
    colour_opt = next((i for i, o in enumerate(r['options']) if o['name'].lower() in ('color', 'colour')), None)
    colorway = None
    if colour_opt is not None and r['variants']:
        colorway = nice(r['variants'][0]['options'][colour_opt] or '') or None

    sizes = {}
    for v in r['variants']:
        label, kids = size_label(v['size'] or v['title'])
        listed = round(v['price'])
        price = round(listed * PRICE_FACTOR)
        mrp = round(max(v['compare_at_price'] or 0, listed))
        cur = sizes.get(label)
        if cur:  # same size listed under two colours: keep the cheapest one that is in stock
            if (v['available'] and not cur['ok']) or (v['available'] == cur['ok'] and price < cur['p']):
                sizes[label] = {'s': label, 'uk': uk_of(label, kids), 'p': price, 'm': mrp, 'ok': bool(v['available'])}
        else:
            sizes[label] = {'s': label, 'uk': uk_of(label, kids), 'p': price, 'm': mrp, 'ok': bool(v['available'])}
    order = lambda z: (z['uk'] is None, z['uk'] or 0, z['s'])
    sizes = sorted(sizes.values(), key=order)
    live = [z for z in sizes if z['ok']] or sizes
    cheapest = min(live, key=lambda z: z['p']) if live else {'p': 0, 'm': 0}
    if live and cheapest['p'] < LOW_PRICE_LINE:  # pairs "from" under ₹15,000: every size and its MRP +40%
        for z in sizes:
            z['p'], z['m'] = round(z['p'] * LOW_PRICE_BUMP), round(z['m'] * LOW_PRICE_BUMP)

    tags_raw = r['tags']
    published = r.get('published_at') or r.get('created_at')
    tags = []
    if 'top50snkrs' in tags_raw: tags.append('bestseller')
    try:
        fresh = datetime.fromisoformat(published) > now - timedelta(days=30)
    except (TypeError, ValueError):
        fresh = False
    if 'New Arrivals' in tags_raw or fresh: tags.append('new')
    if brand in ('Jordan', 'Yeezy') or line == 'Off-White' or re.search(r'travis|off-white|union|fragment|sacai|cactus jack|kaws|stussy|supreme|dior|louis vuitton', name.lower()) or cheapest['p'] >= 40000:
        tags.append('hype')
    if not any(z['ok'] for z in sizes): tags.append('soldout')
    return {
        'id': r['id'], 'slug': r['handle'], 'name': name, 'brand': brand, 'line': line,
        'category': category(name, brand, line, tags_raw), 'colorway': colorway,
        'price': cheapest['p'], 'mrp': max(cheapest['m'], cheapest['p']),
        'images': [im['src'] for im in r['images']], 'sizes': sizes, 'tags': tags,
        'published': (published or '')[:10], 'description': rebrand(r.get('description_text') or ''), 'url': r['url'],
    }


def short(url):
    return '~' + url[len(CDN):] if url.startswith(CDN) else url


def catalog_entry(p):
    return {
        'i': p['id'], 's': p['slug'], 'n': p['name'], 'b': p['brand'], 'l': p['line'], 'c': p['category'],
        'w': p['colorway'], 'p': p['price'], 'm': p['mrp'], 'g': [short(u) for u in p['images']],
        'z': [[z['s'], z['uk'], z['p'], z['m'], 1 if z['ok'] else 0] for z in p['sizes']],
        't': p['tags'], 'd': p['published'],
    }


def db_row(p):
    return {
        'id': p['id'], 'slug': p['slug'], 'name': p['name'], 'brand': p['brand'], 'line': p['line'],
        'category': p['category'], 'colorway': p['colorway'], 'price': p['price'], 'mrp': p['mrp'],
        'image': p['images'][0] if p['images'] else None, 'gallery': p['images'], 'tags': p['tags'],
        'sizes': [{'s': z['s'], 'p': z['p'], 'm': z['m'], 'ok': z['ok']} for z in p['sizes']],
        'description': p['description'], 'source_url': p['url'],
        'published_at': p['published'] or None, 'sold_out': [], 'active': True,
        'updated_at': datetime.now(timezone.utc).isoformat(),
    }


def env():
    vals = {}
    f = ROOT / '.env'
    if f.exists():
        for line in f.read_text().splitlines():
            m = re.match(r'\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$', line)
            if m: vals[m.group(1)] = m.group(2).strip().strip('"\'')
    vals.update({k: v for k, v in os.environ.items() if k in ('VITE_SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY')})
    return vals


def ssl_ctx():
    try:
        import certifi
        return ssl.create_default_context(cafile=certifi.where())
    except ImportError:
        pass
    for path in ('/etc/ssl/cert.pem', '/opt/homebrew/etc/openssl@3/cert.pem'):
        if os.path.exists(path): return ssl.create_default_context(cafile=path)
    return ssl.create_default_context()


def has_locked(call):
    """True once supabase/admin.sql has added the locked column."""
    try:
        call('GET', 'products?select=locked&limit=1', quiet=True)
        return True
    except LookupError:
        return False


def push(products):
    e = env()
    url, key = e.get('VITE_SUPABASE_URL'), e.get('SUPABASE_SERVICE_ROLE_KEY')
    if not url or not key: sys.exit('Missing VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env')
    ctx = ssl_ctx()

    def call(method, path, body=None, prefer=None, quiet=False):
        req = urllib.request.Request(f'{url}/rest/v1/{path}', method=method, data=json.dumps(body).encode() if body is not None else None,
                                     headers={'apikey': key, 'Authorization': f'Bearer {key}', 'Content-Type': 'application/json',
                                              **({'Prefer': prefer} if prefer else {})})
        try:
            with urllib.request.urlopen(req, context=ctx, timeout=120) as r:
                data = r.read()
                return json.loads(data) if data else None
        except urllib.error.HTTPError as ex:
            if quiet: raise LookupError(ex.code)
            sys.exit(f'Supabase {method} {path.split("?")[0]} failed ({ex.code}): {ex.read().decode()[:400]}')

    # Products edited in the admin portal (locked) are left exactly as the admin set them.
    locked = {r['id'] for r in (call('GET', 'products?select=id&locked=eq.true') or [])} if has_locked(call) else set()
    rows = [db_row(p) for p in products if p['id'] not in locked]
    if locked: print(f'  skipping {len(locked)} products edited in the admin portal')
    for i in range(0, len(rows), 300):
        call('POST', 'products?on_conflict=id', rows[i:i + 300], 'resolution=merge-duplicates,return=minimal')
        print(f'  upserted {min(i + 300, len(rows))}/{len(rows)}')
    keep = {p['id'] for p in products}
    # Only CrepDog imports are switched off; products added in the admin portal are never touched.
    active = call('GET', 'products?select=id,source_url&active=eq.true') or []
    stale = [r['id'] for r in active if r['id'] not in keep and r['id'] not in locked and 'crepdog' in (r.get('source_url') or '')]
    for i in range(0, len(stale), 200):
        ids = ','.join(map(str, stale[i:i + 200]))
        call('PATCH', f'products?id=in.({ids})', {'active': False}, 'return=minimal')
    print(f'  switched off {len(stale)} products that are no longer listed')


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--src', default=str(Path.home() / 'Desktop' / 'crepdog-export' / 'products.json'))
    ap.add_argument('--push', action='store_true', help='also upsert into Supabase')
    a = ap.parse_args()

    records = json.loads(Path(a.src).expanduser().read_text('utf-8'))
    now = datetime.now(timezone.utc)
    products = [convert(r, now) for r in records]
    products = [p for p in products if p['sizes'] and p['images'] and p['price'] > 0]
    # In stock first, then bestsellers, then newest.
    products.sort(key=lambda p: ('soldout' in p['tags'], 'bestseller' not in p['tags'], -int(re.sub(r'\D', '', p['published']) or 0)))

    out = ROOT / 'public' / 'catalog.json'
    out.write_text(json.dumps({'cdn': CDN, 'generated': now.isoformat()[:19] + 'Z', 'products': [catalog_entry(p) for p in products]},
                              ensure_ascii=False, separators=(',', ':')), 'utf-8')
    by = lambda k: sorted({p[k] for p in products if p[k]})
    print(f'Wrote {out.relative_to(ROOT)}: {len(products)} products, {out.stat().st_size / 1e6:.1f} MB')
    print('  brands:', len(by('brand')), '·', ', '.join(by('brand')))
    from collections import Counter
    print('  categories:', dict(Counter(p['category'] for p in products).most_common()))
    print('  tags:', dict(Counter(t for p in products for t in p['tags']).most_common()))
    if a.push:
        push(products)


if __name__ == '__main__':
    main()
