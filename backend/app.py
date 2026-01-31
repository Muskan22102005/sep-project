from dotenv import load_dotenv
load_dotenv()

from app import create_app

app = create_app()

if __name__ == '__main__':
    # Convenience entrypoint. Use this for local runs as described in README.
    app.run(host='127.0.0.1', port=5000, debug=True)
