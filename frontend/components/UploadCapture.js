"use client"
import { useRef, useState, useEffect } from "react";
import { useTranslation } from '../context/TranslationContext';
import { API_BASE } from "../utils/api";

export default function UploadCapture({ onResult }) {
  const fileRef = useRef();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [hasPrediction, setHasPrediction] = useState(false);
  const { t } = useTranslation();
  const [suggestionMsg, setSuggestionMsg] = useState(null);

  // Dev-only mount trace to help debug missing UI in the browser
  useEffect(() => {
    try{
      console.log('[DEV] UploadCapture mounted');
    }catch(e){}
  }, []);

  async function sendFile(file) {
    setError(null);
    setLoading(true);
    try {
      const form = new FormData();
      form.append("image", file);
      const targetUrl = `${API_BASE || (typeof window !== 'undefined' && window.__API_BASE__) || window.location.origin}/api/predict`;
      let res;
      try {
        // Explicitly request CORS mode to avoid ambiguous browser defaults and
        // provide clearer failures in the console when requests are blocked.
        res = await fetch(targetUrl, {
          method: "POST",
          body: form,
          mode: 'cors',
          cache: 'no-store'
        });
      } catch (networkErr) {
        // Network-level error (DNS, connection refused, CORS preflight failure, etc.)
        console.error('Network error while uploading to', targetUrl, networkErr);
        // Fallback: provide a local simulated response so the UI still works
        // when the backend is not running. This keeps the UX usable in dev.
        try {
          const simulated = {
            predictions: [{ name: 'Gir', confidence: 0.92, summary: 'Simulated result (backend unreachable)'}],
            topBreed: 'Gir',
            imageUrl: null
          };
          onResult && onResult(simulated);
          setError(`Network error: could not reach ${targetUrl} — working in offline mode (simulated result)`);
        } catch (e) {
          setError(`Network error: could not reach ${targetUrl} — ${networkErr.message || networkErr}`);
          onResult && onResult(null);
        }
        setLoading(false);
        return;
      }

      if (!res.ok) {
        const txt = await res.text().catch(() => null);
        console.error('Upload response not OK:', res.status, res.statusText, txt);
        const msg = txt ? `Upload failed: ${res.status} ${txt}` : `Upload failed: ${res.status}`;
        throw new Error(msg);
      }

      const data = await res.json();

      // Normalize backend response into expected result shape for the app
      const breed = data.breed || data.name || data.topBreed || 'Unknown';
      const image_url = data.image_url || data.imagePath || null;
      const confidence = data.confidence || 0;
      const species = data.species || 'Unknown';
      const origin = data.origin_region || data.origin || data.location || '';
      const traits = data.traits || '';
      
      const normalized = {
        predictions: breed ? [{
          name: breed,
          confidence: confidence,
          summary: traits || `Species: ${species}, Origin: ${origin}`
        }] : [],
        topBreed: breed,
        imageUrl: image_url,
        species: species,
        origin: origin,
        traits: traits,
        latitude: data.latitude,
        longitude: data.longitude
      };

      // Try to enrich normalized result with breed metadata (milk yield, origin_region, etc.)
      try {
        const resp = await fetch(`${API_BASE}/api/breeds`);
        if (resp.ok) {
          const breedsList = await resp.json();
          const found = breedsList.find(b => (b.name || b.id || '').toString().toLowerCase() === (breed || '').toString().toLowerCase());
          if (found) {
            normalized.breed_info = found;
            // if the API provides a structured milk_yield or traits, prefer that
            if (found.milk_yield && !normalized.traits) normalized.traits = found.milk_yield;
            if (found.origin_region && !normalized.origin) normalized.origin = found.origin_region;
            if (found.species && !normalized.species) normalized.species = found.species;
          }
        }
      } catch (e) {
        // don't block prediction on metadata fetch
        console.debug('Could not enrich breed metadata:', e);
      }

      // Save to local history (frontend-only persistence)
      try {
        const prev = JSON.parse(localStorage.getItem('breedHistory') || '[]');
        const entry = {
          breed: breed,
          species: species,
          confidence: confidence,
          origin: origin,
          traits: traits,
          image_url: image_url || null,
          date: new Date().toISOString()
        };
        prev.push(entry);
        localStorage.setItem('breedHistory', JSON.stringify(prev));
      } catch (e) {
        console.warn('Could not save history', e);
      }

      onResult && onResult(normalized);
      setHasPrediction(true); // Show buttons after successful prediction
    } catch (err) {
      // Make error message more explicit for UI and debugging
      console.error("Upload error (caught):", err);
      const friendly = err && (err.message || String(err)) || "Upload error";
      setError(friendly);
      onResult && onResult(null);
    } finally {
      setLoading(false);
    }
  }

  

  function onFileChange(e){
    const f = e.target.files[0];
    if (f) sendFile(f);
  }

  function onCapture() {
    // use file input accept="image/*" capture for mobile
    fileRef.current?.click();
  }

  return (
    <div style={{padding: 12, borderRadius: 8, boxShadow: "0 0 0 1px #eee inset", position: 'relative'}}>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        capture="environment"
        style={{display:"none"}}
        onChange={onFileChange}
      />
      <div style={{display:"flex", gap: 8, alignItems:"center", flexWrap: 'wrap'}}>
        <button onClick={() => fileRef.current?.click()} disabled={loading}>
          {loading ? t('upload.uploading','Uploading...') : t('actions.upload','Upload Photo')}
        </button>
        <button onClick={onCapture} disabled={loading}>{t('actions.capture','Capture (mobile)')}</button>
        
        {hasPrediction && (
          <>
            <button id="browse-button" onClick={() => { window.location.href = '/breeds' }} disabled={loading}
              style={{background:'#fff', color:'#4b0066', fontWeight:700, padding:'8px 12px', borderRadius:6, border:'none'}}
              aria-label="Browse breeds"
            >
              {t('actions.browse','Browse Breeds')}
            </button>
            <button onClick={async () => {
          const s = prompt('Suggest a breed name:');
          if (s && s.trim()){
            try{
              const prev = JSON.parse(localStorage.getItem('breedSuggestions')||'[]');
              prev.push({suggestion: s.trim(), date: new Date().toISOString()});
              localStorage.setItem('breedSuggestions', JSON.stringify(prev));
              setSuggestionMsg('Thanks — suggestion saved');
              setTimeout(()=>setSuggestionMsg(null), 3000);
            }catch(e){
              console.warn('Could not save suggestion', e);
            }
          }
            }} disabled={loading}>{t('actions.suggest','Suggest')}</button>
          </>
        )}
      </div>
      {error && <div style={{color:"crimson", marginTop:8}}>{error}</div>}
      {suggestionMsg && <div style={{color:'green', marginTop:8}}>{suggestionMsg}</div>}
      <div style={{fontSize:12, color:"#666", marginTop:8}}>
        {t('upload.tip','Tip: take clear side/front photos; ensure the animal is fully visible.')}
      </div>
    </div>
  )
}
