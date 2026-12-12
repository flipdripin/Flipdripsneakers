#!/usr/bin/env python3
"""
Copy a Shopify store's public catalogue: products, every size/variant with price and stock,
all images (downloaded at full size), descriptions, tags, collections, SEO data and any
ratings/reviews the store publishes. Built for crepdogcrew.com (same owner as FlipDrip).

Standard library only, no pip installs. Polite by default: obeys robots.txt, waits between
requests, backs off on 429/5xx, and resumes where it stopped (everything is cached on disk).

  python3 scripts/scrape_shopify.py --only-sneakers --limit 10     # quick test
  python3 scripts/scrape_shopify.py --only-sneakers                # all sneakers
  python3 scripts/scrape_shopify.py                                # whole store
  python3 scripts/scrape_shopify.py --no-images --collections      # data + collections, no photos

Output folder (default ~/Desktop/crepdog-export):
  products.json            everything per product (the full record)
  products.csv             one row per product
  variants.csv             one row per size/variant: price, MRP, in stock, SKU
  reviews.json             ratings + reviews found (structured data / review apps)
  collections.json         collections and the products in each (with --collections)
  flipdrip_products.json   products mapped to FlipDrip's own product shape
  images/<handle>/         every product photo, full size
  raw/                     cached responses, so re-runs only fetch what's new
"""
import argparse, csv, gzip, html, json, os, re, ssl, sys, time, urllib.error, urllib.parse, urllib.request, urllib.robotparser
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

def _ssl_context():
    # python.org builds on macOS ship without CA certificates; use certifi or the system bundle instead
    try:
        import certifi
        return ssl.create_default_context(cafile=certifi.where())
    except ImportError:
        pass
    for path in ('/etc/ssl/cert.pem', '/opt/homebrew/etc/openssl@3/cert.pem', '/usr/local/etc/openssl@3/cert.pem'):
        if os.path.exists(path): return ssl.create_default_context(cafile=path)
    return ssl.create_default_context()


SSL = _ssl_context()
UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36'
REVIEW_APPS = {
    'judgeme': r'judge\.me|judgeme',
    'okendo': r'okendo-reviews|d3hw6dc1ow8pp2\.cloudfront\.net|api\.okendo\.io',
    'yotpo': r'staticw2\.yotpo\.com|cdn-widgetsrepository\.yotpo\.com',
    'loox': r'loox\.io/widget',
    'stamped': r'cdn1\.stamped\.io',
    'reviews.io': r'widget\.reviews\.io',
    'shopify-product-reviews': r'productreviews\.shopifycdn\.com',
}


