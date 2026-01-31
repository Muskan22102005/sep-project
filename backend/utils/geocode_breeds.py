"""
One-off geocoding script to add latitude/longitude to breeds in the SQLite DB.

Writes to backend/data/breeds.db. Uses Nominatim (OpenStreetMap) for geocoding.
Be polite: sleeps between requests and sets a User-Agent header.

Run from backend folder:
  python utils/geocode_breeds.py
"""
import sqlite3
import os
import time
import requests
from urllib.parse import urlencode

BASE = os.path.dirname(__file__)
DB_PATH = os.path.join(BASE, '..', 'data', 'breeds.db')

USER_AGENT = 'breedid-geocoder/1.0 (+https://example.com)'
DELAY = 1.0  # seconds between requests

def ensure_columns(conn):
    cur = conn.cursor()
    cur.execute("PRAGMA table_info(breeds)")
    cols = [r[1] for r in cur.fetchall()]
    added = False
    if 'latitude' not in cols:
        cur.execute('ALTER TABLE breeds ADD COLUMN latitude REAL')
        added = True
    if 'longitude' not in cols:
        cur.execute('ALTER TABLE breeds ADD COLUMN longitude REAL')
        added = True
    if added:
        conn.commit()

def geocode_location(location):
    if not location or location.strip() == '':
        return None
    q = location + ' India' if 'india' not in location.lower() else location
    params = {'format': 'json', 'q': q, 'limit': 1}
    url = 'https://nominatim.openstreetmap.org/search?' + urlencode(params)
    try:
        resp = requests.get(url, headers={'User-Agent': USER_AGENT}, timeout=10)
        resp.raise_for_status()
        data = resp.json()
        if data:
            lat = float(data[0]['lat'])
            lon = float(data[0]['lon'])
            return lat, lon
    except Exception as e:
        print('Geocode error for', location, e)
    return None

def main():
    if not os.path.exists(DB_PATH):
        print('DB not found:', DB_PATH)
        return
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    ensure_columns(conn)
    cur = conn.cursor()

    # gather distinct locations that need geocoding
    rows = cur.execute("SELECT id, location FROM breeds").fetchall()
    to_process = []
    for r in rows:
        loc = r['location']
        # check existing lat/lon
        existing = cur.execute('SELECT latitude, longitude FROM breeds WHERE id=?', (r['id'],)).fetchone()
        if existing and existing[0] is not None and existing[1] is not None:
            continue
        if loc and loc.strip():
            to_process.append((r['id'], loc))

    print(f'Found {len(to_process)} locations to geocode')

    for idx, (bid, loc) in enumerate(to_process, start=1):
        print(f'[{idx}/{len(to_process)}] Geocoding: {loc}')
        res = geocode_location(loc)
        if res:
            lat, lon = res
            cur.execute('UPDATE breeds SET latitude=?, longitude=? WHERE id=?', (lat, lon, bid))
            conn.commit()
            print(' ->', lat, lon)
        else:
            print(' -> no result')
        time.sleep(DELAY)

    conn.close()
    print('Done')

if __name__ == '__main__':
    main()
