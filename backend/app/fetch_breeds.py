import requests
from bs4 import BeautifulSoup
from app import db
from app.models import Breed

def fetch_and_store_breeds():
    """
    Scrape Indian cattle & buffalo breed names from NBAGR website
    and insert them into the Breed table if not already present.
    """
    url = "https://nbagr.icar.gov.in/en/breeds-of-cattle/"
    response = requests.get(url)
    response.raise_for_status()

    soup = BeautifulSoup(response.text, 'html.parser')
    breed_elements = soup.select("h3, .breed-name, .breed-title")
    breed_names = []

    for el in breed_elements:
        name = el.get_text(strip=True)
        if name and len(name) > 2:
            breed_names.append(name)

    breed_names = sorted(set(breed_names))
    added = 0
    for name in breed_names:
        if not Breed.query.filter_by(name=name).first():
            db.session.add(Breed(name=name))
            added += 1

    db.session.commit()
    print(f"✅ Added {added} new breeds (total {len(breed_names)} found).")
    return {"added": added, "total_found": len(breed_names)}
