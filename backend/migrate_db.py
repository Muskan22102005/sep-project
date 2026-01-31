#!/usr/bin/env python3
"""
Migrate the database by dropping old tables and creating new ones with updated schema.
"""
import os
from app import create_app, db

def migrate_database():
    """Drop all tables and recreate them with the updated schema."""
    app = create_app()
    
    with app.app_context():
        print("Starting database migration...")
        
        # Drop all existing tables
        print("Dropping all existing tables...")
        db.drop_all()
        print("✓ All tables dropped")
        
        # Create all tables with new schema
        print("Creating tables with updated schema...")
        db.create_all()
        print("✓ All tables created with new schema")
        
        print("\n✅ Database migration completed successfully!")
        print("You can now run seed_breeds.py to populate the database.")
        
        return True

if __name__ == "__main__":
    import sys
    success = migrate_database()
    sys.exit(0 if success else 1)
