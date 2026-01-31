import google.generativeai as genai
import os

# Load API key from environment (use GOOGLE_API_KEY per instructions)
genai.configure(api_key=os.getenv("GOOGLE_API_KEY"))

print("API Key loaded:", os.getenv("GOOGLE_API_KEY") is not None)

print("\nAvailable Gemini Models:")
models = genai.list_models()

for m in models:
    # modern SDK returns objects with .name
    try:
        print("-", m.name)
    except Exception:
        print("-", m)
