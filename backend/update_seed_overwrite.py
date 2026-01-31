import os
import sqlite3
from pathlib import Path

from app import create_app, db
from app.models import Breed

# Copy the same BREEDS list used by seed_breeds.py
BREEDS = [
    {"name": "Gir", "species": "Cattle", "origin": "Gujarat",
     "description": "Known for high milk yield and docile temperament.",
     "image_url": "https://res.cloudinary.com/dvohglwfl/image/upload/v1761999193/Screenshot_2025-11-01_173946_uqknda.png"},
    {"name": "Sahiwal", "species": "Cattle", "origin": "Punjab",
     "description": "Heat tolerant dairy breed, reddish brown color.",
     "image_url": "https://res.cloudinary.com/dvohglwfl/image/upload/v1761999193/Screenshot_2025-11-01_173946_uqknda.png"},
    {"name": "Tharparkar", "species": "Cattle", "origin": "Rajasthan",
     "description": "Dual-purpose breed for milk and draught, hardy in arid zones.",
     "image_url": "https://res.cloudinary.com/dvohglwfl/image/upload/v1761999314/Screenshot_2025-11-01_174041_v8gckg.png"},
    {"name": "Red Sindhi", "species": "Cattle", "origin": "Sindh region",
     "description": "Milch breed with reddish coat and high adaptability.",
     "image_url": "https://res.cloudinary.com/dvohglwfl/image/upload/v1761999360/Screenshot_2025-11-01_174058_a0mm4y.png"},
    {"name": "Hariana", "species": "Cattle", "origin": "Haryana",
     "description": "Dual-purpose breed, good draught power and milk yield.",
     "image_url": "https://res.cloudinary.com/dvohglwfl/image/upload/v1761999400/Screenshot_2025-11-01_174120_vvuisk.png"},
    {"name": "Rathi", "species": "Cattle", "origin": "Rajasthan",
     "description": "Popular milch breed from arid regions.",
     "image_url": "https://res.cloudinary.com/dvohglwfl/image/upload/v1761999436/Screenshot_2025-11-01_174141_ykyk0g.png"},
    {"name": "Ongole", "species": "Cattle", "origin": "Andhra Pradesh",
     "description": "Strong draught animal, also known for export.",
     "image_url": "https://res.cloudinary.com/dvohglwfl/image/upload/v1761999466/Screenshot_2025-11-01_174158_kt959w.png"},
    {"name": "Kankrej", "species": "Cattle", "origin": "Gujarat and Rajasthan",
     "description": "Dual-purpose breed with lyre-shaped horns.",
     "image_url": "https://res.cloudinary.com/dvohglwfl/image/upload/v1761999505/Screenshot_2025-11-01_174222_sng5je.png"},
    {"name": "Deoni", "species": "Cattle", "origin": "Maharashtra",
     "description": "Milch breed adapted to semi-arid conditions.",
     "image_url": "https://res.cloudinary.com/dvohglwfl/image/upload/v1761999533/Screenshot_2025-11-01_174234_me0gpm.png"},
    {"name": "Khillari", "species": "Cattle", "origin": "Maharashtra",
     "description": "Draught breed known for speed and endurance.",
     "image_url": "https://res.cloudinary.com/dvohglwfl/image/upload/v1761999557/Screenshot_2025-11-01_174246_l5zbo6.png"},
]


def main():
    base = Path(__file__).resolve().parent
    dev_db = base / "data" / "dev.db"
    dev_db.parent.mkdir(parents=True, exist_ok=True)
    os.environ["DATABASE_URL"] = f"sqlite:///{str(dev_db).replace('\\', '/')}"

    app = create_app()
    updated = 0
    created = 0
    with app.app_context():
        for b in BREEDS:
            name = b["name"]
            existing = Breed.query.filter_by(name=name).first()
            if existing:
                # Overwrite fields to ensure your Cloudinary URLs are used
                existing.species = b.get("species")
                existing.origin_region = b.get("origin")
                existing.traits = b.get("description")
                existing.image_url = b.get("image_url")
                updated += 1
            else:
                breed = Breed(
                    name=b["name"],
                    species=b.get("species"),
                    origin_region=b.get("origin"),
                    traits=b.get("description"),
                    image_url=b.get("image_url"),
                )
                db.session.add(breed)
                created += 1

        db.session.commit()

        print(f"✅ Updated: {updated}, Created: {created}")
        # Print resulting image_url for each breed for verification
        for b in BREEDS:
            rec = Breed.query.filter_by(name=b["name"]).first()
            print(f"{rec.name}: {rec.image_url}")


if __name__ == "__main__":
    main()
