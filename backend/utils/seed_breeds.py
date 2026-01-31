"""
Seed the backend/data/breeds.db SQLite database using backend/data/sample_breeds.json
and also write the data to backend/data/breeds.json (used as a fallback by the API).

Run from the backend folder:
  python utils/seed_breeds.py
"""
import sqlite3
import os
import json

BASE = os.path.dirname(__file__)
DATA_DIR = os.path.join(BASE, '..', 'data')
os.makedirs(DATA_DIR, exist_ok=True)
DB_PATH = os.path.join(DATA_DIR, 'breeds.db')
JSON_OUT = os.path.join(DATA_DIR, 'breeds.json')
SAMPLE_JSON = os.path.join(DATA_DIR, 'sample_breeds.json')

def setup_db():
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    # Replace existing table to ensure schema matches this seeder's expected fields
    c.execute('DROP TABLE IF EXISTS breeds')
    c.execute('''
        CREATE TABLE breeds (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT,
            species TEXT,
            milk_yield_min REAL,
            milk_yield_max REAL,
            location TEXT,
            image_url TEXT,
            description TEXT
        )
    ''')
    conn.commit()
    conn.close()

def seed():
    if not os.path.exists(SAMPLE_JSON):
        print('Sample JSON not found:', SAMPLE_JSON)
        return
    with open(SAMPLE_JSON, 'r', encoding='utf-8') as f:
        breeds = json.load(f)

    # write JSON_OUT for API fallback
    with open(JSON_OUT, 'w', encoding='utf-8') as f:
        json.dump(breeds, f, indent=2, ensure_ascii=False)
    print('Wrote JSON to', JSON_OUT)

    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute('DELETE FROM breeds')
    for b in breeds:
        c.execute('''INSERT INTO breeds (name, species, milk_yield_min, milk_yield_max, location, image_url, description)
                     VALUES (?, ?, ?, ?, ?, ?, ?)''', (
            b.get('name'), b.get('species'), b.get('milk_yield_min'), b.get('milk_yield_max'), b.get('location'), b.get('image_url'), b.get('description')
        ))
    conn.commit()
    conn.close()
    print('Inserted', len(breeds), 'rows into', DB_PATH)

if __name__ == '__main__':
    setup_db()
    seed()