class Fetcher:
    def __init__(self, base, delay, cache_dir, refresh=False):
        self.base, self.delay, self.cache, self.refresh = base.rstrip('/'), delay, cache_dir, refresh
        self.last = 0.0
        self.robots = urllib.robotparser.RobotFileParser(self.base + '/robots.txt')
        try:
            self.robots.parse((self.raw(self.base + '/robots.txt', tries=2) or b'').decode('utf-8', 'replace').splitlines())
            cd = self.robots.crawl_delay(UA) or self.robots.crawl_delay('*')
            if cd: self.delay = max(self.delay, float(cd))
        except Exception:
            self.robots = None

    def allowed(self, url):
        return self.robots is None or self.robots.can_fetch(UA, url)

    def _wait(self):
        gap = self.delay - (time.time() - self.last)
        if gap > 0: time.sleep(gap)
        self.last = time.time()

    def raw(self, url, tries=6, polite=True):
        for attempt in range(tries):
            if polite: self._wait()
            req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept-Encoding': 'gzip'})
            try:
                with urllib.request.urlopen(req, timeout=40, context=SSL) as r:
                    data = r.read()
                    if r.headers.get('Content-Encoding') == 'gzip': data = gzip.decompress(data)
                    return data
            except urllib.error.HTTPError as e:
                if e.code == 404: return None
                if e.code in (429, 430, 500, 502, 503, 504):
                    wait = float(e.headers.get('Retry-After') or 0) or min(120, 5 * 2 ** attempt)
                    print(f'  {e.code} on {url}, waiting {wait:.0f}s', file=sys.stderr)
                    time.sleep(wait); continue
                raise
            except urllib.error.URLError as e:
                if isinstance(e.reason, ssl.SSLError): raise
                time.sleep(min(60, 3 * 2 ** attempt)); print(f'  retry {url}: {e}', file=sys.stderr)
            except (TimeoutError, ConnectionError) as e:
                time.sleep(min(60, 3 * 2 ** attempt)); print(f'  retry {url}: {e}', file=sys.stderr)
        raise RuntimeError(f'Gave up on {url}')

    def get(self, path, kind='text', cache_key=None):
        """GET base+path, cached in raw/<cache_key> so re-runs are free. kind: text|json."""
        url = path if path.startswith('http') else self.base + path
        if not self.allowed(url):
            print(f'  robots.txt disallows {url}, skipped', file=sys.stderr); return None
        f = self.cache / cache_key if cache_key else None
        if f and f.exists() and not self.refresh:
            body = f.read_text('utf-8')
        else:
            data = self.raw(url)
            if data is None: return None
            body = data.decode('utf-8', 'replace')
            if f: f.parent.mkdir(parents=True, exist_ok=True); f.write_text(body, 'utf-8')
        return json.loads(body) if kind == 'json' else body


def strip_html(s):
    s = re.sub(r'(?is)<(script|style).*?</\1>', '', s or '')
    s = re.sub(r'(?i)<br\s*/?>|</p>|</li>|</h\d>', '\n', s)
    s = re.sub(r'(?i)<li[^>]*>', '• ', s)
    s = html.unescape(re.sub(r'<[^>]+>', '', s))
    return re.sub(r'\n\s*\n+', '\n', re.sub(r'[ \t]+', ' ', s)).strip()


def json_ld(page):
    out = []
    for m in re.finditer(r'(?is)<script[^>]+application/ld\+json[^>]*>(.*?)</script>', page or ''):
        try:
            d = json.loads(m.group(1).strip())
        except Exception:
            continue
        for item in d if isinstance(d, list) else d.get('@graph', [d]) if isinstance(d, dict) else []:
            if isinstance(item, dict): out.append(item)
    return out


def meta(page, name):
    m = re.search(rf'(?is)<meta[^>]+(?:name|property)=["\']{re.escape(name)}["\'][^>]+content=["\']([^"\']*)', page or '')
    return html.unescape(m.group(1)) if m else None


def reviews_from_ld(blocks):
    rating, reviews = None, []
    for b in blocks:
        if b.get('@type') not in ('Product', 'ProductGroup'): continue
        ar = b.get('aggregateRating')
        if ar: rating = {'value': ar.get('ratingValue'), 'count': ar.get('reviewCount') or ar.get('ratingCount')}
        for r in b.get('review') or []:
            a = r.get('author')
            reviews.append({
                'author': a.get('name') if isinstance(a, dict) else a,
                'rating': (r.get('reviewRating') or {}).get('ratingValue'),
                'title': r.get('name'), 'body': r.get('reviewBody'), 'date': r.get('datePublished'),
            })
    return rating, reviews


def uk_size(label):
    """'UK 7', '7', 'UK7 / US8', '7.5' -> 7.0 / 7.5. None for S/M/L or free size."""
    m = re.search(r'(?i)\bUK\s*(\d{1,2}(?:\.5)?)', label or '') or re.fullmatch(r'\s*(\d{1,2}(?:\.5)?)\s*', label or '')
    return float(m.group(1)) if m else None


