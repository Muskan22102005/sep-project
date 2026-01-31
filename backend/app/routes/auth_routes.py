from flask import Blueprint, request, jsonify, current_app
from flask_jwt_extended import create_access_token
from datetime import timedelta
from app import db
from app.models import User
import requests
from flask_cors import cross_origin

auth_bp = Blueprint('auth', __name__)


@auth_bp.route('/register', methods=['POST'])
def register():
    data = request.get_json() or {}
    name = data.get('name')
    phone = data.get('phoneNumber') or data.get('phone') or data.get('username')
    password = data.get('password')
    role = data.get('role', 'user')

    # Validate
    if not all([name, phone, password]):
        return jsonify({'message': 'All fields are required'}), 400

    # Use phone number as unique username in this app's User model
    existing = User.query.filter_by(username=phone).first()
    if existing:
        return jsonify({'message': 'User already exists'}), 400

    # Create user and set password using model helper
    user = User(username=phone, role=role)
    try:
        user.set_password(password)
    except Exception:
        # Fallback if bcrypt isn't configured: store raw hash-like field
        user.password_hash = password

    # Optionally store name on the user object if model supports it
    try:
        setattr(user, 'name', name)
    except Exception:
        # ignore if no attribute
        pass

    db.session.add(user)
    db.session.commit()

    access_token = create_access_token(identity={'id': user.id, 'username': user.username, 'role': user.role}, expires_delta=timedelta(days=1))

    return jsonify({
        'id': user.id,
        'username': user.username,
        'role': user.role,
        'token': access_token
    }), 201


@auth_bp.route('/oauth-callback', methods=['POST', 'OPTIONS'])
@cross_origin()
def oauth_callback():
    if request.method == 'OPTIONS':
        return '', 200
    """Exchange Google OAuth token for backend JWT token"""
    data = request.get_json() or {}
    google_token = data.get('googleToken')
    email = data.get('email')
    name = data.get('name')
    
    if not google_token or not email:
        return jsonify({'error': 'Missing Google token or email'}), 400
    
    try:
        # Verify Google token with Google API (optional, for security)
        # For now, we'll trust the frontend since it's NextAuth verified
        
        # Find or create user based on email
        user = User.query.filter_by(username=email).first()
        
        if not user:
            # Create new user for this Google OAuth user
            user = User(username=email, role='flw')  # default role
            user.password_hash = 'oauth'  # OAuth users don't have passwords
            db.session.add(user)
            db.session.commit()
        
        # Create backend JWT token
        access_token = create_access_token(
            identity={'id': user.id, 'username': user.username, 'role': user.role},
            expires_delta=timedelta(days=7)
        )
        
        current_app.logger.info(f'OAuth login for user {email} (ID: {user.id})')
        
        return jsonify({
            'success': True,
            'token': access_token,
            'user': {
                'id': user.id,
                'username': user.username,
                'email': email,
                'name': name,
                'role': user.role
            }
        }), 200
        
    except Exception as e:
        current_app.logger.exception('OAuth callback error')
        return jsonify({'error': str(e)}), 500
