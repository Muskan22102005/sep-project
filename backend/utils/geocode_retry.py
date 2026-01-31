"""
Retry geocoding for breeds with missing latitude/longitude using alternate queries.

Run: python utils/geocode_retry.py
"""
import sqlite3
import os
import time
import requests
from urllib.parse import urlencode

BASE = os.path.dirname(__file__)
DB_PATH = os.path.join(BASE, '..', 'data', 'breeds.db')
USER_AGENT = 'breedid-geocoder/1.0 (+https://example.com)'
DELAY = 1.0

def geocode(q):
    params = {'format': 'json', 'q': q, 'limit': 1}
    url = 'https://nominatim.openstreetmap.org/search?' + urlencode(params)
    try:
        r = requests.get(url, headers={'User-Agent': USER_AGENT}, timeout=10)
        r.raise_for_status()
        data = r.json()
        if data:
            return float(data[0]['lat']), float(data[0]['lon'])
    except Exception as e:
        print('geocode error for', q, e)
    return None

def candidates_for(loc):
    out = []
    if not loc or not loc.strip():
        return out
    loc = loc.strip()
    out.append(loc)
    # If contains slash, split and try each part
    if '/' in loc:
        parts = [p.strip() for p in loc.split('/') if p.strip()]
        for p in parts:
            out.append(p)
            out.append(p + ', India')
            out.append(p + ', Pakistan')
    else:
        out.append(loc + ', India')
        out.append(loc + ', Pakistan')

    # unique preserving order
    seen = set()
    res = []
    for x in out:
        if x not in seen:
            seen.add(x)
            res.append(x)
    return res

def main():
    if not os.path.exists(DB_PATH):
        print('DB not found', DB_PATH); return
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cur = conn.cursor()
    rows = cur.execute('SELECT id, name, location, latitude, longitude FROM breeds').fetchall()
    to_retry = [(r['id'], r['name'], r['location']) for r in rows if r['latitude'] is None or r['longitude'] is None]
    print('To retry:', len(to_retry))
    for idx, (bid, name, loc) in enumerate(to_retry, start=1):
        print(f'[{idx}/{len(to_retry)}] {name} - {loc}')
        for cand in candidates_for(loc):
            print('  trying:', cand)
            res = geocode(cand)
            if res:
                lat, lon = res
                cur.execute('UPDATE breeds SET latitude=?, longitude=? WHERE id=?', (lat, lon, bid))
                conn.commit()
                print('  -> success:', lat, lon)
                break
            else:
                print('  -> no result')
            time.sleep(DELAY)
    conn.close()
    print('done')

if __name__ == '__main__':
    main()
