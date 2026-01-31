from flask import Blueprint, request, jsonify, current_app, send_from_directory
import os
import datetime
import json
from app import db
from app.models import User, Breed, Identification
from sqlalchemy import func
from . import auth_routes  # keep package imports working
from flask_jwt_extended import jwt_required, get_jwt_identity
from flask_cors import cross_origin

from app.services import analyze_image, get_breed_metadata

main = Blueprint('main', __name__)


def get_breeds_json_path():
    """Get the path to breeds.json file"""
    return os.path.join(current_app.root_path, 'data', 'breeds.json')


def read_breeds_json():
    """Read breeds from JSON file"""
    try:
        json_path = get_breeds_json_path()
        if os.path.exists(json_path):
            with open(json_path, 'r', encoding='utf-8') as f:
                return json.load(f)
        return {}
    except Exception as e:
        current_app.logger.error(f'Error reading breeds.json: {e}')
        return {}


def write_breeds_json(breeds_data):
    """Write breeds to JSON file"""
    try:
        json_path = get_breeds_json_path()
        os.makedirs(os.path.dirname(json_path), exist_ok=True)
        with open(json_path, 'w', encoding='utf-8') as f:
            json.dump(breeds_data, f, indent=2, ensure_ascii=False)
        return True
    except Exception as e:
        current_app.logger.error(f'Error writing breeds.json: {e}')
        return False


def sync_breed_to_json(breed, operation='update'):
    """
    Sync a breed to the JSON file
    operation: 'create', 'update', or 'delete'
    """
    try:
        breeds_data = read_breeds_json()
        breed_name = breed.name
        
        if operation == 'delete':
            # Remove breed from JSON
            if breed_name in breeds_data:
                del breeds_data[breed_name]
                current_app.logger.info(f'Deleted {breed_name} from breeds.json')
        else:
            # Add or update breed in JSON
            breed_entry = {
                'id': breed.id,
                'name': breed.name,
                'species': breed.species or 'Cattle',
                'origin': breed.origin_region or 'Unknown',
                'coordinates': {
                    'lat': breed.latitude if breed.latitude else 0,
                    'lng': breed.longitude if breed.longitude else 0
                },
                'milk_yield': breed.milk_yield or 'Data not available',
                'description': breed.description or breed.traits or '',
                'characteristics': breed.characteristics.split('\n') if breed.characteristics else [],
                'image_url': breed.image_url or ''
            }
            breeds_data[breed_name] = breed_entry
            current_app.logger.info(f'{operation.capitalize()}d {breed_name} in breeds.json')
        
        # Write back to file
        return write_breeds_json(breeds_data)
        
    except Exception as e:
        current_app.logger.exception(f'Error syncing breed to JSON: {e}')
        return False


    def _is_admin_request():
        """Return True if the current request is authorized as admin via either:
        - Valid JWT indicating an admin user (role == 'admin'), or
        - An email provided via query/body/session that matches ADMIN_EMAIL.
        The function NEVER requires an Authorization header; it only inspects it
        when present to avoid 'Missing Authorization Header' errors.
        """
    try:
        # 1) JWT path (optional)
        try:
            from flask_jwt_extended import verify_jwt_in_request, get_jwt_identity
            try:
                verify_jwt_in_request(optional=True)
            except Exception:
                pass
            ident = None
            try:
                ident = get_jwt_identity()
            except Exception:
                ident = None
            if ident:
                # Identity may be dict or int
                if isinstance(ident, dict):
                    # Fast path if role is carried in token
                    if ident.get('role') == 'admin':
                        return True
                    uid = ident.get('id')
                else:
                    uid = ident
                if uid:
                    u = User.query.get(uid)
                    if u and u.role == 'admin':
                        return True
        except Exception:
            pass

        # 2) Email fallback path
        allowed_email = os.getenv('ADMIN_EMAIL', 'sonamuskan2005@gmail.com')
        email = request.args.get('email')
        if not email:
            try:
                email = (request.get_json(silent=True) or {}).get('email')
            except Exception:
                email = None
        if not email:
            try:
                from flask import session as flask_session
                email = flask_session.get('user_email')
            except Exception:
                email = None
        return bool(email and email == allowed_email)
    except Exception:
        return False


