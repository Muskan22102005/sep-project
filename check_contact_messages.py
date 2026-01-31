"""
Check if contact_messages table exists and display any messages
"""
import os
import sys

# Add backend to path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'backend'))

from app import create_app, db
from app.models import ContactMessage

app = create_app()

with app.app_context():
    # Check if table exists
    try:
        messages = ContactMessage.query.all()
        print(f"\n✓ contact_messages table exists")
        print(f"✓ Found {len(messages)} message(s) in database\n")
        
        if messages:
            print("Existing messages:")
            print("-" * 80)
            for msg in messages:
                print(f"\nID: {msg.id}")
                print(f"Name: {msg.name}")
                print(f"Email: {msg.email}")
                print(f"Subject: {msg.subject}")
                print(f"Message: {msg.message[:100]}..." if len(msg.message) > 100 else f"Message: {msg.message}")
                print(f"Created: {msg.created_at}")
                print("-" * 80)
        else:
            print("No messages in database yet. Submit a message through the contact form to test.")
            
    except Exception as e:
        print(f"\n✗ Error accessing contact_messages table: {e}")
        print("\nCreating contact_messages table...")
        try:
            db.create_all()
            print("✓ Tables created successfully")
            print("\nYou can now submit messages through the contact form.")
        except Exception as e2:
            print(f"✗ Error creating tables: {e2}")