def is_sneaker(p):
    """Footwear = sold in shoe sizes (UK/EU/US or a bare number), and not care kits, laces, rugs, clothing or gift cards."""
    kind = (p.get('product_type') or '').lower()
    if re.search(r'rug|lace|hoodie|sweat|shirt|gift|bag|cap|watch', kind): return False
    if 'care' in kind:  # care section also lists some real shoes; keep only those sold in single shoe sizes
        exact = re.compile(r'(?i)^\s*(UK|EU|US)\s*\d{1,2}(\.5)?\s*$')
        return any(exact.search(str(v.get(k) or '')) for v in p.get('variants', []) for k in ('option1', 'option2', 'option3'))
    shoe_size = re.compile(r'(?i)\b(UK|EU|US)\s*\d{1,2}(\.5)?\b|^\s*\d{1,2}(\.5)?\s*$')
    return any(shoe_size.search(str(v.get(k) or '')) for v in p.get('variants', []) for k in ('option1', 'option2', 'title'))


def from_js(js, stamp):
    """Rebuild a /products.json-style entry from a cached /products/<h>.js file (prices there are in paise)."""
    https = lambda u: ('https:' + u if u and u.startswith('//') else u)
    rupees = lambda x: x / 100 if x else None
    return {
        'id': js['id'], 'handle': js['handle'], 'title': js['title'], 'vendor': js.get('vendor'), 'product_type': js.get('type'),
        'tags': js.get('tags', []), 'body_html': js.get('description'), 'published_at': js.get('published_at'),
        'created_at': js.get('created_at'), 'updated_at': stamp,
        'options': [{'name': o['name'], 'values': o.get('values', [])} for o in js.get('options', [])],
        'variants': [{'id': v['id'], 'title': v['title'], 'option1': v.get('option1'), 'option2': v.get('option2'),
                      'option3': v.get('option3'), 'sku': v.get('sku'), 'price': rupees(v['price']) or 0,
                      'compare_at_price': rupees(v.get('compare_at_price')), 'available': v.get('available'),
                      'grams': v.get('weight'), 'requires_shipping': v.get('requires_shipping'),
                      'featured_image': v.get('featured_image')} for v in js.get('variants', [])],
        'images': [{'id': m['id'], 'src': https(m.get('src')), 'position': m.get('position'), 'width': m.get('width'),
                    'height': m.get('height'), 'alt': m.get('alt'), 'variant_ids': []}
                   for m in js.get('media', []) if m.get('media_type') == 'image'],
    }


def build_record(p, js, page, base):
    """Merge /products.json + /products/<h>.js + the product page into one record."""
    handle = p['handle']
    options = [{'name': o['name'], 'values': o.get('values', [])} for o in (js or {}).get('options', [])] or \
              [{'name': o['name'], 'values': o.get('values', [])} for o in p.get('options', [])]
    size_idx = next((i for i, o in enumerate(options) if 'size' in o['name'].lower()), 0 if len(options) == 1 else None)
    js_variants = {v['id']: v for v in (js or {}).get('variants', [])}
    variants = []
    for v in p['variants']:
        jv = js_variants.get(v['id'], {})
        label = v.get(f'option{size_idx + 1}') if size_idx is not None else v['title']
        variants.append({
            'id': v['id'], 'title': v['title'], 'size': label, 'size_uk': uk_size(label),
            'options': [v.get('option1'), v.get('option2'), v.get('option3')],
            'price': float(v['price']), 'compare_at_price': float(v['compare_at_price']) if v.get('compare_at_price') else None,
            'available': jv.get('available', v.get('available')), 'sku': v.get('sku') or jv.get('sku'),
            'barcode': jv.get('barcode'), 'grams': v.get('grams'), 'requires_shipping': v.get('requires_shipping'),
            'image_id': (v.get('featured_image') or {}).get('id'),
        })
    images = [{'id': im['id'], 'src': im['src'].split('?')[0], 'position': im.get('position'), 'width': im.get('width'),
               'height': im.get('height'), 'alt': im.get('alt'), 'variant_ids': im.get('variant_ids', [])}
              for im in p.get('images', [])]
    media = [{'type': m.get('media_type'), 'src': (m.get('src') or (m.get('preview_image') or {}).get('src') or '').split('?')[0],
              'alt': m.get('alt'), 'sources': [s.get('url') for s in m.get('sources', []) if s.get('url')]}
             for m in (js or {}).get('media', []) if m.get('media_type') != 'image']
    ld = json_ld(page)
    rating, reviews = reviews_from_ld(ld)
    ld_product = next((b for b in ld if b.get('@type') in ('Product', 'ProductGroup')), {})
    brand = ld_product.get('brand')
    body = p.get('body_html') or (js or {}).get('description') or ''
    prices = [v['price'] for v in variants]
    return {
        'id': p['id'], 'handle': handle, 'url': f'{base}/products/{handle}', 'title': p['title'],
        'vendor': p.get('vendor'), 'brand': brand.get('name') if isinstance(brand, dict) else brand or p.get('vendor'),
        'product_type': p.get('product_type'), 'category': ld_product.get('category'),
        'tags': p.get('tags', []), 'options': options,
        'price_min': min(prices) if prices else None, 'price_max': max(prices) if prices else None,
        'compare_at_max': max([v['compare_at_price'] or 0 for v in variants] or [0]) or None,
        'available': any(v['available'] for v in variants),
        'sizes_in_stock': [v['size'] for v in variants if v['available']],
        'sizes_sold_out': [v['size'] for v in variants if not v['available']],
        'description_html': body, 'description_text': strip_html(body) or ld_product.get('description'),
        'seo_title': meta(page, 'og:title'), 'seo_description': meta(page, 'description') or meta(page, 'og:description'),
        'variants': variants, 'images': images, 'other_media': media,
        'rating': rating, 'reviews': reviews,
        'published_at': p.get('published_at'), 'created_at': p.get('created_at'), 'updated_at': p.get('updated_at'),
        'collections': [],
    }