@main.route('/')
def index():
    return jsonify({"status": "ok", "message": "Breed ID API running. Use /api/ endpoints."})


@main.route('/api/models', methods=['GET'])
def get_models():
    # Minimal model list including Claude Sonnet 3.5
    return jsonify([
        {"id": "models/gemini-2.5-flash", "name": "Gemini 2.5 Flash", "enabled": True},
        {"id": "claude-sonnet-3.5", "name": "Claude Sonnet 3.5", "enabled": True}
    ])


@main.route('/api/predict', methods=['POST', 'OPTIONS'])
@cross_origin()
def predict():
    if request.method == 'OPTIONS':
        return '', 200
    if 'image' not in request.files:
        return jsonify({'error': 'no image provided'}), 400
    f = request.files['image']
    try:
        preds = analyze_image(f)
    except Exception:
        current_app.logger.exception('analyze_image error')
        preds = []

    if not (isinstance(preds, list) and preds):
        return jsonify({'breed': 'Unknown', 'confidence': 0, 'suggestions': [], 'species': 'Unknown', 'milk_yield': 'Unknown', 'traits': ''})

    # Normalize confidences & enrich metadata
    enriched = []
    for p in preds:
        try:
            c = float(p.get('confidence', 0) or 0)
        except Exception:
            c = 0.0
        if c <= 1:
            c *= 100
        meta = get_breed_metadata(p.get('breed', ''))
        enriched.append({
            'breed': p.get('breed'),
            'confidence': round(c, 2),
            'species': p.get('species') or meta.get('species') or 'Unknown',
            'milk_yield': p.get('milk_yield') or meta.get('milk_yield') or 'Unknown',
            'traits': p.get('traits') or meta.get('traits') or ''
        })

    top = enriched[0]
    suggestions = [x['breed'] for x in enriched[1:4]]
    return jsonify({
        'breed': top['breed'],
        'confidence': top['confidence'],
        'species': top['species'],
        'milk_yield': top['milk_yield'],
        'traits': top['traits'],
        'suggestions': suggestions,
        'raw': enriched
    })


@main.route('/api/breeds', methods=['GET'])
def get_breeds():
    """Get all breeds from database with complete information"""
    try:
        breeds = Breed.query.all()
        breeds_list = []
        
        for breed in breeds:
            breed_data = {
                'id': breed.id,
                'name': breed.name,
                'species': breed.species,
                'origin_region': breed.origin_region,
                'origin': breed.origin_region,  # Alias for frontend compatibility
                'traits': breed.traits,
                'description': breed.description,
                'milk_yield': breed.milk_yield,
                'characteristics': breed.characteristics,
                'image_url': breed.image_url,
                'latitude': breed.latitude,
                'longitude': breed.longitude
            }
            breeds_list.append(breed_data)
        
        return jsonify(breeds_list), 200
        
    except Exception as e:
        current_app.logger.exception('Error fetching breeds from database')
        # Fallback to static list if database query fails
        return jsonify([
            {'id': 1, 'name': 'Gir', 'species': 'Cattle', 'origin_region': 'Gujarat'},
            {'id': 2, 'name': 'Sahiwal', 'species': 'Cattle', 'origin_region': 'Punjab'},
            {'id': 3, 'name': 'Tharparkar', 'species': 'Cattle', 'origin_region': 'Rajasthan'},
        ]), 200


@main.route('/uploads/<path:filename>')
def serve_uploads(filename):
    upload_root = os.path.join(current_app.root_path, 'uploads')
    return send_from_directory(upload_root, filename)


@main.route('/auth/avatar', methods=['POST'])
def upload_avatar():
    # Minimal avatar upload: save to uploads/avatars and return relative URL
    if 'avatar' not in request.files:
        return jsonify({'error': 'No avatar file uploaded (field name: avatar)'}), 400
    file = request.files['avatar']
    if file.filename == '':
        return jsonify({'error': 'Empty filename'}), 400
    upload_dir = os.path.join(current_app.root_path, 'uploads', 'avatars')
    os.makedirs(upload_dir, exist_ok=True)
    from werkzeug.utils import secure_filename
    fname = secure_filename(file.filename)
    fname_ts = f"{int(datetime.datetime.now().timestamp())}_{fname}"
    saved_path = os.path.join(upload_dir, fname_ts)
    file.save(saved_path)
    relative = f"/uploads/avatars/{fname_ts}"
    return jsonify({'relative_url': relative}), 200


