import os
from pathlib import Path

from app import create_app, db
from app.models import Breed


EXPECTED_BREEDS = {
    "Gir",
    "Sahiwal",
    "Tharparkar",
    "Red Sindhi",
    "Hariana",
    "Murrah",
    "Mehsana",
    "Nili Ravi",
    "Jaffarabadi",
    "Surti",
}


def test_seeded_breeds_exist():
    # Ensure we point the app at the repo dev.db created by the seeder
    base = Path(__file__).resolve().parents[1]
    dev_db = base / "data" / "dev.db"
    assert dev_db.exists(), f"dev.db not found at {dev_db} — run seed_breeds.py first"

    os.environ["DATABASE_URL"] = f"sqlite:///{str(dev_db).replace('\\', '/')}"
    app = create_app()

    with app.app_context():
        # trigger model/table availability
        db.create_all()
        names = {b.name for b in Breed.query.all()}

    missing = EXPECTED_BREEDS - names
    assert not missing, f"Missing seeded breeds: {sorted(missing)}"
