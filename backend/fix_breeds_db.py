import sqlite3
from pathlib import Path

base = Path(__file__).resolve().parent
breeds_db = base / 'data' / 'breeds.db'
breeds_db.parent.mkdir(parents=True, exist_ok=True)

conn = sqlite3.connect(str(breeds_db))
cur = conn.cursor()

# Desired columns and their SQL types/defaults
desired = {
    'id': 'INTEGER PRIMARY KEY AUTOINCREMENT',
    'name': 'TEXT UNIQUE',
    'species': 'TEXT',
    'origin_region': 'TEXT',
    'traits': 'TEXT',
    'image_url': 'TEXT'
}

cur.execute("PRAGMA table_info(breeds);")
cols = [row[1] for row in cur.fetchall()]

if not cols:
    print('No breeds table found — creating with desired schema')
    cols_sql = ',\n    '.join([f"{k} {v}" for k, v in desired.items()])
    cur.execute(f"CREATE TABLE IF NOT EXISTS breeds ({cols_sql})")
    conn.commit()
    print('Created breeds table.')
else:
    added = []
    for col in ['species', 'origin_region', 'traits', 'image_url']:
        if col not in cols:
            print(f"Adding missing column: {col}")
            cur.execute(f"ALTER TABLE breeds ADD COLUMN {col} TEXT")
            added.append(col)
    if added:
        conn.commit()
        print('Added columns:', ', '.join(added))
    else:
        print('No missing columns detected.')

conn.close()
print('Done')