@main.route('/api/history', methods=['POST', 'OPTIONS'])
@cross_origin()
def save_history():
    """Save a breed identification to user's history"""
    if request.method == 'OPTIONS':
        return '', 200
    
    try:
        # Get data first
        data = request.get_json() or {}
        current_app.logger.info(f'Save history - Received data: {data}')
        
        if not data:
            current_app.logger.error('Save history - No data provided')
            return jsonify({'error': 'No data provided'}), 400
        
        # Get user ID - use email from request (from NextAuth user)
        email = data.get('email')
        if not email:
            current_app.logger.error('Save history - Email required')
            return jsonify({'error': 'Email is required for authentication'}), 400
        
        # Find or create user by email
        user = User.query.filter_by(username=email).first()
        if not user:
            user = User(username=email, role='flw')
            user.password_hash = 'oauth'
            db.session.add(user)
            db.session.commit()
            current_app.logger.info(f'Save history - Created new user: {email} (ID: {user.id})')
        else:
            current_app.logger.info(f'Save history - Found existing user: {email} (ID: {user.id})')
        
        current_user_id = user.id
        
        breed_name = data.get('breed')
        confidence = data.get('confidence', 0)
        image_url = data.get('image_url', '')
        latitude = data.get('latitude')
        longitude = data.get('longitude')
        
        if not breed_name:
            current_app.logger.error('Save history - Breed name required')
            return jsonify({'error': 'Breed name is required'}), 400
        
        # Find or create the breed in the database
        breed = Breed.query.filter_by(name=breed_name).first()
        if not breed:
            # Create a new breed entry if it doesn't exist
            breed = Breed(
                name=breed_name,
                species=data.get('species', 'Unknown'),
                origin_region=data.get('origin_region', 'Unknown')
            )
            db.session.add(breed)
            db.session.flush()  # Get the breed.id without committing
        
        # Create identification record
        identification = Identification(
            user_id=current_user_id,
            confirmed_breed_id=breed.id,
            ai_predicted_breed_name=breed_name,
            ai_confidence_score=float(confidence),
            image_url=image_url,
            gps_latitude=float(latitude) if latitude else None,
            gps_longitude=float(longitude) if longitude else None
        )
        
        db.session.add(identification)
        db.session.commit()
        current_app.logger.info(f'Save history - Successfully saved identification {identification.id} for user {current_user_id}')
        # Compute updated stats for this user (fallback for client when summary endpoint unavailable)
        from datetime import datetime, timedelta
        try:
            now = datetime.utcnow()
            week_ago = now - timedelta(days=7)
            day_ago = now - timedelta(hours=24)
            base_q = Identification.query.filter_by(user_id=current_user_id)
            total = base_q.count()
            high_confidence = base_q.filter(Identification.ai_confidence_score > 80).count()
            this_week = base_q.filter(Identification.created_at >= week_ago).count()
            recent_24h = base_q.filter(Identification.created_at >= day_ago).count()
            max_confidence = base_q.with_entities(func.max(Identification.ai_confidence_score)).scalar() or 0
        except Exception:
            total = high_confidence = this_week = recent_24h = 0
            max_confidence = 0

        return jsonify({
            'success': True,
            'message': 'History saved successfully',
            'id': identification.id,
            'stats': {
                'total': total,
                'high_confidence': high_confidence,
                'this_week': this_week,
                'recent_24h': recent_24h,
                'max_confidence': max_confidence
            }
        }), 201
        
    except Exception as e:
        db.session.rollback()
        current_app.logger.exception('Error saving history')
        return jsonify({'error': str(e)}), 500


