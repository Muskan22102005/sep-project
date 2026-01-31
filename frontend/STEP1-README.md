STEP 1: Map Integration (react-leaflet)
-------------------------------------
What changed:
- Added react-leaflet and leaflet to frontend package.json dependencies.
- Added MapView (components/MapView.js) using react-leaflet + OpenStreetMap tiles.
- DynamicBreedMap now renders MapView and shows markers for breeds with lat/lon.
- Added Leaflet CSS import to styles/globals.css.

Local setup steps:
1. cd frontend
2. npm install
   (This will install react, next and the newly added leaflet/react-leaflet packages)
3. npm run dev
4. Open http://localhost:3000

Notes:
- If markers do not appear, ensure the backend /api/breeds returns latitude & longitude fields.
- For production, include Leaflet CSS properly (import in _app or use local file).
