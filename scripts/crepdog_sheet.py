#!/usr/bin/env python3
"""
Build an Excel workbook from scrape_shopify.py's output.
Needs openpyxl (pip install openpyxl).

  python3 scripts/crepdog_sheet.py [~/Desktop/crepdog-export]
"""
import json, sys
from collections import Counter, defaultdict
from datetime import datetime
from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

out = Path(sys.argv[1] if len(sys.argv) > 1 else '~/Desktop/crepdog-export').expanduser()
records = json.loads((out / 'products.json').read_text('utf-8'))
cols_file = out / 'collections.json'
collections = json.loads(cols_file.read_text('utf-8')) if cols_file.exists() else []

HEAD = PatternFill('solid', fgColor='111111')
HFONT = Font(bold=True, color='FFFFFF')
RUPEE = '"₹"#,##0'
LINK = Font(color='1155CC', underline='single')
WRAP = Alignment(wrap_text=True, vertical='top')
TOP = Alignment(vertical='top')
X = lambda s: ''.join(ch for ch in str(s) if ch in '\t\n\r' or ord(ch) >= 32) if s is not None else None  # strip control chars Excel rejects


def sheet(wb, title, headers, rows, widths, money=(), links=(), wrap=(), pct=()):
    ws = wb.create_sheet(title)
    ws.append(headers)
    for c in ws[1]:
        c.fill, c.font, c.alignment = HEAD, HFONT, Alignment(vertical='center', wrap_text=True)
    for row in rows:
        ws.append([X(v) if isinstance(v, str) else v for v in row])
    for i, w in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(i)].width = w
    idx = {h: i + 1 for i, h in enumerate(headers)}
    for r in ws.iter_rows(min_row=2):
        for c in r:
            c.alignment = TOP
        for h in money:
            r[idx[h] - 1].number_format = RUPEE
        for h in pct:
            r[idx[h] - 1].number_format = '0%'
        for h in wrap:
            r[idx[h] - 1].alignment = WRAP
        for h in links:
            c = r[idx[h] - 1]
            if c.value:
                c.hyperlink, c.font = c.value if str(c.value).startswith('http') else (out / c.value).as_uri(), LINK
    ws.freeze_panes = 'C2' if len(headers) > 6 else 'A2'
    ws.auto_filter.ref = ws.dimensions
    ws.row_dimensions[1].height = 30
    return ws


def size_key(s):
    try:
        return float(str(s).upper().replace('UK', '').strip())
    except ValueError:
        return 999


wb = Workbook()
wb.remove(wb.active)

# ── Sneakers: one row per product ─────────────────────────────────────────────
rows = []
for n, r in enumerate(records, 1):
    mrp = r['compare_at_max']
    disc = round(1 - r['price_min'] / mrp, 2) if mrp and r['price_min'] and mrp > r['price_min'] else None
    rows.append([
        n, r['title'], r['brand'], r['product_type'], r['price_min'], r['price_max'], mrp, disc,
        'In stock' if r['available'] else 'Sold out',
        ', '.join(sorted(map(str, r['sizes_in_stock']), key=size_key)), len(r['sizes_in_stock']),
        ', '.join(sorted(map(str, r['sizes_sold_out']), key=size_key)), len(r['variants']),
        len(r['images']), r['images'][0]['src'] if r['images'] else None,
        f'images/{r["handle"]}' if r.get('local_images') else None,
        ', '.join(r['collections']), ', '.join(r['tags']),
        (r['description_text'] or '')[:32000], r['seo_title'], r['seo_description'],
        (r['rating'] or {}).get('value'), (r['rating'] or {}).get('count') or len(r['reviews']) or None,
        (r['published_at'] or '')[:10], (r['updated_at'] or '')[:10], r['handle'], r['id'], r['url'],
    ])
sheet(wb, 'Sneakers',
      ['#', 'Name', 'Brand', 'Type', 'Price (from)', 'Price (to)', 'MRP', 'Discount', 'Stock', 'Sizes in stock',
       '# in stock', 'Sizes sold out', '# sizes total', '# photos', 'Main photo', 'Photo folder', 'Collections', 'Tags',
       'Description', 'SEO title', 'SEO description', 'Rating', 'Reviews', 'Published', 'Updated', 'Handle', 'Shopify ID', 'Product page'],
      rows, [6, 46, 14, 14, 12, 12, 12, 10, 10, 34, 10, 34, 10, 9, 30, 22, 40, 40, 70, 40, 50, 8, 9, 12, 12, 34, 16, 40],
      money=('Price (from)', 'Price (to)', 'MRP'), pct=('Discount',), links=('Main photo', 'Photo folder', 'Product page'),
      wrap=('Description',))

# ── Sizes: one row per size/variant ───────────────────────────────────────────
rows = [[r['title'], r['brand'], v['size'], v['size_uk'], v['price'], v['compare_at_price'],
         'Yes' if v['available'] else 'No', v['sku'], v['barcode'], v['id'], r['handle'], r['url']]
        for r in records for v in sorted(r['variants'], key=lambda v: size_key(v['size']))]
sheet(wb, 'Sizes & Prices', ['Sneaker', 'Brand', 'Size', 'UK size', 'Price', 'MRP', 'In stock', 'SKU', 'Barcode', 'Variant ID', 'Handle', 'Product page'],
      rows, [46, 14, 12, 9, 12, 12, 9, 14, 16, 16, 34, 40], money=('Price', 'MRP'), links=('Product page',))