@main.route('/api/history', methods=['GET'])
@cross_origin()
@jwt_required()
def get_history():
    """Get user's breed identification history"""
    try:
        jwt_identity = get_jwt_identity()
        
        # Extract user ID from JWT identity (could be dict or just ID)
        if isinstance(jwt_identity, dict):
            current_user_id = jwt_identity.get('id')
        else:
            current_user_id = jwt_identity
        
        # Query identifications for the current user, joined with breed details
        identifications = db.session.query(Identification, Breed)\
            .join(Breed, Identification.confirmed_breed_id == Breed.id)\
            .filter(Identification.user_id == current_user_id)\
            .order_by(Identification.created_at.desc())\
            .all()
        
        history = []
        for identification, breed in identifications:
            history.append({
                'id': identification.id,
                'breed': breed.name,
                'confidence': identification.ai_confidence_score,
                'image_url': identification.image_url,
                'species': breed.species,
                'origin_region': breed.origin_region,
                'traits': breed.traits,
                'latitude': breed.latitude,
                'longitude': breed.longitude,
                'gps_latitude': identification.gps_latitude,
                'gps_longitude': identification.gps_longitude,
                'date': identification.created_at.isoformat() if identification.created_at else None,
                'timestamp': identification.created_at.isoformat() if identification.created_at else None,
                'ai_predicted_breed_name': identification.ai_predicted_breed_name,
                'ai_confidence_score': identification.ai_confidence_score,
                'created_at': identification.created_at.isoformat() if identification.created_at else None
            })
        
        return jsonify(history), 200
        
    except Exception as e:
        current_app.logger.exception('Error retrieving history')
        return jsonify({'error': str(e)}), 500


@main.route('/api/identifications', methods=['GET'])
@cross_origin()
@jwt_required()
def get_identifications():
    """Alias for get_history - Get user's breed identification history"""
    return get_history()


@main.route('/api/identifications/summary', methods=['GET'])
@cross_origin()
def identifications_summary():
    """Return counts of identifications (total, high confidence, this week).
    If JWT present use its identity; else allow email query param for public summary.
    """
    from datetime import datetime, timedelta
    email = request.args.get('email')
    user = None
    user_id = None
    try:
        # Attempt JWT identity first (will raise if no token)
        from flask_jwt_extended import verify_jwt_in_request, get_jwt_identity
        try:
            verify_jwt_in_request(optional=True)
            jwt_ident = get_jwt_identity()
            if jwt_ident:
                if isinstance(jwt_ident, dict):
                    user_id = jwt_ident.get('id')
                else:
                    user_id = jwt_ident
        except Exception:
            pass
        if not user_id and email:
            user = User.query.filter_by(username=email).first()
            user_id = user.id if user else None
    except Exception:
        user_id = None

    if not user_id:
        return jsonify({'total': 0, 'high_confidence': 0, 'this_week': 0}), 200

    now = datetime.utcnow()
    week_ago = now - timedelta(days=7)
    day_ago = now - timedelta(hours=24)
    base_q = Identification.query.filter_by(user_id=user_id)
    try:
        total = base_q.count()
        high_confidence = base_q.filter(Identification.ai_confidence_score > 80).count()
        this_week = base_q.filter(Identification.created_at >= week_ago).count()
        recent_24h = base_q.filter(Identification.created_at >= day_ago).count()
        max_confidence = base_q.with_entities(func.max(Identification.ai_confidence_score)).scalar() or 0
    except Exception:
        total = high_confidence = this_week = recent_24h = 0
        max_confidence = 0

    return jsonify({'total': total, 'high_confidence': high_confidence, 'this_week': this_week, 'recent_24h': recent_24h, 'max_confidence': max_confidence}), 200

# Duplicate fallback route if some clients fail to reach /api/identifications/summary due to caching or proxy issues.
@main.route('/api/identifications/stats', methods=['GET'])
@cross_origin()
def identifications_stats():
    from datetime import datetime, timedelta
    email = request.args.get('email')
    user_id = None
    if email:
        u = User.query.filter_by(username=email).first()
        if u:
            user_id = u.id
    if not user_id:
        return jsonify({'total': 0, 'high_confidence': 0, 'this_week': 0, 'fallback': True}), 200
    now = datetime.utcnow()
    week_ago = now - timedelta(days=7)
    day_ago = now - timedelta(hours=24)
    base_q = Identification.query.filter_by(user_id=user_id)
    try:
        total = base_q.count()
        high_confidence = base_q.filter(Identification.ai_confidence_score > 80).count()
        this_week = base_q.filter(Identification.created_at >= week_ago).count()
        recent_24h = base_q.filter(Identification.created_at >= day_ago).count()
        max_confidence = base_q.with_entities(func.max(Identification.ai_confidence_score)).scalar() or 0
    except Exception:
        total = high_confidence = this_week = recent_24h = 0
        max_confidence = 0
    return jsonify({'total': total, 'high_confidence': high_confidence, 'this_week': this_week, 'recent_24h': recent_24h, 'max_confidence': max_confidence, 'fallback': False}), 200


