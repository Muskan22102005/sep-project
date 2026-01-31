import dynamic from 'next/dynamic'

const MapView = dynamic(() => import('./MapView'), { ssr: false })

export default function DynamicBreedMap({breeds}){
  const markers = (breeds || []).map(b => ({
    name: b.name,
    species: b.species,
    origin_region: b.origin_region,
    latitude: b.latitude || b.lat,
    longitude: b.longitude || b.lng
  })).filter(m => m.latitude && m.longitude)
  return (
    <div>
      <MapView markers={markers} />
      <div style={{fontSize:12,marginTop:8}}>Markers shown: {markers.length}</div>
    </div>
  )
}
