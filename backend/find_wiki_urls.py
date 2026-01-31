import sqlite3
from pathlib import Path

base = Path(__file__).resolve().parent
for name in ('dev.db', 'breeds.db'):
    p = base / 'data' / name
    if not p.exists():
        print(name, 'missing')
        continue
    conn = sqlite3.connect(str(p))
    cur = conn.cursor()
    try:
        cur.execute("SELECT name, image_url FROM breeds")
        rows = cur.fetchall()
    except Exception as e:
        print(name, 'error reading breeds table:', e)
        conn.close()
        continue
    wiki = [r for r in rows if r[1] and 'wikipedia' in r[1]]
    print(name, 'rows:', len(rows), 'wiki urls found:', len(wiki))
    for r in wiki:
        print(' -', r)
    conn.close()