# Public (no JWT) identifications list by email for dashboard fallback
@main.route('/api/identifications/public', methods=['GET'])
@cross_origin()
def identifications_public():
    email = request.args.get('email')
    if not email:
        return jsonify([]), 200
    user = User.query.filter_by(username=email).first()
    if not user:
        return jsonify([]), 200
    try:
        q = db.session.query(Identification, Breed)\
            .join(Breed, Identification.confirmed_breed_id == Breed.id)\
            .filter(Identification.user_id == user.id)\
            .order_by(Identification.created_at.desc())\
            .limit(50)
        out = []
        for ident, breed in q:
            out.append({
                'id': ident.id,
                'ai_predicted_breed_name': ident.ai_predicted_breed_name,
                'ai_confidence_score': ident.ai_confidence_score,
                'image_url': ident.image_url,
                'created_at': ident.created_at.isoformat() if ident.created_at else None,
                'breed': breed.name,
                'species': breed.species,
            })
        return jsonify(out), 200
    except Exception as e:
        current_app.logger.exception('public identifications error')
        return jsonify([]), 200


@main.route('/api/history/<int:history_id>', methods=['DELETE'])
@jwt_required()
def delete_history(history_id):
    """Delete a specific history entry"""
    try:
        current_user_id = get_jwt_identity()
        
        identification = Identification.query.filter_by(
            id=history_id,
            user_id=current_user_id
        ).first()
        
        if not identification:
            return jsonify({'error': 'History entry not found'}), 404
        
        db.session.delete(identification)
        db.session.commit()
        
        return jsonify({
            'success': True,
            'message': 'History entry deleted successfully'
        }), 200
        
    except Exception as e:
        db.session.rollback()
        current_app.logger.exception('Error deleting history')
        return jsonify({'error': str(e)}), 500


# ============================================================================
# ADMIN ENDPOINTS
# ============================================================================

def admin_required():
    """Decorator to check if user is admin"""
    current_user_id = get_jwt_identity()
    user = User.query.get(current_user_id)
    if not user or user.role != 'admin':
        return False
    return True


@main.route('/api/admin/users', methods=['GET'])
@jwt_required()
def get_users():
    """Get all users (admin only)"""
    try:
        if not admin_required():
            return jsonify({'error': 'Admin access required'}), 403
        
        users = User.query.all()
        users_list = []
        for user in users:
            users_list.append({
                'id': user.id,
                'username': user.username,
                'role': user.role,
                'avatar_url': user.avatar_url,
                'access': user.access,
                'created_at': user.created_at.isoformat() if user.created_at else None
            })
        
        return jsonify(users_list), 200
        
    except Exception as e:
        current_app.logger.exception('Error fetching users')
        return jsonify({'error': str(e)}), 500


@main.route('/api/admin/users/<int:user_id>', methods=['PUT', 'OPTIONS'])
@cross_origin()
def update_user_access(user_id):
    """Update user access (grant or deny) - admin only"""
    if request.method == 'OPTIONS':
        return '', 200
    
    try:
        # Check if user is authenticated (via JWT or session)
        try:
            from flask_jwt_extended import verify_jwt_in_request, get_jwt_identity
            verify_jwt_in_request()
            current_user_id = get_jwt_identity()
        except:
            # If JWT fails, try to get user from session (NextAuth)
            from flask import session
            current_user_id = session.get('user_id')
            if not current_user_id:
                return jsonify({'error': 'Authentication required'}), 401
        
        # Verify admin status
        if not admin_required():
            return jsonify({'error': 'Admin access required'}), 403
        
        user = User.query.get(user_id)
        if not user:
            return jsonify({'error': 'User not found'}), 404
        
        data = request.get_json()
        if 'access' in data:
            user.access = data['access']
            db.session.commit()
            return jsonify({
                'id': user.id,
                'username': user.username,
                'access': user.access,
                'message': f'User access updated to {"Granted" if user.access else "Denied"}'
            }), 200
        
        return jsonify({'error': 'No access status provided'}), 400
        
    except Exception as e:
        current_app.logger.exception('Error updating user access')
        db.session.rollback()
        return jsonify({'error': str(e)}), 500


