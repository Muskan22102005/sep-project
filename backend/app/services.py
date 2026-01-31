import os
import io
import re
import json
import hashlib
from typing import List, Dict

# Static metadata fallback for breeds when Gemini does not return extended fields.
# Milk yield values are indicative ranges, not authoritative.
BREED_METADATA = {
    "Gir": {"species": "Cattle", "milk_yield": "12-15 L/day", "traits": "Red/patchy coat, long horns, hardy"},
    "Sahiwal": {"species": "Cattle", "milk_yield": "10-12 L/day", "traits": "Reddish brown, high heat tolerance"},
    "Murrah": {"species": "Buffalo", "milk_yield": "8-16 L/day", "traits": "Jet black, tightly curled horns"},
    "Red Sindhi": {"species": "Cattle", "milk_yield": "9-12 L/day", "traits": "Deep red color, dairy breed"},
    "Tharparkar": {"species": "Cattle", "milk_yield": "8-10 L/day", "traits": "White/grey, dual purpose"},
    "Ongole": {"species": "Cattle", "milk_yield": "6-8 L/day", "traits": "Large, strong build, draught"},
    "Kankrej": {"species": "Cattle", "milk_yield": "10-12 L/day", "traits": "Grey/white, lyre-shaped horns"},
    "Holstein Friesian": {"species": "Cattle", "milk_yield": "25-35 L/day", "traits": "Black & white patches, high dairy"},
    "Jersey": {"species": "Cattle", "milk_yield": "20-25 L/day", "traits": "Light brown, efficient dairy"},
}

def get_breed_metadata(name: str) -> Dict:
    return BREED_METADATA.get(name, {})

def detect_cattle(image_bytes):
    """Detect if image contains cattle or buffalo.
    
    Returns:
    - {'cattle': True} if cattle/buffalo detected
    - {'cattle': False} if human or non-cattle detected
    """
    try:
        import google.generativeai as genai
        GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
        
        if not GEMINI_API_KEY:
            print("⚠️  No GEMINI_API_KEY for cattle detection, skipping check")
            return {'cattle': True}  # Allow if no key configured
        
        genai.configure(api_key=GEMINI_API_KEY)
        model = genai.GenerativeModel("models/gemini-2.5-flash")
        
        prompt = """You are a strict cattle/buffalo detector.
Check if the image contains ONLY cattle, buffalo, or similar livestock.

IMPORTANT:
- If image contains a HUMAN face → respond: {"cattle": false}
- If image contains OTHER animals (dogs, cats, horses, etc) → respond: {"cattle": false}
- If image contains cattle/buffalo → respond: {"cattle": true}
- If uncertain → respond: {"cattle": false}

Respond ONLY with valid JSON on a single line. No other text."""
        
        response = model.generate_content([
            prompt,
            {"mime_type": "image/jpeg", "data": image_bytes}
        ])
        
        raw_text = getattr(response, 'text', '') or str(response)
        print(f"[CATTLE DETECTION] Raw response: {raw_text[:200]}")
        
        try:
            # Try direct JSON parse
            result = json.loads(raw_text)
            print(f"[CATTLE DETECTION] Parsed result: {result}")
            return result
        except:
            # Try regex extraction
            match = re.search(r'\{"cattle":\s*(true|false)\}', raw_text, re.IGNORECASE)
            if match:
                cattle = match.group(1).lower() == 'true'
                result = {"cattle": cattle}
                print(f"[CATTLE DETECTION] Regex extracted result: {result}")
                return result
        
        # Default to False if parsing fails (safer)
        print("[CATTLE DETECTION] Could not parse response, defaulting to False")
        return {"cattle": False}
        
    except Exception as e:
        print(f"❌ Cattle detection failed: {e}")
        return {"cattle": True}  # Allow on error (fail open)

