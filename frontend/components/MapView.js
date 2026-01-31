'use client'

import React, { useEffect, useRef } from 'react'
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet'
import L from 'leaflet'

// fix for default icon path in many setups
delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: typeof window !== 'undefined' ? 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png' : '',
  iconUrl: typeof window !== 'undefined' ? 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png' : '',
  shadowUrl: typeof window !== 'undefined' ? 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png' : '',
})

function MapAutoFit({ markers = [] }){
  const map = useMap()
  useEffect(()=>{
    if(!map || !markers || markers.length===0) return
    const bounds = markers.map(m => [m.latitude || m.lat, m.longitude || m.lng])
    try{ map.fitBounds(bounds, {padding:[40,40]}) }catch(e){}
  },[map,markers])
  return null
}

function MapBridge({setMapInstance}){
  const map = useMap()
  useEffect(()=>{
    if(!map) return
    // expose a helper for global zoom by location name
    window.zoomToLocation = async (locationName) => {
      try{
        const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(locationName)}`)
        const data = await res.json()
        if(data && data.length>0){
          const {lat, lon} = data[0]
          map.setView([lat, lon], 7)
          L.marker([lat, lon]).addTo(map).bindPopup(locationName).openPopup()
        }
      }catch(e){ console.error('Map zoom error', e) }
    }
    setMapInstance && setMapInstance(map)
    return ()=>{ window.zoomToLocation = undefined }
  },[map,setMapInstance])
  return null
}

export default function MapView({ markers = [], center = [22.0,75.0], zoom = 5, onMapReady = null }){
  const mapRef = useRef(null)
  
  useEffect(() => {
    if (mapRef.current && onMapReady) {
      onMapReady(mapRef.current)
    }
  }, [onMapReady])
  
  return (
    <MapContainer center={center} zoom={zoom} scrollWheelZoom={true} style={{height:400,width:'100%'}} ref={mapRef}>
      <TileLayer
        attribution='&copy; <a href="https://osm.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {markers.map((m, i) => (
        (m.latitude && m.longitude) ? (
          <Marker key={i} position={[m.latitude, m.longitude]}>
            <Popup>
              <div style={{minWidth:160}}>
                <strong>{m.name}</strong><br/>
                {m.species || ''}<br/>
                {m.location || m.origin_region || ''}
              </div>
            </Popup>
          </Marker>
        ) : null
      ))}
      <MapAutoFit markers={markers} />
      <MapBridge setMapInstance={(m)=>{mapRef.current = m}} />
    </MapContainer>
  )
}