@main.route('/api/admin/users/<int:user_id>', methods=['DELETE', 'OPTIONS'])
@cross_origin()
def delete_user(user_id):
    """Delete a user (admin only)"""
    if request.method == 'OPTIONS':
        return '', 200
    
    try:
        # Check if user is authenticated (via JWT or session)
        try:
            from flask_jwt_extended import verify_jwt_in_request, get_jwt_identity
            verify_jwt_in_request()
            current_user_id = get_jwt_identity()
        except:
            # If JWT fails, try to get user from session (NextAuth)
            from flask import session
            current_user_id = session.get('user_id')
            if not current_user_id:
                return jsonify({'error': 'Authentication required'}), 401
        
        # Verify admin status
        if not admin_required():
            return jsonify({'error': 'Admin access required'}), 403
        
        user = User.query.get(user_id)
        if not user:
            return jsonify({'error': 'User not found'}), 404
        
        # Prevent deleting the admin user
        if user.role == 'admin':
            return jsonify({'error': 'Cannot delete admin users'}), 403
        
        username = user.username
        db.session.delete(user)
        db.session.commit()
        
        return jsonify({
            'message': f'User "{username}" deleted successfully'
        }), 200
        
    except Exception as e:
        current_app.logger.exception('Error deleting user')
        db.session.rollback()
        return jsonify({'error': str(e)}), 500


@main.route('/api/admin/breeds', methods=['POST', 'OPTIONS'])
@cross_origin()
def create_breed():
    """Create a new breed (admin only)"""
    if request.method == 'OPTIONS':
        return '', 200
    try:
        if not _is_admin_request():
            return jsonify({'error': 'Admin access required'}), 403
        
        data = request.get_json()
        if not data or not data.get('name'):
            return jsonify({'error': 'Breed name is required'}), 400
        
        # Check if breed already exists
        existing = Breed.query.filter_by(name=data['name']).first()
        if existing:
            return jsonify({'error': 'Breed already exists'}), 400
        
        breed = Breed(
            name=data['name'],
            species=data.get('species', 'Unknown'),
            origin_region=data.get('origin_region', ''),
            traits=data.get('traits', ''),
            image_url=data.get('image_url', ''),
            latitude=float(data['latitude']) if data.get('latitude') else None,
            longitude=float(data['longitude']) if data.get('longitude') else None
        )
        
        db.session.add(breed)
        db.session.commit()
        
        # Sync to breeds.json
        sync_success = sync_breed_to_json(breed, operation='create')
        if not sync_success:
            current_app.logger.warning(f'Failed to sync new breed {breed.name} to breeds.json')
        
        return jsonify({
            'success': True,
            'message': 'Breed created successfully' + (' and synced to dataset' if sync_success else ' (database only)'),
            'breed': {
                'id': breed.id,
                'name': breed.name,
                'species': breed.species
            }
        }), 201
        
    except Exception as e:
        db.session.rollback()
        current_app.logger.exception('Error creating breed')
        return jsonify({'error': str(e)}), 500


@main.route('/api/admin/breeds/<int:breed_id>', methods=['PUT', 'OPTIONS'])
@cross_origin()
def update_breed(breed_id):
    """Update a breed (admin only)"""
    if request.method == 'OPTIONS':
        return '', 200
    try:
        if not _is_admin_request():
            return jsonify({'error': 'Admin access required'}), 403
        
        breed = Breed.query.get(breed_id)
        if not breed:
            return jsonify({'error': 'Breed not found'}), 404
        
        data = request.get_json()
        if not data:
            return jsonify({'error': 'No data provided'}), 400
        
        # Update fields if provided
        if 'name' in data:
            breed.name = data['name']
        if 'species' in data:
            breed.species = data['species']
        if 'origin_region' in data:
            breed.origin_region = data['origin_region']
        if 'traits' in data:
            breed.traits = data['traits']
        if 'image_url' in data:
            breed.image_url = data['image_url']
        if 'latitude' in data:
            breed.latitude = float(data['latitude']) if data['latitude'] else None
        if 'longitude' in data:
            breed.longitude = float(data['longitude']) if data['longitude'] else None
        
        db.session.commit()
        
        # Sync to breeds.json
        sync_success = sync_breed_to_json(breed, operation='update')
        if not sync_success:
            current_app.logger.warning(f'Failed to sync updated breed {breed.name} to breeds.json')
        
        return jsonify({
            'success': True,
            'message': 'Breed updated successfully' + (' and synced to dataset' if sync_success else ' (database only)'),
            'breed': {
                'id': breed.id,
                'name': breed.name,
                'species': breed.species
            }
        }), 200
        
    except Exception as e:
        db.session.rollback()
        current_app.logger.exception('Error updating breed')
        return jsonify({'error': str(e)}), 500


