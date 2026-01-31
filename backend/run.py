from dotenv import load_dotenv
load_dotenv()

import os
import sys

# Ensure stdout is configured for UTF-8 so printing paths with non-ASCII
# characters (OneDrive paths, etc.) does not raise an encoding error on Windows
try:
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8')
except Exception:
    # best-effort; continue even if reconfigure isn't available
    pass

# Ensure a default DATABASE_URL for local dev if not provided
if not os.environ.get('DATABASE_URL'):
    # compute data path - run.py is in /backend, parent is /root, data should be at /root/data
    base_dir = os.path.abspath(os.path.dirname(__file__))  # /root/backend
    root_dir = os.path.dirname(base_dir)  # /root
    data_dir = os.path.join(root_dir, 'data')
    try:
        os.makedirs(data_dir, exist_ok=True)
    except Exception as e:
        print(f"Warning: Could not create data directory: {e}")
    sqlite_path = os.path.join(data_dir, 'dev.db')
    # set an absolute path so Flask/SQLAlchemy sees the same DB location
    abs_sqlite = os.path.abspath(sqlite_path)
    os.environ['DATABASE_URL'] = f'sqlite:///{abs_sqlite}'
    print(f"DEBUG: Setting DATABASE_URL to {os.environ['DATABASE_URL']}")

# Now import create_app after DATABASE_URL has been set
from app import create_app

# create the Flask app
app = create_app()
with app.app_context():
    print("Application context explicitly pushed.")

# Optionally initialize DB/seed data in a safe way (init_data is defined in app.__init__)
try:
    from app import init_data
    init_data(app)
except Exception:
    # If init_data isn't available or fails, don't block the server from starting
    pass

if __name__ == '__main__':
    # Run without the Flask reloader to avoid the double-process behavior which
    # can make the server appear to start and then immediately exit in some
    # Windows/PowerShell setups used by the dev environment. Bind explicitly
    # to 127.0.0.1:5000 so curl and the frontend can reach it.
    print(f"Backend server starting. Current working directory: {os.getcwd()}")
    app.run(host='127.0.0.1', port=5000, debug=False)
