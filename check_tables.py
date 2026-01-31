import sqlite3
import os

db_path = os.path.abspath('d:/.venv/data/dev.db')
print(f"Checking database at: {db_path}")

try:
    conn = sqlite3.connect(db_path)
    cur = conn.cursor()
    
    # Check all tables
    cur.execute("SELECT name FROM sqlite_master WHERE type='table'")
    tables = cur.fetchall()
    print(f"\nTables in database: {[t[0] for t in tables]}")
    
    conn.close()
except Exception as e:
    print(f"Error: {e}")
