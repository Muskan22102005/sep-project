#!/usr/bin/env python
from dotenv import load_dotenv
load_dotenv()

import os
from app import create_app, db
from sqlalchemy import text

# Ensure DATABASE_URL is set
if not os.environ.get('DATABASE_URL'):
    base_dir = os.path.abspath(os.path.dirname(__file__))
    root_dir = os.path.dirname(base_dir)
    data_dir = os.path.join(root_dir, 'data')
    os.makedirs(data_dir, exist_ok=True)
    sqlite_path = os.path.join(data_dir, 'dev.db')
    abs_sqlite = os.path.abspath(sqlite_path)
    os.environ['DATABASE_URL'] = f'sqlite:///{abs_sqlite}'

app = create_app()

with app.app_context():
    try:
        # Try to add the column using SQLAlchemy's text()
        with db.engine.begin() as connection:
            connection.execute(text('ALTER TABLE users ADD COLUMN access BOOLEAN DEFAULT 1'))
        print("Successfully added 'access' column to users table")
    except Exception as e:
        if "duplicate column name" in str(e) or "column access already exists" in str(e).lower():
            print("Column 'access' already exists in users table")
        else:
            print(f"Error: {e}")


