#!/usr/bin/env python3
"""
Add the MorningBlues audio range (scripts/morningblues.json, same owner as FlipDrip) to the shop.

  python3 scripts/import_morningblues.py           # print the price list only
  python3 scripts/import_morningblues.py --push    # ...and upsert the products into Supabase

Names, photos and descriptions are kept exactly as on morningblues.com. Their prices are in US dollars:
each one is converted at RATE rupees per dollar and then marked up by MARKUP (38%).
Each MorningBlues option ("Record Speaker", "Record + Portrait Speaker"...) is stored like a sneaker size,
so checkout and place_order() price it the same way. Single-option products get the option "Standard".
"""
import argparse, json, sys
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from import_crepdog import env, ssl_ctx  # same .env and certificate handling as the main import
import urllib.error, urllib.request

ROOT = Path(__file__).resolve().parent.parent
RATE = 100       # ₹ per US$ (set by the owner)
MARKUP = 1.38    # +38% (35% + 3%)
BRAND, CATEGORY = 'MorningBlues', 'Audio'


def inr(usd):
    return round(float(usd) * RATE * MARKUP)


def rows():
    src = json.loads((ROOT / 'scripts' / 'morningblues.json').read_text())
    cdn, now = src['cdn'], datetime.now(timezone.utc).isoformat()
    out = []
    for p in src['products']:
        sizes = []
        for label, price, compare, ok, _img in p['variants']:
            s = 'Standard' if label == 'Default Title' else label
            pr = inr(price)
            sizes.append({'s': s, 'p': pr, 'm': max(inr(compare or price), pr), 'ok': bool(ok)})
        live = [z for z in sizes if z['ok']] or sizes
        cheapest = min(live, key=lambda z: z['p'])
        gallery = [cdn + f for f in p['images']]
        out.append({
            'id': p['id'], 'slug': p['handle'], 'name': p['title'], 'brand': BRAND, 'line': None,
            'category': CATEGORY, 'colorway': None, 'price': cheapest['p'], 'mrp': cheapest['m'],
            'image': gallery[0], 'gallery': gallery, 'tags': ['new'], 'sizes': sizes,
            'description': p['description'], 'source_url': f"https://www.morningblues.com/products/{p['handle']}",
            'published_at': src['fetched'], 'sold_out': [], 'active': True, 'updated_at': now,
        })
    return out


def push(data):
    e = env()
    url, key = e.get('VITE_SUPABASE_URL'), e.get('SUPABASE_SERVICE_ROLE_KEY')
    if not url or not key: sys.exit('Missing VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env')
    req = urllib.request.Request(f'{url}/rest/v1/products?on_conflict=id', method='POST', data=json.dumps(data).encode(),
                                 headers={'apikey': key, 'Authorization': f'Bearer {key}', 'Content-Type': 'application/json',
                                          'Prefer': 'resolution=merge-duplicates,return=minimal'})
    try:
        urllib.request.urlopen(req, context=ssl_ctx(), timeout=60).read()
    except urllib.error.HTTPError as ex:
        sys.exit(f'Supabase upsert failed ({ex.code}): {ex.read().decode()[:400]}')
    print(f'  upserted {len(data)} MorningBlues products')


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--push', action='store_true')
    data = rows()
    for r in data:
        print(f"{r['name']}")
        for z in r['sizes']:
            print(f"    {z['s']:<36} ₹{z['p']:>9,}   (was ₹{z['m']:,})")
    if ap.parse_args().push: push(data)