def to_flipdrip(r, n):
    """Map a record to the fields FlipDrip's products table / src/data/products.js use."""
    m = re.search(r'["“](.+?)["”]', r['title'])
    return {
        'id': n, 'slug': r['handle'], 'name': r['title'], 'brand': (r['brand'] or '').title(),
        'category': r['product_type'] or r['category'] or 'Lifestyle',
        'colorway': m.group(1) if m else None,
        'price': round(r['price_min'] or 0), 'mrp': round(r['compare_at_max'] or r['price_max'] or 0),
        'image': r['images'][0]['src'] if r['images'] else None,
        'gallery': [i['src'] for i in r['images']],
        'local_images': r.get('local_images', []),
        'sizes': [v['size_uk'] for v in r['variants'] if v['size_uk'] is not None],
        'soldOut': [v['size_uk'] for v in r['variants'] if v['size_uk'] is not None and not v['available']],
        'tags': r['tags'], 'description': r['description_text'],
        'rating': (r['rating'] or {}).get('value'), 'reviews': (r['rating'] or {}).get('count') or len(r['reviews']),
        'source_url': r['url'],
    }


def download_images(fetch, records, out, workers):
    jobs = []
    for r in records:
        r['local_images'] = []
        for i, im in enumerate(r['images'], 1):
            ext = os.path.splitext(urllib.parse.urlparse(im['src']).path)[1] or '.jpg'
            dest = out / 'images' / r['handle'] / f'{i:02d}-{im["id"]}{ext}'
            r['local_images'].append(str(dest.relative_to(out)))
            if not dest.exists(): jobs.append((im['src'], dest))
    print(f'Images: {sum(len(r["images"]) for r in records)} total, {len(jobs)} to download')

    def grab(job):
        src, dest = job
        src = 'https:' + src if src.startswith('//') else src
        try:
            data = fetch.raw(src, polite=False)
            if data:
                dest.parent.mkdir(parents=True, exist_ok=True)
                tmp = dest.with_suffix(dest.suffix + '.part'); tmp.write_bytes(data); tmp.rename(dest)
            return True
        except Exception as e:
            print(f'  image failed {src}: {e}', file=sys.stderr); return False

    done = 0
    with ThreadPoolExecutor(workers) as pool:  # Shopify's image CDN is built for this; keep it modest anyway
        for ok in pool.map(grab, jobs):
            done += 1
            if done % 100 == 0: print(f'  {done}/{len(jobs)} images')


