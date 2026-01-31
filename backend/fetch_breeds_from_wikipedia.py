import time
import requests
import wikipediaapi
from app import create_app, db
from app.models import Breed

# Use a polite User-Agent per Wikimedia guidelines
wiki = wikipediaapi.Wikipedia(language='en', user_agent='breedid-fetcher/1.0 (contact: maintainer@example.com)')

# Pages that list breeds
breed_pages = {
    "Cattle": "List_of_cattle_breeds_of_India",
    "Buffalo": "List_of_buffalo_breeds_of_India"
}


def get_image_url(page_title):
    """Fetch image URL for a Wikipedia page using the MediaWiki API."""
    endpoint = "https://en.wikipedia.org/w/api.php"
    params = {
        "action": "query",
        "titles": page_title,
        "prop": "pageimages",
        "format": "json",
        "pithumbsize": 500
    }
    try:
        resp = requests.get(endpoint, params=params, timeout=10)
        resp.raise_for_status()
        data = resp.json()
        pages = data.get("query", {}).get("pages", {})
        for _, info in pages.items():
            if "thumbnail" in info:
                return info["thumbnail"].get("source")
    except Exception as e:
        print(f"⚠️ Image fetch failed for {page_title}: {e}")
    return None


def main():
    app = create_app()
    with app.app_context():
        for species, list_page in breed_pages.items():
            list_page_obj = wiki.page(list_page)
            if not list_page_obj.exists():
                print(f"❌ Page not found: {list_page}")
                continue

            print(f"📄 Extracting from: {list_page}")

            # Iterate through linked pages on the list page
            for title, link in list_page_obj.links.items():
                # Skip meta pages
                if ("List" in title) or ("India" in title) or (title.lower().startswith('category:')):
                    continue

                print(f"🧬 Processing: {title}")
                breed_page = wiki.page(title)
                description = breed_page.summary[:800] if breed_page.exists() else "No details"

                # Fetch image URL via MediaWiki API
                img_url = get_image_url(title)

                # Avoid duplicates by name
                existing = Breed.query.filter_by(name=title).first()
                if existing:
                    print(f"  ↳ Skipping (already exists): {title}")
                    continue

                new_breed = Breed(
                    name=title,
                    species=species,
                    origin_region="India",
                    traits=description,
                    image_url=img_url,
                )
                try:
                    db.session.add(new_breed)
                    db.session.commit()
                    print(f"  ✅ Inserted: {title} (image: {'yes' if img_url else 'no'})")
                except Exception as e:
                    db.session.rollback()
                    print(f"  ❌ Failed to insert {title}: {type(e).__name__}: {e}")

                # Be polite to the API
                time.sleep(0.2)

        print("✅ All breeds processed.")


if __name__ == '__main__':
    main()