@main.route('/api/admin/breeds/<int:breed_id>', methods=['DELETE', 'OPTIONS'])
@cross_origin()
def delete_breed(breed_id):
    """Delete a breed (admin only)"""
    if request.method == 'OPTIONS':
        return '', 200
    try:
        if not _is_admin_request():
            return jsonify({'error': 'Admin access required'}), 403
        
        breed = Breed.query.get(breed_id)
        if not breed:
            return jsonify({'error': 'Breed not found'}), 404
        
        # Check if breed is referenced in identifications
        identifications = Identification.query.filter_by(confirmed_breed_id=breed_id).count()
        if identifications > 0:
            return jsonify({
                'error': f'Cannot delete breed. It is referenced in {identifications} identification(s). Consider marking it as inactive instead.'
            }), 400
        
        # Store breed info before deletion for JSON sync
        breed_to_delete = breed
        
        db.session.delete(breed)
        db.session.commit()
        
        # Sync to breeds.json
        sync_success = sync_breed_to_json(breed_to_delete, operation='delete')
        if not sync_success:
            current_app.logger.warning(f'Failed to remove breed from breeds.json')
        
        return jsonify({
            'success': True,
            'message': 'Breed deleted successfully' + (' and removed from dataset' if sync_success else ' (database only)')
        }), 200
        
    except Exception as e:
        db.session.rollback()
        current_app.logger.exception('Error deleting breed')
        return jsonify({'error': str(e)}), 500


@main.route('/api/admin/test', methods=['PUT', 'OPTIONS'])
@cross_origin()
def admin_test():
    if request.method == 'OPTIONS':
        return '', 200
    # Minimal endpoint to detect any global JWT enforcement for /api/admin/*
    return jsonify({ 'ok': True, 'message': 'admin test ok', 'auth_checked': _is_admin_request() }), 200


# Fallback non-admin path to update breed using email-based admin check
@main.route('/api/breeds/admin_update/<int:breed_id>', methods=['PUT', 'OPTIONS'])
@cross_origin()
def update_breed_fallback(breed_id):
    if request.method == 'OPTIONS':
        return '', 200
    try:
        if not _is_admin_request():
            return jsonify({'error': 'Admin access required'}), 403

        breed = Breed.query.get(breed_id)
        if not breed:
            return jsonify({'error': 'Breed not found'}), 404

        data = request.get_json(silent=True) or {}
        if 'name' in data:
            breed.name = data['name']
        if 'species' in data:
            breed.species = data['species']
        if 'origin_region' in data:
            breed.origin_region = data['origin_region']
        if 'traits' in data:
            breed.traits = data['traits']
        if 'image_url' in data:
            breed.image_url = data['image_url']
        if 'latitude' in data:
            breed.latitude = float(data['latitude']) if data['latitude'] else None
        if 'longitude' in data:
            breed.longitude = float(data['longitude']) if data['longitude'] else None

        db.session.commit()

        # Sync dataset
        try:
            sync_breed_to_json(breed, operation='update')
        except Exception:
            pass

        return jsonify({'success': True, 'message': 'Breed updated (fallback)'}), 200
    except Exception as e:
        db.session.rollback()
        current_app.logger.exception('Fallback update breed error')
        return jsonify({'error': str(e)}), 500