def write_csvs(records, out):
    with open(out / 'products.csv', 'w', newline='', encoding='utf-8') as f:
        w = csv.writer(f)
        w.writerow(['id', 'handle', 'title', 'brand', 'product_type', 'price_min', 'price_max', 'mrp', 'available',
                    'sizes_in_stock', 'sizes_sold_out', 'image_count', 'first_image', 'rating', 'review_count', 'tags', 'url', 'description'])
        for r in records:
            w.writerow([r['id'], r['handle'], r['title'], r['brand'], r['product_type'], r['price_min'], r['price_max'],
                        r['compare_at_max'], r['available'], ' | '.join(map(str, r['sizes_in_stock'])),
                        ' | '.join(map(str, r['sizes_sold_out'])), len(r['images']), r['images'][0]['src'] if r['images'] else '',
                        (r['rating'] or {}).get('value'), (r['rating'] or {}).get('count') or len(r['reviews']),
                        ', '.join(r['tags']), r['url'], r['description_text']])
    with open(out / 'variants.csv', 'w', newline='', encoding='utf-8') as f:
        w = csv.writer(f)
        w.writerow(['product_id', 'handle', 'title', 'variant_id', 'size', 'size_uk', 'price', 'mrp', 'available', 'sku', 'barcode'])
        for r in records:
            for v in r['variants']:
                w.writerow([r['id'], r['handle'], r['title'], v['id'], v['size'], v['size_uk'], v['price'],
                            v['compare_at_price'], v['available'], v['sku'], v['barcode']])


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--site', default='https://crepdogcrew.com')
    ap.add_argument('--out', default=str(Path.home() / 'Desktop' / 'crepdog-export'))
    ap.add_argument('--only-sneakers', action='store_true', help='keep only sneakers/shoes')
    ap.add_argument('--limit', type=int, help='stop after N products (for testing)')
    ap.add_argument('--delay', type=float, default=0.8, help='seconds between page requests (default 0.8)')
    ap.add_argument('--no-images', action='store_true', help='skip downloading photos')
    ap.add_argument('--no-pages', action='store_true', help='skip product pages (faster; no SEO/ratings)')
    ap.add_argument('--collections', action='store_true', help='also map every collection to its products')
    ap.add_argument('--image-workers', type=int, default=4)
    ap.add_argument('--from-cache', action='store_true', help='rebuild from files saved by an earlier run (no catalogue/detail requests)')
    ap.add_argument('--refresh', action='store_true', help='ignore the cache and fetch everything again')
    a = ap.parse_args()

    out = Path(a.out).expanduser(); (out / 'raw').mkdir(parents=True, exist_ok=True)
    fetch = Fetcher(a.site, a.delay, out / 'raw', a.refresh)
    base = fetch.base
    print(f'Store: {base}  ->  {out}  (delay {fetch.delay}s)')

    # 1. Catalogue: /products.json, 250 per page. Page cache is refreshed each run so new drops show up.
    products, page = [], 1
    if a.from_cache:  # newest cached .js per handle
        latest = {}
        for f in sorted((out / 'raw' / 'products').glob('*.js.json')):
            h, stamp = re.match(r'(.+)-(\d{8}T\d+)\.js\.json$', f.name).groups()
            if stamp >= latest.get(h, ('', None))[0]: latest[h] = (stamp, f)
        for h, (stamp, f) in sorted(latest.items()):
            p = from_js(json.loads(f.read_text('utf-8')), stamp)
            p['_stamp'] = stamp
            products.append(p)
        print(f'From cache: {len(products)} products')
    while not a.from_cache:
        data = fetch.get(f'/products.json?limit=250&page={page}', 'json')  # not cached: always current
        batch = (data or {}).get('products', [])
        if not batch: break
        products += batch
        print(f'Catalogue page {page}: {len(batch)} (total {len(products)})')
        if a.limit and len([p for p in products if not a.only_sneakers or is_sneaker(p)]) >= a.limit: break
        page += 1
    if a.only_sneakers: products = [p for p in products if is_sneaker(p)]
    if a.limit: products = products[:a.limit]
    print(f'{len(products)} products to process')

    # 2. Detail per product: .js (stock per size, barcodes, video/3D media) + HTML page (SEO, structured data, reviews)
    records, apps_seen = [], set()
    for i, p in enumerate(products, 1):
        h, stamp = p['handle'], p.get('_stamp') or re.sub(r'\W', '', p.get('updated_at') or '')
        js = fetch.get(f'/products/{h}.js', 'json', f'products/{h}-{stamp}.js.json')
        pg = None if a.no_pages else fetch.get(f'/products/{h}', 'text', f'pages/{h}-{stamp}.html')
        for app, pat in REVIEW_APPS.items():
            if pg and re.search(pat, pg): apps_seen.add(app)
        records.append(build_record(p, js, pg, base))
        if i % 25 == 0 or i == len(products): print(f'Details {i}/{len(products)}')

    # 3. Collections (optional): which collection each product sits in
    collections = []
    if a.collections:
        cpage = 1
        while True:
            batch = (fetch.get(f'/collections.json?limit=250&page={cpage}', 'json') or {}).get('collections', [])
            if not batch: break
            collections += batch; cpage += 1
        by_id = {r['id']: r for r in records}
        skipped = []
        for ci, c in enumerate(collections, 1):
            c['product_ids'], pp = [], 1
            try:
                while True:
                    key = f'collections/{c["handle"]}-{re.sub(r"[^0-9]", "", c.get("updated_at") or "")}-p{pp}.json'
                    items = (fetch.get(f'/collections/{c["handle"]}/products.json?limit=250&page={pp}', 'json', key) or {}).get('products', [])
                    c['product_ids'] += [x['id'] for x in items]
                    if len(items) < 250: break
                    pp += 1
            except Exception as e:  # one stubborn collection shouldn't sink the whole export
                c['incomplete'] = True; skipped.append(c['handle']); print(f'  collection {c["handle"]} skipped: {e}', file=sys.stderr)
            if ci % 50 == 0: print(f'Collections {ci}/{len(collections)}')
            for pid in c['product_ids']:
                if pid in by_id: by_id[pid]['collections'].append(c['title'])
        print(f'Collections: {len(collections)}' + (f' ({len(skipped)} incomplete)' if skipped else ''))

    # 4. Photos
    if not a.no_images: download_images(fetch, records, out, a.image_workers)

    # 5. Write everything
    reviews = [{'product_id': r['id'], 'handle': r['handle'], 'title': r['title'], 'rating': r['rating'], 'reviews': r['reviews']}
               for r in records if r['rating'] or r['reviews']]
    (out / 'products.json').write_text(json.dumps(records, ensure_ascii=False, indent=1), 'utf-8')
    (out / 'reviews.json').write_text(json.dumps(reviews, ensure_ascii=False, indent=1), 'utf-8')
    (out / 'flipdrip_products.json').write_text(json.dumps([to_flipdrip(r, n) for n, r in enumerate(records, 1001)], ensure_ascii=False, indent=1), 'utf-8')
    if collections: (out / 'collections.json').write_text(json.dumps(collections, ensure_ascii=False, indent=1), 'utf-8')
    write_csvs(records, out)

    n_var = sum(len(r['variants']) for r in records)
    print('\nDone.')
    print(f'  products: {len(records)}   sizes/variants: {n_var}   images: {sum(len(r["images"]) for r in records)}')
    print(f'  with ratings/reviews: {len(reviews)}   review apps detected: {", ".join(sorted(apps_seen)) or "none"}')
    print(f'  output: {out}')


if __name__ == '__main__':
    try:
        main()
    except KeyboardInterrupt:
        print('\nStopped. Run the same command again to resume; finished work is cached.')
