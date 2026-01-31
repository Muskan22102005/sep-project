import argparse
import os
import requests
import sqlite3
import bs4
from datetime import datetime
from pathlib import Path

DEFAULT_SNAPSHOT_PATH = Path("backend/data/snapshots/native_breeds.html")
DEFAULT_DB_PATH = Path("backend/data/breeds.db")
APP_DB_PATH = Path("backend/app.db")
SOURCE_URL = "https://www.nddb.coop/cattle-buffalo-breeds"


def fetch_html(url: str) -> str:
    """Fetch HTML content from the URL."""
    print(f"[{datetime.now():%H:%M:%S}] 🌐 Fetching data from {url} ...")
    resp = requests.get(url, timeout=15)
    resp.raise_for_status()
    return resp.text


def save_snapshot(html: str, path: Path):
    """Save HTML snapshot for offline use."""
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(html, encoding="utf-8")
    print(f"[{datetime.now():%H:%M:%S}] 💾 Snapshot saved at {path}")


def load_snapshot(path: Path) -> str:
    """Load HTML snapshot if available."""
    if not path.exists():
        raise FileNotFoundError(f"Snapshot file not found: {path}")
    print(f"[{datetime.now():%H:%M:%S}] 📂 Loaded snapshot from {path}")
    return path.read_text(encoding="utf-8")


def setup_db(path: Path):
    """Initialize the breeds database."""
    conn = sqlite3.connect(str(path))
    cur = conn.cursor()
    cur.execute("""
        CREATE TABLE IF NOT EXISTS breeds (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT,
            origin TEXT,
            traits TEXT,
            image_url TEXT
        )
    """)
    conn.commit()
    print(f"[{datetime.now():%H:%M:%S}] ✅ Database setup complete.")
    return conn


def parse_html_and_store(html: str, conn):
    """Parse breed list HTML from either NDDB's format or our simple table snapshot.
    Returns a list of breed dictionaries with normalized fields.
    """
    breeds = []
    soup = bs4.BeautifulSoup(html, 'html.parser')

    # First try parsing as simple table (our snapshot format)
    table = soup.find('table')
    if table and table.find_all('tr'):
        for row in table.find_all('tr'):
            try:
                cols = [td.get_text(strip=True) for td in row.find_all('td')]
                if len(cols) >= 3:
                    name = cols[0]
                    origin = cols[1]
                    milk_yield = cols[2]

                    yield_desc = f"Milk yield: {milk_yield} litres"
                    
                    breeds.append({
                        "name": name,
                        "species": "Cattle",  # Default for simple table
                        "origin": origin,
                        "traits": yield_desc,
                        "image_url": ""  # We'll get this from the DB
                    })
            except (AttributeError, ValueError, IndexError) as e:
                print(f"[{datetime.now():%H:%M:%S}] ⚠️ Failed to parse table row: {e}")
                continue

    # If no breeds found, try parsing as NDDB format
    if not breeds:
        for section in soup.find_all('div', class_='category-content'):
            header = section.find('h2')
            if not header:
                continue

            # Determine species from section header
            species = None
            if 'cattle' in header.text.lower():
                species = 'Cattle'
            elif 'buffalo' in header.text.lower():
                species = 'Buffalo'
            else:
                continue

            # Process breed entries in this section
            for item in section.find_all('div', class_='category-item'):
                try:
                    breed_name = item.find('h3').get_text(strip=True)
                    
                    # Extract region/origin and description
                    desc = item.find('div', class_='item-description')
                    desc_text = desc.get_text(strip=True) if desc else ""
                    
                    # Look for origin/region in the first sentence
                    origin = ""
                    if "from" in desc_text.lower():
                        origin = desc_text.split("from")[1].split(".")[0].strip()
                    
                    breeds.append({
                        "name": breed_name,
                        "species": species,
                        "origin": origin,
                        "traits": desc_text,
                        "image_url": ""  # We'll get this from the DB
                    })
                except (AttributeError, ValueError) as e:
                    print(f"[{datetime.now():%H:%M:%S}] ⚠️ Failed to parse breed: {e}")
                    continue

    print(f"[{datetime.now():%H:%M:%S}] 🐮 Parsed {len(breeds)} breeds from HTML.")
    return breeds


def save_to_database(conn, breeds):
    """Upsert breed records into the given SQLite connection.

    This function inspects the `breeds` table columns and inserts only the
    keys that exist. It uses INSERT OR REPLACE with a subselect on name to
    preserve existing IDs when present.
    """
    if not breeds:
        print(f"[{datetime.now():%H:%M:%S}] ⚠️ No breeds to save.")
        return

    cur = conn.cursor()
    # Inspect existing table columns
    cur.execute("PRAGMA table_info(breeds)")
    cols = [row[1] for row in cur.fetchall()]

    # Common keys we may have from the parser; map to DB columns when present
    candidate_keys = ["name", "species", "origin", "traits", "image_url", "milk_yield_min", "milk_yield_max", "location", "description"]
    insert_cols = [k for k in candidate_keys if k in cols]

    if not insert_cols:
        # Fallback: if table exists but columns do not match, just abort
        print(f"[{datetime.now():%H:%M:%S}] ❌ No compatible columns found in DB table 'breeds': {cols}")
        return

    placeholders = ", ".join(["?"] * len(insert_cols))
    cols_sql = ", ".join(insert_cols)

    # We'll upsert by matching on name; use SELECT id FROM breeds WHERE name=?
    for b in breeds:
        values = [b.get(c) for c in insert_cols]
        try:
            cur.execute(
                f"INSERT OR REPLACE INTO breeds (id, {cols_sql}) VALUES ((SELECT id FROM breeds WHERE name=?), {placeholders})",
                tuple([b.get("name")] + values)
            )
        except Exception as e:
            print(f"[{datetime.now():%H:%M:%S}] ⚠️ Failed to upsert breed {b.get('name')}: {e}")

    conn.commit()
    print(f"[{datetime.now():%H:%M:%S}] � Upserted {len(breeds)} breeds into DB.")


def main():
    parser = argparse.ArgumentParser(description="Fetch native breed data.")
    parser.add_argument("--offline", action="store_true", help="Use snapshot instead of fetching online")
    parser.add_argument("--snapshot-path", type=Path, default=DEFAULT_SNAPSHOT_PATH, help="Path to read snapshot")
    parser.add_argument("--snapshot-save-path", type=Path, help="Path to save HTML snapshot")
    parser.add_argument("--use-app-db", action="store_true", help="Write directly into Flask app DB")

    args = parser.parse_args()

    # Choose DB
    db_path = APP_DB_PATH if args.use_app_db else DEFAULT_DB_PATH
    conn = setup_db(db_path)

    html = None
    if args.offline:
        try:
            html = load_snapshot(args.snapshot_path)
        except FileNotFoundError as e:
            print(f"❌ Offline mode failed: {e}")
            return
    else:
        try:
            html = fetch_html(SOURCE_URL)
            save_path = args.snapshot_save_path or args.snapshot_path
            save_snapshot(html, save_path)
        except Exception as e:
            print(f"❌ Online fetch failed: {e}")
            return

    parse_html_and_store(html, conn)
    conn.close()
    print(f"[{datetime.now():%H:%M:%S}] ✅ Done.")


if __name__ == "__main__":
    main()
