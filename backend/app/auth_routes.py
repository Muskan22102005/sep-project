from flask import Blueprint, request, jsonify, current_app, send_from_directory, url_for
from flask_jwt_extended import create_access_token
from datetime import timedelta
from app import db
from app.models import User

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


@auth_bp.route('/login', methods=['POST'])
def login():
    data = request.get_json() or {}
    username = data.get('username') or data.get('phone') or data.get('phoneNumber')
    password = data.get('password')

    if not username or not password:
        return jsonify({'message': 'Username and password required'}), 400

    user = User.query.filter_by(username=username).first()
    if not user or not user.check_password(password):
        return jsonify({'message': 'Invalid credentials'}), 401

    access_token = create_access_token(identity={'id': user.id, 'username': user.username, 'role': user.role}, expires_delta=timedelta(days=1))
    return jsonify({'id': user.id, 'username': user.username, 'role': user.role, 'token': access_token}), 200


from flask_jwt_extended import jwt_required, get_jwt_identity


@auth_bp.route('/protected', methods=['GET'])
@jwt_required()
def protected():
    identity = get_jwt_identity()
    return jsonify({'logged_in_as': identity}), 200


@auth_bp.route('/avatar', methods=['POST'])
@jwt_required()
def upload_avatar():
    """Upload and set the current user's avatar image.
    Accepts multipart/form-data with field name 'avatar'.
    Stores file under backend/app/uploads/avatars and saves URL in users.avatar_url.
    """
    if 'avatar' not in request.files:
        return jsonify({'message': 'No avatar file provided'}), 400

    file = request.files['avatar']
    if not file or file.filename == '':
        return jsonify({'message': 'Empty file'}), 400

    from werkzeug.utils import secure_filename
    import os, uuid

    # First preference: Cloudinary if configured
    try:
        import cloudinary
        import cloudinary.uploader
        from cloudinary.utils import cloudinary_url
        cfg = cloudinary.config()
        if getattr(cfg, 'cloud_name', None):
            # Upload original to Cloudinary (let Cloudinary handle scaling)
            up = cloudinary.uploader.upload(
                file,
                folder='avatars',
                resource_type='image'
            )
            public_id = up.get('public_id')
            # Build a small, face-centered jpeg thumbnail URL
            thumb_url, _ = cloudinary_url(
                public_id,
                width=128,
                height=128,
                crop='fill',
                gravity='auto',
                quality='auto:good',
                format='jpg',
                secure=True
            )
            rel_url = thumb_url
            absolute = thumb_url

            # Persist on user and return
            ident = get_jwt_identity() or {}
            user = User.query.get(ident.get('id')) if ident else None
            if not user:
                return jsonify({'message': 'User not found'}), 404
            user.avatar_url = absolute
            db.session.commit()
            return jsonify({'avatar_url': absolute, 'relative_url': rel_url}), 200
    except Exception:
        # Cloudinary not installed or not configured; fall back to local disk
        pass

    # Fallback: save to local disk and create a 128px thumbnail (if Pillow available)
    base_upload_dir = os.path.join(current_app.root_path, 'uploads')
    avatar_dir = os.path.join(base_upload_dir, 'avatars')
    os.makedirs(avatar_dir, exist_ok=True)

    ext = ''
    if '.' in file.filename:
        ext = '.' + file.filename.rsplit('.', 1)[1].lower()
    fname = secure_filename(f"avatar_{uuid.uuid4().hex}{ext}")
    path = os.path.join(avatar_dir, fname)
    try:
        file.save(path)
    except Exception as e:
        return jsonify({'message': 'Could not save file', 'error': str(e)}), 500

    rel_url = f"/uploads/avatars/{fname}"
    try:
        from PIL import Image
        thumb_dir = os.path.join(avatar_dir, 'thumbs')
        os.makedirs(thumb_dir, exist_ok=True)
        base_name, _ = os.path.splitext(fname)
        thumb_name = f"{base_name}_128.jpg"
        thumb_path = os.path.join(thumb_dir, thumb_name)

        with Image.open(path) as im:
            if im.mode not in ('RGB', 'L'):
                im = im.convert('RGB')
            im.thumbnail((128, 128), Image.LANCZOS)
            im.save(thumb_path, format='JPEG', quality=82, optimize=True)

        rel_url = f"/uploads/avatars/thumbs/{thumb_name}"
    except Exception:
        pass

    # Persist on the user
    ident = get_jwt_identity() or {}
    user = User.query.get(ident.get('id')) if ident else None
    if not user:
        return jsonify({'message': 'User not found'}), 404
    user.avatar_url = rel_url
    db.session.commit()

    # Return absolute URL for convenience
    try:
        absolute = request.host_url.rstrip('/') + rel_url
    except Exception:
        absolute = rel_url

    return jsonify({'avatar_url': absolute, 'relative_url': rel_url}), 200