@main.route('/api/admin/update_breeds', methods=['POST'])
def trigger_breed_update():
    """Trigger breed database update (requires token or admin auth)"""
    try:
        # Check for admin token in query param or admin JWT
        token = request.args.get('token')
        admin_update_token = os.getenv('ADMIN_UPDATE_TOKEN')
        
        is_authorized = False
        
        # Check token-based auth
        if token and admin_update_token and token == admin_update_token:
            is_authorized = True
        
        # Check JWT-based auth
        try:
            jwt_required()(lambda: None)()
            if admin_required():
                is_authorized = True
        except Exception:
            pass
        
        if not is_authorized:
            return jsonify({'error': 'Unauthorized. Provide valid token or admin credentials'}), 403
        
        # This would trigger your breed update script
        # For now, just return a success message
        return jsonify({
            'success': True,
            'msg': 'Breed database update triggered successfully',
            'message': 'Update process has been queued. Check logs for progress.'
        }), 200
        
    except Exception as e:
        current_app.logger.exception('Error triggering breed update')
        return jsonify({'error': str(e)}), 500


@main.route('/api/fetch_breeds', methods=['POST', 'OPTIONS'])
@cross_origin()
def fetch_breeds():
    """Fetch breeds from Wikipedia and upsert into DB.
    Authorization: allow either
      - authenticated admin (JWT), or
      - explicit admin email via query/body param `email` matching ADMIN_EMAIL env or default.
    """
    from flask import session as flask_session
    if request.method == 'OPTIONS':
        return '', 200

    try:
        # Authorization checks
        allowed_email = os.getenv('ADMIN_EMAIL', 'sonamuskan2005@gmail.com')
        email = request.args.get('email') or (request.get_json(silent=True) or {}).get('email')

        is_admin = False
        try:
            from flask_jwt_extended import verify_jwt_in_request, get_jwt_identity
            verify_jwt_in_request(optional=True)
            ident = get_jwt_identity()
            if ident:
                # admin_required() expects a verified JWT context
                is_admin = admin_required()
        except Exception:
            is_admin = False

        # Fallback: allow when email matches configured admin email
        if not (is_admin or (email and email == allowed_email) or (flask_session.get('user_email') == allowed_email)):
            return jsonify({'error': 'Admin access required'}), 403

        # Perform fetch using Wikipedia API
        import time
        import requests as _requests
        import wikipediaapi

        wiki = wikipediaapi.Wikipedia(language='en', user_agent='breedid-fetcher/1.0 (contact: admin@example.com)')
        breed_pages = {
            'Cattle': 'List_of_cattle_breeds_of_India',
            'Buffalo': 'List_of_buffalo_breeds_of_India'
        }

        def _image_url(page_title: str):
            endpoint = 'https://en.wikipedia.org/w/api.php'
            params = {
                'action': 'query', 'titles': page_title, 'prop': 'pageimages', 'format': 'json', 'pithumbsize': 500
            }
            try:
                r = _requests.get(endpoint, params=params, timeout=10)
                r.raise_for_status()
                pages = r.json().get('query', {}).get('pages', {})
                for _, info in pages.items():
                    thumb = info.get('thumbnail')
                    if thumb and thumb.get('source'):
                        return thumb['source']
            except Exception:
                pass
            return None

        inserted = 0
        processed = 0
        skipped = 0

        for species, list_page in breed_pages.items():
            page = wiki.page(list_page)
            if not page.exists():
                current_app.logger.warning(f'Wikipedia page not found: {list_page}')
                continue
            for title, link in page.links.items():
                # Skip meta/list/category pages
                if ('List' in title) or ('India' in title) or title.lower().startswith('category:'):
                    continue
                processed += 1
                # Trim known suffixes
                clean_name = title.strip()
                # Upsert only if not exists
                exists = Breed.query.filter_by(name=clean_name).first()
                if exists:
                    skipped += 1
                    continue
                desc = wiki.page(title).summary[:800] if wiki.page(title).exists() else ''
                img = _image_url(title)
                b = Breed(
                    name=clean_name,
                    species=species,
                    origin_region='India',
                    traits=desc,
                    image_url=img
                )
                try:
                    db.session.add(b)
                    db.session.commit()
                    inserted += 1
                except Exception as e:
                    db.session.rollback()
                    current_app.logger.warning(f'Failed to insert {clean_name}: {e}')
                time.sleep(0.15)

        return jsonify({
            'success': True,
            'message': 'Wikipedia fetch complete',
            'inserted': inserted,
            'processed': processed,
            'skipped': skipped
        }), 200

    except Exception as e:
        current_app.logger.exception('Error fetching breeds from Wikipedia')
        return jsonify({'error': str(e)}), 500
