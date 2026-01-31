#!/usr/bin/env python3
import os
import sys

# Set up path to find backend modules
sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'backend'))

# Set up database URL before importing app
base_dir = os.path.dirname(__file__)
data_dir = os.path.join(base_dir, 'data')
os.makedirs(data_dir, exist_ok=True)
sqlite_path = os.path.join(data_dir, 'dev.db')
os.environ['DATABASE_URL'] = f'sqlite:///{os.path.abspath(sqlite_path)}'

# Now run the seeder
from backend.seed_breeds import seed_breeds

if __name__ == "__main__":
    success = seed_breeds()
    sys.exit(0 if success else 1)
