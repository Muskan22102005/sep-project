#!/usr/bin/env python3
"""
Seed the dev.db database with cattle breeds with enhanced information.
This script populates the breeds table with comprehensive breed data including
milk yield, characteristics, coordinates, and detailed descriptions.
"""
import os
import sys
import json
from app import create_app, db
from app.models import Breed

def seed_breeds():
    """Seed the database with breed data from breeds.json."""
    app = create_app()
    
    with app.app_context():
        print("Starting breed seeding...")
        
        # Load breed data from JSON file
        json_path = os.path.join(os.path.dirname(__file__), 'data', 'breeds.json')
        try:
            with open(json_path, 'r', encoding='utf-8') as f:
                breeds_data = json.load(f)
        except FileNotFoundError:
            print(f"❌ Error: breeds.json not found at {json_path}")
            return False
        except json.JSONDecodeError as e:
            print(f"❌ Error parsing breeds.json: {e}")
            return False
        
        # Clear existing breeds
        Breed.query.delete()
        db.session.commit()
        print("Cleared existing breeds")
        
        added_count = 0
        for breed_key, breed_data in breeds_data.items():
            try:
                # Check if breed already exists
                existing = Breed.query.filter_by(name=breed_data["name"]).first()
                if existing:
                    print(f"Breed '{breed_data['name']}' already exists, skipping.")
                    continue
                
                # Get coordinates
                coords = breed_data.get("coordinates", {})
                latitude = coords.get("lat")
                longitude = coords.get("lng")
                
                # Convert characteristics array to JSON string
                characteristics_json = json.dumps(breed_data.get("characteristics", []))
                
                # Create new breed
                breed = Breed(
                    name=breed_data["name"],
                    species=breed_data.get("species"),
                    origin_region=breed_data.get("origin"),
                    traits=breed_data.get("description"),
                    milk_yield=breed_data.get("milk_yield"),
                    description=breed_data.get("description"),
                    characteristics=characteristics_json,
                    image_url=breed_data.get("image_url"),
                    latitude=latitude,
                    longitude=longitude
                )
                
                db.session.add(breed)
                added_count += 1
                
                print(f"Added: {breed.name} ({breed.species}) from {breed.origin_region}")
                print(f"  - Milk Yield: {breed.milk_yield}")
                print(f"  - Coordinates: ({latitude}, {longitude})")
                
            except Exception as e:
                print(f"Error adding breed {breed_data.get('name', 'Unknown')}: {e}")
                db.session.rollback()
                continue
        
        try:
            db.session.commit()
            print(f"\n✅ Successfully added {added_count} breeds to the database!")
        except Exception as e:
            print(f"❌ Error committing to database: {e}")
            db.session.rollback()
            return False
            
        return True

if __name__ == "__main__":
    success = seed_breeds()
    sys.exit(0 if success else 1)
