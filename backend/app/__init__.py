import os
from flask import Flask
from flask_sqlalchemy import SQLAlchemy
from flask_migrate import Migrate
from flask_bcrypt import Bcrypt
from flask_jwt_extended import JWTManager
from flask_cors import CORS
from dotenv import load_dotenv
import sqlite3

load_dotenv()
# Optional Cloudinary configuration: import and configure only if the
# package is available. This avoids import-time hard failures when
# running simple scripts (like the seeder) in environments without
# cloudinary installed.
try:
    import cloudinary
    import os as _os
    cloudinary.config(
        cloud_name=_os.getenv('CLOUDINARY_CLOUD_NAME'),
        api_key=_os.getenv('CLOUDINARY_API_KEY'),
        api_secret=_os.getenv('CLOUDINARY_API_SECRET')
    )
except Exception:
    cloudinary = None

db = SQLAlchemy()
migrate = Migrate()
bcrypt = Bcrypt()
jwt = JWTManager()

def create_app():
    # Do not serve frontend static files from Flask (Next.js handles frontend)
    app = Flask(__name__, static_folder=None)
    app.config['SECRET_KEY'] = os.environ.get('SECRET_KEY', 'dev-secret-key')
    app.config['JWT_SECRET_KEY'] = os.environ.get('JWT_SECRET_KEY', 'dev-jwt-secret')

    # DATABASE_URL should already be set by run.py, but fallback if needed
    db_url = os.environ.get('DATABASE_URL')
    if not db_url:
        base_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
        data_dir = os.path.join(base_dir, 'data')
        try:
            os.makedirs(data_dir, exist_ok=True)
        except Exception:
            pass
        sqlite_path = os.path.join(data_dir, 'dev.db')
        db_url = f'sqlite:///{os.path.abspath(sqlite_path)}'
        os.environ['DATABASE_URL'] = db_url

    app.config['SQLALCHEMY_DATABASE_URI'] = db_url
    app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

    # Allow cross-origin requests in development; restrict origins in production
    # Use explicit resources mapping to ensure all routes allow CORS during dev
    CORS(app, resources={r"/*": {"origins": "*"}})

    db.init_app(app)
    migrate.init_app(app, db)
    bcrypt.init_app(app)
    jwt.init_app(app)

    # Ensure database tables exist when the app is created. This is a
    # safe no-op when tables already exist and helps avoid cases where
    # routes try to persist/read models before migrations or init scripts
    # have been run (convenient for local development).
    try:
        with app.app_context():
            db.create_all()
    except Exception:
        # Don't fail app creation if DB can't be created here; init_data
        # will attempt table creation as well when run.py calls it.
        pass

    from app.routes import main
    app.register_blueprint(main)
    # Register auth blueprint (optional separate routes)
    try:
        # auth routes live under app.auth_routes
        from app.auth_routes import auth_bp
        app.register_blueprint(auth_bp, url_prefix='/auth')
    except Exception:
        # ignore if blueprint not present or import fails
        pass
    
    # Register contact routes blueprint
    try:
        from app.contact_routes import contact_bp
        app.register_blueprint(contact_bp)
    except Exception:
        pass

    return app

def init_data(app):
    """
    Initialize DB seed data if needed. Call this from run script after creating the app
    to avoid import-time DB access which can cause circular import problems.
    """
    try:
        with app.app_context():
            # Get the database path from config
            db_uri = app.config.get('SQLALCHEMY_DATABASE_URI', '')
            print(f"Database URI: {db_uri}")
            
            # Create all tables
            db.create_all()
            print("Database tables created successfully")
            
            # Optional: Show existing tables for debugging
            from app.models import Breed, User
            breed_count = Breed.query.count()
            user_count = User.query.count()
            print(f"Database initialized - Breeds: {breed_count}, Users: {user_count}")
            # Dev-only: seed a few identifications for UI/demo when DB is empty.
            try:
                dev_seed = os.environ.get('DEV_SEED_IDENTIFICATIONS', '1')
                db_uri = app.config.get('SQLALCHEMY_DATABASE_URI', '')
                # Only auto-seed in development-like sqlite databases by default
                should_seed = dev_seed == '1' and (db_uri.startswith('sqlite:///') or 'dev' in db_uri or 'test' in db_uri)
                if should_seed:
                    from app.models import Identification
                    id_count = Identification.query.count()
                    if id_count == 0:
                        print('Seeding demo user, breeds and identifications (DEV only)')
                        # Ensure a demo user exists
                        demo_user = User.query.filter_by(username='demo').first()
                        if not demo_user:
                            demo_user = User(username='demo')
                            demo_user.set_password('demo')
                            db.session.add(demo_user)
                            db.session.flush()

                        # Ensure some breeds exist
                        def get_or_create_breed(name, species='Cattle', origin='Unknown'):
                            b = Breed.query.filter_by(name=name).first()
                            if not b:
                                b = Breed(name=name, species=species, origin_region=origin)
                                db.session.add(b)
                                db.session.flush()
                            return b

                        g = get_or_create_breed('Gir', 'Cattle', 'Gujarat')
                        s = get_or_create_breed('Sahiwal', 'Cattle', 'Punjab')
                        m = get_or_create_breed('Murrah', 'Buffalo', 'Haryana')

                        import datetime as _dt
                        now = _dt.datetime.utcnow()

                        demo_identifications = [
                            Identification(
                                user_id=demo_user.id,
                                confirmed_breed_id=g.id,
                                ai_predicted_breed_name='Gir',
                                ai_confidence_score=92.0,
                                image_url='',
                                gps_latitude=None,
                                gps_longitude=None,
                                created_at=now
                            ),
                            Identification(
                                user_id=demo_user.id,
                                confirmed_breed_id=s.id,
                                ai_predicted_breed_name='Sahiwal',
                                ai_confidence_score=86.0,
                                image_url='',
                                gps_latitude=None,
                                gps_longitude=None,
                                created_at=now - _dt.timedelta(days=2)
                            ),
                            Identification(
                                user_id=demo_user.id,
                                confirmed_breed_id=m.id,
                                ai_predicted_breed_name='Murrah',
                                ai_confidence_score=74.0,
                                image_url='',
                                gps_latitude=None,
                                gps_longitude=None,
                                created_at=now - _dt.timedelta(days=10)
                            )
                        ]

                        for di in demo_identifications:
                            db.session.add(di)
                        db.session.commit()
                        print('Dev seed complete: inserted demo identifications')
            except Exception as _e:
                print('Dev seeding skipped/error:', _e)
            
    except Exception as e:
        # Avoid failing app import if DB/config is not ready during import time
        print(f'init_data warning: {e}')
