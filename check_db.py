import sqlite3
import os

db_path = os.path.abspath('d:/.venv/data/dev.db')
print(f"Checking database at: {db_path}")
print(f"Database exists: {os.path.exists(db_path)}")

try:
    conn = sqlite3.connect(db_path)
    cur = conn.cursor()
    
    # Check breed count
    cur.execute("SELECT COUNT(*) FROM breed")
    count = cur.fetchone()[0]
    print(f"\nTotal breeds in database: {count}")
    
    # List all breeds
    cur.execute("SELECT id, name, species, origin_region, traits FROM breed")
    rows = cur.fetchall()
    print("\nBreeds in database:")
    for row in rows:
        print(f"  ID: {row[0]}, Name: {row[1]}, Species: {row[2]}, Origin: {row[3]}, Traits: {row[4][:60] if row[4] else 'None'}...")
    
    conn.close()
except Exception as e:
    print(f"Error: {e}")