# ── Photos: one row per image ─────────────────────────────────────────────────
rows = []
for r in records:
    local = r.get('local_images') or []
    for i, im in enumerate(r['images']):
        rows.append([r['title'], r['brand'], i + 1, im['src'], local[i] if i < len(local) else None, im['width'], im['height'], im['alt']])
sheet(wb, 'Photos', ['Sneaker', 'Brand', 'Position', 'Photo URL', 'Downloaded file', 'Width', 'Height', 'Alt text'],
      rows, [46, 14, 9, 60, 60, 8, 8, 40], links=('Photo URL', 'Downloaded file'))

# ── Brands ────────────────────────────────────────────────────────────────────
by_brand = defaultdict(list)
for r in records:
    by_brand[(r['brand'] or 'Unknown').strip().upper()].append(r)
rows = []
for b, rs in sorted(by_brand.items(), key=lambda kv: -len(kv[1])):
    prices = [r['price_min'] for r in rs if r['price_min']]
    rows.append([b, len(rs), sum(r['available'] for r in rs), len(rs) - sum(r['available'] for r in rs),
                 min(prices) if prices else None, round(sum(prices) / len(prices)) if prices else None, max(prices) if prices else None,
                 sum(len(r['variants']) for r in rs), sum(len(r['images']) for r in rs)])
sheet(wb, 'Brands', ['Brand', 'Sneakers', 'In stock', 'Sold out', 'Cheapest', 'Average price', 'Most expensive', 'Sizes listed', 'Photos'],
      rows, [24, 10, 10, 10, 12, 14, 15, 12, 10], money=('Cheapest', 'Average price', 'Most expensive'))

# ── Reviews ───────────────────────────────────────────────────────────────────
rows = [[r['title'], r['brand'], (r['rating'] or {}).get('value'), (r['rating'] or {}).get('count'), rv.get('author'), rv.get('rating'),
         rv.get('title'), rv.get('body'), rv.get('date'), r['url']]
        for r in records if r['rating'] or r['reviews'] for rv in (r['reviews'] or [{}])]
if not rows:
    rows = [['No reviews found: crepdogcrew.com does not publish product ratings or reviews on its product pages.'] + [None] * 9]
sheet(wb, 'Reviews', ['Sneaker', 'Brand', 'Avg rating', '# ratings', 'Reviewer', 'Stars', 'Title', 'Review', 'Date', 'Product page'],
      rows, [46, 14, 10, 10, 18, 7, 30, 70, 12, 40], links=('Product page',), wrap=('Review',))

# ── Collections ───────────────────────────────────────────────────────────────
if collections:
    ids = {r['id'] for r in records}
    rows = [[c['title'], c['handle'], len(set(c.get('product_ids', [])) & ids), len(c.get('product_ids', [])),
             (c.get('updated_at') or '')[:10]] for c in collections]
    rows = sorted([x for x in rows if x[2]], key=lambda x: -x[2])
    sheet(wb, 'Collections', ['Collection', 'Handle', 'Sneakers in it', 'All products in it', 'Updated'], rows, [40, 40, 14, 16, 12])

# ── Summary (first tab) ───────────────────────────────────────────────────────
ws = wb.create_sheet('Summary', 0)
prices = [r['price_min'] for r in records if r['price_min']]
in_stock = sum(r['available'] for r in records)
variants = [v for r in records for v in r['variants']]
uk = Counter(v['size_uk'] for v in variants if v['available'] and v['size_uk'] is not None)
lines = [
    ('CrepDog Crew sneaker catalogue', None),
    ('Source', 'https://crepdogcrew.com (public Shopify storefront)'),
    ('Exported', datetime.now().strftime('%d %b %Y, %H:%M')),
    (None, None),
    ('Sneakers', len(records)),
    ('In stock', in_stock),
    ('Sold out', len(records) - in_stock),
    ('Brands', len(by_brand)),
    ('Sizes / variants listed', len(variants)),
    ('Sizes in stock', sum(v['available'] for v in variants)),
    ('Photos', sum(len(r['images']) for r in records)),
    ('Photos downloaded', sum(len(r.get('local_images') or []) for r in records)),
    ('Sneakers with ratings/reviews', sum(1 for r in records if r['rating'] or r['reviews'])),
    (None, None),
    ('Cheapest', min(prices) if prices else None),
    ('Average price', round(sum(prices) / len(prices)) if prices else None),
    ('Most expensive', max(prices) if prices else None),
    (None, None),
    ('Most stocked UK sizes', ', '.join(f'UK {s:g} ({n})' for s, n in uk.most_common(8))),
    ('Top brands', ', '.join(f'{b} ({len(rs)})' for b, rs in sorted(by_brand.items(), key=lambda kv: -len(kv[1]))[:8])),
    (None, None),
    ('Tabs', 'Sneakers · Sizes & Prices · Photos · Brands · Reviews' + (' · Collections' if collections else '')),
    ('Photos folder', str(out / 'images')),
]
for k, v in lines:
    ws.append([k, v])
ws['A1'].font = Font(bold=True, size=16)
for row in ws.iter_rows(min_row=2):
    row[0].font = Font(bold=True)
for label in ('Cheapest', 'Average price', 'Most expensive'):
    for row in ws.iter_rows():
        if row[0].value == label: row[1].number_format = RUPEE
ws.column_dimensions['A'].width, ws.column_dimensions['B'].width = 30, 110
for row in ws.iter_rows():
    row[1].alignment = Alignment(horizontal='left', wrap_text=True)

dest = out / 'crepdog_sneakers.xlsx'
wb.save(dest)
print(f'Wrote {dest}  ({len(records)} sneakers, {len(variants)} sizes, {sum(len(r["images"]) for r in records)} photos)')
