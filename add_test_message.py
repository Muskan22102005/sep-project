"""
Add a test contact message to the database
"""
import os
import sys

# Add backend to path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'backend'))

from app import create_app, db
from app.models import ContactMessage

app = create_app()

with app.app_context():
    try:
        # Create a test message
        test_message = ContactMessage(
            name='Test User',
            email='test@example.com',
            subject='general',
            message='This is a test message to verify the contact form and admin panel integration is working correctly.'
        )
        
        db.session.add(test_message)
        db.session.commit()
        
        print("✓ Test message added successfully!")
        print(f"\nMessage Details:")
        print(f"ID: {test_message.id}")
        print(f"Name: {test_message.name}")
        print(f"Email: {test_message.email}")
        print(f"Subject: {test_message.subject}")
        print(f"Message: {test_message.message}")
        print(f"Created: {test_message.created_at}")
        
        # Count total messages
        total = ContactMessage.query.count()
        print(f"\n✓ Total messages in database: {total}")
        print("\nYou can now view this message in the admin panel under the 'Messages' tab.")
        
    except Exception as e:
        print(f"✗ Error adding test message: {e}")
        db.session.rollback()