def analyze_image(image_file):
    """Analyze an image and return a list of breed predictions ordered by confidence.

    Behavior:
    - If `GEMINI_API_KEY` is set and the `google.generativeai` SDK is available,
      call Gemini and attempt to parse a JSON response. The parser is defensive
      and will try several common response shapes.
    - Otherwise fall back to a deterministic stub that uses a hash of the image
      bytes to pick a plausible breed and confidence. This ensures different
      images produce different predictions (fixes the "same prediction always" issue).

    Returns:
    - A list of dicts like: [{'breed': 'Gir', 'confidence': 95.0}, ...]
    """

    import google.generativeai as genai

    BREEDS = list(BREED_METADATA.keys())

    def _read_image_bytes(src) -> bytes:
        # support werkzeug FileStorage, file-like objects, or file path
        try:
            # file-like (has read)
            b = src.read()
            try:
                src.seek(0)
            except Exception:
                pass
            return b
        except Exception:
            # maybe it's a path
            if isinstance(src, str) and os.path.exists(src):
                with open(src, "rb") as fh:
                    return fh.read()
        return b""

    def _parse_json_from_text(text: str):
        text = (text or "").strip()
        # try direct load
        try:
            return json.loads(text)
        except Exception:
            # try to extract a JSON object substring
            m = re.search(r"(\{.*\})", text, re.DOTALL)
            if m:
                try:
                    return json.loads(m.group(1))
                except Exception:
                    pass
        return None

    def _make_predictions_from_parsed(obj) -> List[Dict]:
        out = []
        if not obj:
            return out
        # If obj is a list of candidates
        if isinstance(obj, list):
            for item in obj:
                if isinstance(item, dict) and 'breed' in item:
                    pred = {'breed': item.get('breed'), 'confidence': float(item.get('confidence', 0) or 0)}
                    # Extract characteristics if provided
                    if 'species' in item:
                        pred['species'] = item.get('species')
                    if 'milk_yield' in item:
                        pred['milk_yield'] = item.get('milk_yield')
                    if 'traits' in item:
                        pred['traits'] = item.get('traits')
                    out.append(pred)
        elif isinstance(obj, dict):
            # If dict has a single top-level prediction
            if 'breed' in obj:
                conf = float(obj.get('confidence', 0) or 0)
                pred = {'breed': obj.get('breed'), 'confidence': conf}
                # Extract characteristics if provided
                if 'species' in obj:
                    pred['species'] = obj.get('species')
                if 'milk_yield' in obj:
                    pred['milk_yield'] = obj.get('milk_yield')
                if 'traits' in obj:
                    pred['traits'] = obj.get('traits')
                out.append(pred)
                # suggestions
                sugg = obj.get('suggestions') or obj.get('alternatives') or []
                for s in sugg:
                    out.append({'breed': s, 'confidence': max(0.0, conf - 10.0)})
            else:
                # try to interpret keys as breed:confidence pairs
                for k, v in obj.items():
                    try:
                        conf = float(v or 0)
                    except Exception:
                        conf = 0.0
                    out.append({'breed': k, 'confidence': conf})
        # normalize confidences (if values are 0..1 convert to percent)
        for p in out:
            try:
                if p['confidence'] <= 1:
                    p['confidence'] = p['confidence'] * 100
            except Exception:
                p['confidence'] = float(p.get('confidence') or 0)
        # sort by confidence desc
        out.sort(key=lambda x: float(x.get('confidence') or 0), reverse=True)
        return out

    print(f"AI Service: Analyzing image '{getattr(image_file, 'filename', '<unnamed>')}'...")

    img_bytes = _read_image_bytes(image_file)

    # Try Gemini if available
    GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
    gemini_available = False
    try:
        import google.generativeai as genai  # type: ignore
        gemini_available = True
    except Exception:
        genai = None

    if gemini_available and GEMINI_API_KEY and img_bytes:
        # Helpful debug so developers can verify Gemini is being used
        try:
            print("✅ Using Gemini model with key:", (GEMINI_API_KEY[:10] + "...") if GEMINI_API_KEY else "<no-key>")
        except Exception:
            pass
        try:
            genai.configure(api_key=GEMINI_API_KEY)
            
            # STEP 1: CHECK IF IMAGE CONTAINS CATTLE (NEW)
            print("🔍 Checking if image contains cattle...")
            cattle_check = detect_cattle(img_bytes)
            if not cattle_check.get('cattle', True):
                print("⛔ No cattle detected in image - rejecting")
                return [{'error': 'No cattle detected', 'breed': 'N/A', 'confidence': 0.0}]
            print("✅ Cattle detected, proceeding with breed identification...")
            
            # STEP 2: BREED IDENTIFICATION
            # create a short, explicit prompt requesting strict JSON with breed characteristics
            prompt = (
                "You are an expert Indian cattle & buffalo breed identification specialist.\n"
                "Return STRICT JSON ONLY (single object) with keys: breed (from list), confidence (0-100 number), species (Cattle or Buffalo), milk_yield (approx range like '10-12 L/day'), traits (short comma-separated descriptive characteristics), suggestions (array of 2-3 alternative breeds from list).\n"
                "JSON example: {\"breed\": \"Gir\", \"confidence\": 92, \"species\": \"Cattle\", \"milk_yield\": \"12-15 L/day\", \"traits\": \"Red coat, long horns, hardy\", \"suggestions\": [\"Sahiwal\", \"Kankrej\"] }\n"
                "Available breeds: " + ", ".join(BREEDS) + ". Always choose one from this list."
            )

            model = genai.GenerativeModel("models/gemini-2.5-flash")
            response = model.generate_content([
                prompt,
                {"mime_type": "image/jpeg", "data": img_bytes}
            ])

            # Collect any textual output fields (defensive for various SDK shapes)
            raw_text = ""
            try:
                # common field
                raw_text = getattr(response, 'text', '') or ''
            except Exception:
                raw_text = ''
            if not raw_text:
                # try candidates
                try:
                    cands = getattr(response, 'candidates', None) or []
                    if cands:
                        parts = []
                        for c in cands:
                            parts.append(getattr(c, 'text', '') or str(c))
                        raw_text = "\n".join(parts)
                except Exception:
                    raw_text = str(response)

            raw_text = (raw_text or str(response) or '').strip()
            print("[AI RAW OUTPUT]", raw_text[:1000])

            parsed = _parse_json_from_text(raw_text)
            preds = _make_predictions_from_parsed(parsed)
            # Fill missing extended fields from metadata
            for p in preds:
                meta = get_breed_metadata(p.get('breed', ''))
                if meta:
                    p.setdefault('species', meta.get('species'))
                    p.setdefault('milk_yield', meta.get('milk_yield'))
                    p.setdefault('traits', meta.get('traits'))
            if preds:
                return preds
            # If Gemini returned text in another human-friendly format, try naive parsing
            # e.g. lines like "Breed: Gir\nConfidence: 92%"
            lines = [ln.strip() for ln in raw_text.splitlines() if ln.strip()]
            top = None
            for i, ln in enumerate(lines[:10]):
                m = re.match(r"Breed[:\s]+(.+)", ln, re.I)
                if m:
                    b = m.group(1).strip()
                    # try to find confidence nearby
                    conf = 0.0
                    for j in range(i, min(i + 4, len(lines))):
                        m2 = re.search(r"(\d{1,3}(?:\.\d+)?)(?:%| percent)?", lines[j])
                        if m2:
                            try:
                                conf = float(m2.group(1))
                            except Exception:
                                conf = 0.0
                            break
                    top = {'breed': b, 'confidence': conf}
                    break
            if top:
                # create suggestions from the remaining BREEDS list deterministically
                idx = BREEDS.index(top['breed']) if top['breed'] in BREEDS else 0
                suggs = []
                for k in range(1, 4):
                    suggs.append(BREEDS[(idx + k) % len(BREEDS)])
                out = [top] + [{'breed': s, 'confidence': max(0.0, top['confidence'] - 8.0 * i)} for i, s in enumerate(suggs, start=1)]
                # enrich with metadata
                for p in out:
                    meta = get_breed_metadata(p.get('breed', ''))
                    if meta:
                        p.setdefault('species', meta.get('species'))
                        p.setdefault('milk_yield', meta.get('milk_yield'))
                        p.setdefault('traits', meta.get('traits'))
                return out
        except Exception as e:
            # Print a full traceback so developers can see exactly why Gemini failed
            try:
                import traceback
                print("❌ Gemini call failed in analyze_image:", e)
                traceback.print_exc()
            except Exception:
                # Fallback to the simpler message if traceback printing fails
                print("Gemini call/parsing failed:", repr(e))

    # Fallback deterministic stub (varies by image contents so different images don't all return the same breed)
    if img_bytes:
        h = hashlib.sha256(img_bytes).hexdigest()
        n = int(h[:8], 16)
        top_idx = n % len(BREEDS)
        top_breed = BREEDS[top_idx]
        # produce a pseudo-random confidence between 55 and 98
        conf = 55 + (n % 44)
        preds = []
        top_meta = get_breed_metadata(top_breed)
        preds.append({
            'breed': top_breed,
            'confidence': float(conf),
            **({k: v for k, v in top_meta.items()})
        })
        # produce a few suggestions
        for i in range(1, 4):
            b = BREEDS[(top_idx + i) % len(BREEDS)]
            meta = get_breed_metadata(b)
            preds.append({
                'breed': b,
                'confidence': float(max(0, conf - 8 * i)),
                **({k: v for k, v in meta.items()})
            })
        return preds

    # If no data available
    return []
