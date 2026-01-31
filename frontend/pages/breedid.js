import dynamic from "next/dynamic";
import { useState } from "react";
import Header from "../components/Header";
import { useTranslation } from '../context/TranslationContext';
import UploadCapture from "../components/UploadCapture";
import BreedResults from "../components/BreedResults";
import { API_BASE } from "../utils/api";

const BreedMap = dynamic(() => import("../components/BreedMap"), { ssr: false });

export default function BreedIDPage(){
  const [result, setResult] = useState(null);
  const [breedLocation, setBreedLocation] = useState(null);

  const { t } = useTranslation();

  // Receive prediction response
  function handleResult(data){
    setResult(data || null);
    if (data?.topBreed) {
      fetch(`${API_BASE}/api/breeds/location/${encodeURIComponent(data.topBreed)}`)
        .then(r=>r.ok? r.json() : null)
        .then(loc => setBreedLocation(loc))
        .catch(()=>setBreedLocation(null))
    }
  }

  function showOnMap(breedName){
    fetch(`${API_BASE}/api/breeds/location/${encodeURIComponent(breedName)}`)
      .then(r => r.ok ? r.json() : null)
      .then(loc => setBreedLocation(loc))
      .catch(()=>alert("Failed to fetch breed location"));
  }

  return (
    <div>
      <Header />
      <div className="container" style={{padding: 20}}>
        <h2 style={{marginTop:12}}>{t('actions.identify','Identify Breed')}</h2>

        <div style={{display:"grid", gridTemplateColumns:"1fr 420px", gap: 20, alignItems:"start"}}>
          <div>
            <UploadCapture onResult={handleResult} />
            <BreedResults result={result} onShowOnMap={showOnMap} />
          </div>

          <div>
            <BreedMap breedLocation={breedLocation} />
          </div>
        </div>
      </div>
    </div>
  )
}
