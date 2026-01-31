import sqlite3
from pathlib import Path

# Same BREEDS data used elsewhere
BREEDS = [
    ("Gir", "Cattle", "Gujarat", "Known for high milk yield and docile temperament.", "https://res.cloudinary.com/dvohglwfl/image/upload/v1761999193/Screenshot_2025-11-01_173946_uqknda.png"),
    ("Sahiwal", "Cattle", "Punjab", "Heat tolerant dairy breed, reddish brown color.", "https://res.cloudinary.com/dvohglwfl/image/upload/v1761999193/Screenshot_2025-11-01_173946_uqknda.png"),
    ("Tharparkar", "Cattle", "Rajasthan", "Dual-purpose breed for milk and draught, hardy in arid zones.", "https://res.cloudinary.com/dvohglwfl/image/upload/v1761999314/Screenshot_2025-11-01_174041_v8gckg.png"),
    ("Red Sindhi", "Cattle", "Sindh region", "Milch breed with reddish coat and high adaptability.", "https://res.cloudinary.com/dvohglwfl/image/upload/v1761999360/Screenshot_2025-11-01_174058_a0mm4y.png"),
    ("Hariana", "Cattle", "Haryana", "Dual-purpose breed, good draught power and milk yield.", "https://res.cloudinary.com/dvohglwfl/image/upload/v1761999400/Screenshot_2025-11-01_174120_vvuisk.png"),
    ("Rathi", "Cattle", "Rajasthan", "Popular milch breed from arid regions.", "https://res.cloudinary.com/dvohglwfl/image/upload/v1761999436/Screenshot_2025-11-01_174141_ykyk0g.png"),
    ("Ongole", "Cattle", "Andhra Pradesh", "Strong draught animal, also known for export.", "https://res.cloudinary.com/dvohglwfl/image/upload/v1761999466/Screenshot_2025-11-01_174158_kt959w.png"),
    ("Kankrej", "Cattle", "Gujarat and Rajasthan", "Dual-purpose breed with lyre-shaped horns.", "https://res.cloudinary.com/dvohglwfl/image/upload/v1761999505/Screenshot_2025-11-01_174222_sng5je.png"),
    ("Deoni", "Cattle", "Maharashtra", "Milch breed adapted to semi-arid conditions.", "https://res.cloudinary.com/dvohglwfl/image/upload/v1761999533/Screenshot_2025-11-01_174234_me0gpm.png"),
    ("Khillari", "Cattle", "Maharashtra", "Draught breed known for speed and endurance.", "https://res.cloudinary.com/dvohglwfl/image/upload/v1761999557/Screenshot_2025-11-01_174246_l5zbo6.png"),
]


def main():
    base = Path(__file__).resolve().parent
    db_path = base / "data" / "breeds.db"
    db_path.parent.mkdir(parents=True, exist_ok=True)

    conn = sqlite3.connect(str(db_path))
    cur = conn.cursor()

    cur.execute('''
        CREATE TABLE IF NOT EXISTS breeds (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT UNIQUE,
            species TEXT,
            origin_region TEXT,
            traits TEXT,
            image_url TEXT
        )
    ''')

    for name, species, origin, traits, image_url in BREEDS:
        # Insert or replace preserving existing id if present
        cur.execute('''
            INSERT OR REPLACE INTO breeds (id, name, species, origin_region, traits, image_url)
            VALUES ((SELECT id FROM breeds WHERE name=?), ?, ?, ?, ?, ?)
        ''', (name, name, species, origin, traits, image_url))

    conn.commit()
    # Print verification
    for name, *_ in BREEDS:
        cur.execute('SELECT name, image_url FROM breeds WHERE name=?', (name,))
        row = cur.fetchone()
        print(row)

    conn.close()


if __name__ == '__main__':
    main()
