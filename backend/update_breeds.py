import requests
from bs4 import BeautifulSoup
import json
import time
import os

# ----------------------------
# Configuration
# ----------------------------
OUTPUT_FILE = "breeds.json"
BREEDS = [
    # Cattle breeds (India)
    "Gir cattle",
    "Sahiwal cattle",
    "Tharparkar cattle",
    "Red Sindhi",
    "Kankrej cattle",
    "Ongole cattle",
    "Rathi cattle",
    "Deoni cattle",
    "Hallikar cattle",
    "Amrit Mahal cattle",
    "Krishna Valley cattle",
    "Malnad Gidda",
    "Dangi cattle",
    "Kherigarh cattle",
    "Hariana cattle",
    "Kangayam cattle",
    "Vechur cattle",
    "Mewati cattle",

    # Buffalo breeds (India)
    "Murrah buffalo",
    "Surti buffalo",
    "Jaffarabadi buffalo",
    "Nagpuri buffalo",
    "Mehsana buffalo",
    "Banni buffalo",
    "Pandharpuri buffalo",
    "Nili-Ravi buffalo",
]


# ----------------------------
# Helper Functions
# ----------------------------

def get_wikipedia_data(breed_name):
    """Fetches description and image for a given breed from Wikipedia"""
    search_url = f"https://en.wikipedia.org/wiki/{breed_name.replace(' ', '_')}"
    response = requests.get(search_url)
    if response.status_code != 200:
        print(f"❌ Failed to fetch: {breed_name}")
        return None

    soup = BeautifulSoup(response.text, "html.parser")

    # Extract description
    paragraph = soup.find("p")
    description = paragraph.text.strip() if paragraph else "No description available."

    # Extract infobox image (if present)
    image_tag = soup.select_one(".infobox img")
    image_url = "https:" + image_tag["src"] if image_tag else None

    # Extract origin info if available
    origin = "Unknown"
    for row in soup.select(".infobox tr"):
        header = row.find("th")
        if header and "Origin" in header.text:
            data = row.find("td")
            if data:
                origin = data.text.strip()
                break

    # Determine species
    species = "Buffalo" if "buffalo" in breed_name.lower() else "Cattle"

    return {
        "name": breed_name.replace(" cattle", "").replace(" buffalo", ""),
        "origin": origin,
        "species": species,
        "traits_milk": description,
        "image_url": image_url,
    }

# ----------------------------
# Main Script
# ----------------------------
def update_breeds():
    all_breeds = []
    for breed in BREEDS:
        print(f"🔎 Fetching data for: {breed}")
        data = get_wikipedia_data(breed)
        if data:
            all_breeds.append(data)
        time.sleep(1.5)  # polite delay to avoid blocking

    # Save to JSON file
    with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
        json.dump(all_breeds, f, ensure_ascii=False, indent=4)

    print(f"\n✅ Updated {len(all_breeds)} breeds in {OUTPUT_FILE}")


if __name__ == "__main__":
    update_breeds()


if __name__ == '__main__':
    update_database()
