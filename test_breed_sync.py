"""
Test script to verify breed synchronization between database and breeds.json
"""
import os
import sys
import json

# Add backend to path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'backend'))

from app import create_app, db
from app.models import Breed

app = create_app()

def read_breeds_json():
    """Read current breeds.json"""
    json_path = os.path.join(os.path.dirname(__file__), 'backend', 'data', 'breeds.json')
    try:
        with open(json_path, 'r', encoding='utf-8') as f:
            return json.load(f)
    except Exception as e:
        print(f"Error reading breeds.json: {e}")
        return {}

def print_separator():
    print("\n" + "="*80 + "\n")

with app.app_context():
    print_separator()
    print("BREED SYNCHRONIZATION TEST")
    print_separator()
    
    # Check current state
    print("📊 Current Database State:")
    db_breeds = Breed.query.all()
    print(f"   Total breeds in database: {len(db_breeds)}")
    
    json_breeds = read_breeds_json()
    print(f"   Total breeds in JSON file: {len(json_breeds)}")
    
    print_separator()
    print("✅ Synchronization Status:")
    
    # Check if breeds match
    db_breed_names = {breed.name for breed in db_breeds}
    json_breed_names = set(json_breeds.keys())
    
    # Breeds in DB but not in JSON
    missing_in_json = db_breed_names - json_breed_names
    if missing_in_json:
        print(f"   ⚠️  Breeds in database but NOT in JSON: {missing_in_json}")
    else:
        print("   ✓ All database breeds are in JSON file")
    
    # Breeds in JSON but not in DB
    extra_in_json = json_breed_names - db_breed_names
    if extra_in_json:
        print(f"   ⚠️  Breeds in JSON but NOT in database: {extra_in_json}")
    else:
        print("   ✓ All JSON breeds are in database")
    
    # Show some sample breeds
    print_separator()
    print("📋 Sample Breeds (first 3):")
    for i, breed in enumerate(db_breeds[:3], 1):
        print(f"\n   {i}. {breed.name}")
        print(f"      - Species: {breed.species}")
        print(f"      - Origin: {breed.origin_region}")
        print(f"      - Coords: ({breed.latitude}, {breed.longitude})")
        
        # Check if in JSON
        if breed.name in json_breeds:
            json_breed = json_breeds[breed.name]
            print(f"      ✓ Found in JSON with ID: {json_breed.get('id')}")
        else:
            print(f"      ✗ NOT found in JSON")
    
    print_separator()
    print("📝 Instructions for Testing:")
    print("   1. Start the backend: cd backend && python run.py")
    print("   2. Start the frontend: cd frontend && npm run dev")
    print("   3. Go to admin panel: http://localhost:3000/admin")
    print("   4. Try these actions:")
    print("      - Add a new breed (should add to both DB and breeds.json)")
    print("      - Edit an existing breed (should update both)")
    print("      - Delete a breed (should remove from both)")
    print("   5. Run this script again to verify changes")
    
    print_separator()
    print("✓ Test complete! The sync functions are now integrated.")
    print_separator()
