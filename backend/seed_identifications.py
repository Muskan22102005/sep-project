"""Seed identification records for a specific user.

Usage (PowerShell):
  & d:\.venv\.venv\Scripts\Activate.ps1; Set-Location d:\.venv\backend; python seed_identifications.py --email user@example.com --count 6

If the user does not exist it will be created. Ensures a small set of
breeds exist (Gir, Sahiwal, Murrah, Tharparkar) and then inserts a mix of
high and lower confidence identifications with timestamps spread across
and outside the last 7 days so summary stats can be verified.
"""

import argparse
import os
import random
import datetime as dt

from app import create_app, db
from app.models import User, Breed, Identification


BREEDS = [
    ("Gir", "Cattle", "Gujarat"),
    ("Sahiwal", "Cattle", "Punjab"),
    ("Murrah", "Buffalo", "Haryana"),
    ("Tharparkar", "Cattle", "Rajasthan"),
]


def get_or_create_user(email: str) -> User:
    user = User.query.filter_by(username=email).first()
    if not user:
        user = User(username=email, role="flw")
        # Mark password as oauth placeholder
        user.password_hash = "oauth"
        db.session.add(user)
        db.session.flush()
    return user


def get_or_create_breed(name: str, species: str, origin: str) -> Breed:
    breed = Breed.query.filter_by(name=name).first()
    if not breed:
        breed = Breed(name=name, species=species, origin_region=origin)
        db.session.add(breed)
        db.session.flush()
    return breed


def seed_identifications(user: User, count: int):
    # Ensure breeds present
    breeds = [get_or_create_breed(*b) for b in BREEDS]

    now = dt.datetime.utcnow()
    # Pre-create varied timestamps: distribute across 0..10 days
    day_offsets = [0, 1, 2, 3, 5, 6, 8, 10]
    # Confidence values (mix high >80 and lower)
    confidences = [92.4, 87.1, 81.0, 76.5, 64.2, 89.7, 55.3, 95.0, 83.3, 78.9]

    created = 0
    for i in range(count):
        breed = random.choice(breeds)
        # Pick confidence ensuring at least some high confidence
        conf = confidences[i % len(confidences)]
        # Cycle through offsets so several are within 7 days and some older
        offset_days = day_offsets[i % len(day_offsets)]
        when = now - dt.timedelta(days=offset_days)

        ident = Identification(
            user_id=user.id,
            confirmed_breed_id=breed.id,
            ai_predicted_breed_name=breed.name,
            ai_confidence_score=conf,
            image_url="",  # Could be populated with uploaded path later
            gps_latitude=None,
            gps_longitude=None,
            created_at=when,
        )
        db.session.add(ident)
        created += 1

    db.session.commit()
    return created


def compute_summary(user: User):
    week_ago = dt.datetime.utcnow() - dt.timedelta(days=7)
    q = Identification.query.filter_by(user_id=user.id)
    total = q.count()
    high_confidence = q.filter(Identification.ai_confidence_score > 80).count()
    this_week = q.filter(Identification.created_at >= week_ago).count()
    return {"total": total, "high_confidence": high_confidence, "this_week": this_week}


def main():
    parser = argparse.ArgumentParser(description="Seed identifications for a user")
    parser.add_argument("--email", required=True, help="User email/username to seed for")
    parser.add_argument("--count", type=int, default=8, help="Number of identifications to add")
    args = parser.parse_args()

    app = create_app()
    with app.app_context():
        user = get_or_create_user(args.email)
        before = compute_summary(user)
        added = seed_identifications(user, args.count)
        after = compute_summary(user)

        print(f"Seeded {added} identifications for user '{user.username}' (ID {user.id}).")
        print("Before:", before)
        print("After:", after)
        print("Verification: high_confidence >80; this_week counts records within last 7 days.")


if __name__ == "__main__":
    main()
