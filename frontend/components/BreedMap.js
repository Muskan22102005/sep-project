"use client"
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import L from "leaflet";

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "/leaflet/marker-icon-2x.png",
  iconUrl: "/leaflet/marker-icon.png",
  shadowUrl: "/leaflet/marker-shadow.png",
});

export default function BreedMap({ breedLocation }) {
  // breedLocation: { latitude, longitude, name, origin }
  const center = breedLocation?.latitude ? [breedLocation.latitude, breedLocation.longitude] : [21.0, 78.0]; // default India center
  const zoom = breedLocation?.latitude ? 6 : 3;

  return (
    <div className="map-container" style={{height: 320, borderRadius: 8, overflow:"hidden"}}>
      <MapContainer center={center} zoom={zoom} style={{height: "100%", width: "100%"}}>
        <TileLayer
          attribution="© OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {breedLocation?.latitude && (
          <Marker position={[breedLocation.latitude, breedLocation.longitude]}>
            <Popup>
              <b>{breedLocation.name}</b><br />
              {breedLocation.origin}
            </Popup>
          </Marker>
        )}
      </MapContainer>
    </div>
  )
}
