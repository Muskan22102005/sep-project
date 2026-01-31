import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { isLoggedIn, getToken } from '../utils/auth';
import { useSession } from 'next-auth/react';
import Header from '../components/Header';
import { API_BASE } from '../utils/api';
import FallbackImage from '../components/FallbackImage';
import { useTranslation } from '../context/TranslationContext';
import dynamic from 'next/dynamic';

const DynamicBreedMap = dynamic(() => import('../components/DynamicBreedMap'), { ssr: false });

export default function Identify() {
  const router = useRouter();
  const { data: session } = useSession();
  const { t } = useTranslation();
  
  const [selectedFile, setSelectedFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [useCamera, setUseCamera] = useState(false);
  const [stream, setStream] = useState(null);
  const [selectedModel, setSelectedModel] = useState('best.pth');
  const [dragActive, setDragActive] = useState(false);
  const [mapMarkers, setMapMarkers] = useState([]);
  const [faceDetected, setFaceDetected] = useState(false);
  const [faceDetectionModel, setFaceDetectionModel] = useState(null);
  const [humanDetectedLive, setHumanDetectedLive] = useState(false);
  const [cocoModel, setCocoModel] = useState(null);
  const [autoSaved, setAutoSaved] = useState(false);
  const detectionRafRef = useRef(null);
  const detectingRef = useRef(false);
  const identChannelRef = useRef(null);

  useEffect(() => {
    // Auth check disabled - page is public
  }, []);

  // Setup BroadcastChannel for cross-tab/page identification updates
  useEffect(() => {
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      identChannelRef.current = new BroadcastChannel('identifications');
    }
    return () => {
      try { identChannelRef.current && identChannelRef.current.close(); } catch(e) {}
    };
  }, []);

  // Dynamically load TensorFlow.js COCO-SSD model (browser only)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (typeof window === 'undefined') return;
        const tf = await import('@tensorflow/tfjs');
        await tf.ready();
        const coco = await import('@tensorflow-models/coco-ssd');
        if (!cancelled) {
          const model = await coco.load({ base: 'lite_mobilenet_v2' });
          if (!cancelled) setCocoModel(model);
        }
      } catch (e) {
        console.warn('COCO-SSD failed to load:', e);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  function stopLiveDetection() {
    detectingRef.current = false;
    if (detectionRafRef.current) {
      cancelAnimationFrame(detectionRafRef.current);
      detectionRafRef.current = null;
    }
  }

  async function detectLoop(videoEl) {
    if (!videoEl || !cocoModel || !detectingRef.current) return;
    try {
      const preds = await cocoModel.detect(videoEl);
      const found = Array.isArray(preds) && preds.some(p => p.class === 'person' && (p.score || 0) >= 0.5);
      setHumanDetectedLive(found);
    } catch (e) {
      // ignore transient errors
    }
    if (detectingRef.current) {
      detectionRafRef.current = requestAnimationFrame(() => detectLoop(videoEl));
    }
  }

  useEffect(() => {
    // Exchange Google OAuth token for backend JWT token
    if (session?.accessToken && session?.user?.email) {
      const exchangeToken = async () => {
        try {
          console.log('Exchange: Starting token exchange for', session.user.email);
          const res = await fetch(`${API_BASE}/auth/oauth-callback`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              googleToken: session.accessToken,
              email: session.user.email,
              name: session.user.name
            })
          });
          
          console.log('Exchange: Response status:', res.status);
          const data = await res.json();
          console.log('Exchange: Response:', data);
          
          if (res.ok) {
            console.log('Exchange: OAuth token exchanged for JWT:', data.token?.substring(0, 20) + '...');
            // Store JWT token for use in API calls
            if (data.token) {
              localStorage.setItem('jwtToken', data.token);
              console.log('Exchange: JWT token cached in localStorage');
            }
          } else {
            console.warn('Exchange: Failed to exchange OAuth token:', data);
          }
        } catch (err) {
          console.warn('Exchange: Error exchanging OAuth token:', err);
        }
      };
      exchangeToken();
    }
  }, [session]);

  useEffect(() => {
    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
      // stop detection loop if active when unmounting or stream changes
      if (typeof stopLiveDetection === 'function') {
        try { stopLiveDetection(); } catch (_) {}
      }
    };
  }, [stream]);

  // Load face detection model on component mount
  useEffect(() => {
    const loadFaceModel = async () => {
      try {
        if (typeof window !== 'undefined' && !window.ml5Loaded) {
          const script = document.createElement('script');
          script.src = 'https://unpkg.com/ml5@0.12.0/dist/ml5.min.js';
          script.async = true;
          script.onload = () => {
            console.log('ml5.js loaded');
            window.ml5Loaded = true;
          };
          document.body.appendChild(script);
        }
      } catch (err) {
        console.warn('Could not load face detection:', err);
      }
    };
    loadFaceModel();
  }, []);

  // Function to detect faces in an image
  async function detectFaceInImage(imageElement) {
    return new Promise((resolve) => {
      try {
        if (typeof window !== 'undefined' && window.ml5 && window.ml5.faceApi) {
          window.ml5.faceApi.detect(imageElement, (err, result) => {
            if (err) {
              console.warn('Face detection error:', err);
              resolve(false);
              return;
            }
            const hasFace = result && result.length > 0;
            console.log('Face detection result:', { detected: hasFace, count: result?.length });
            resolve(hasFace);
          });
        } else {
          console.log('ml5.js faceApi not available, skipping face detection');
          resolve(false);
        }
      } catch (err) {
        console.warn('Face detection exception:', err);
        resolve(false);
      }
    });
  }

  function handleFileSelect(e) {
    const file = e.target.files[0];
    if (file && file.type.startsWith('image/')) {
      setSelectedFile(file);
      setPreview(URL.createObjectURL(file));
      setResult(null);
      setError(null);
      setUseCamera(false);
    }
  }

  function handleDragOver(e) {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(true);
  }

  function handleDragLeave(e) {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
  }

  function handleDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) {
      setSelectedFile(file);
      setPreview(URL.createObjectURL(file));
      setResult(null);
      setError(null);
      setUseCamera(false);
    }
  }

  async function handleIdentify() {
    if (!selectedFile) {
      setError(t('identify.errors.select_image_first') || 'Please select or capture an image first');
      return;
    }

    setLoading(true);
    setError(null);
    setFaceDetected(false);
    
    // Check for human face in image
    try {
      const img = new Image();
      img.onload = async () => {
        const hasFace = await detectFaceInImage(img);
        if (hasFace) {
          setFaceDetected(true);
          setLoading(false);
          setError(t('identify.errors.face_detected') || 'Human face detected! Please upload an image of a cattle or buffalo animal only.');
          return;
        }
        
        // No face detected, proceed with breed identification
        await performBreedIdentification();
      };
      img.src = preview;
    } catch (err) {
      console.warn('Face detection failed, proceeding with identification:', err);
      await performBreedIdentification();
    }
  }

  async function performBreedIdentification() {
    const formData = new FormData();
    formData.append('image', selectedFile);

    try {
      const response = await fetch(`${API_BASE}/api/predict`, {
        method: 'POST',
        body: formData
      });

      if (!response.ok) {
        throw new Error(t('identify.errors.identification_failed') || 'Identification failed');
      }

      const data = await response.json();

      // Check if backend returned an error (like "No cattle detected")
      if (data.error) {
        setError(`⚠️ ${data.error}`);
        setLoading(false);
        return;
      }

      // The backend predict endpoint currently returns only breed name and confidence.
      // Fetch the full breed details from /api/breeds and merge them so UI can show
      // species, traits, milk_yield and coordinates.
      let merged = { ...data };
      try {
        const breedsRes = await fetch(`${API_BASE}/api/breeds`);
        if (breedsRes.ok) {
          const breedsList = await breedsRes.json();
          const breedName = (data.breed || data.name || '').toString();
          const match = breedsList.find(b => String(b.name).toLowerCase() === breedName.toLowerCase());
          if (match) {
            // merge known fields from DB into prediction result
            merged = {
              ...merged,
              species: match.species || merged.species,
              traits: match.traits || merged.traits,
              description: match.description || merged.description,
              milk_yield: match.milk_yield || merged.milk_yield,
              origin_region: match.origin_region || match.origin || merged.origin_region || merged.origin,
              latitude: match.latitude || match.coordinates?.lat || merged.latitude,
              longitude: match.longitude || match.coordinates?.lng || merged.longitude,
              image_url: match.image_url || merged.image_url,
            };
          }
        }
      } catch (e) {
        console.warn('Could not fetch breed details:', e);
      }

      setResult(merged);
      setAutoSaved(false);

      // prepare marker for the map (include milk yield info)
      try{
        const lat = merged.latitude || merged.lat || 23.1815;
        const lng = merged.longitude || merged.lng || 79.9864;
        const origin = merged.origin_region || merged.origin || merged.location || '';
        const milk = extractMilkYield(merged.traits || merged.description || merged.milk_yield || '');
        const marker = {
          name: merged.breed || merged.name || 'Unknown',
          species: merged.species || '',
          origin_region: origin,
          latitude: Number(lat),
          longitude: Number(lng),
          location: origin ? `${origin} — Milk: ${milk}` : `Milk: ${milk}`
        };
        setMapMarkers([marker]);
        // try to zoom map to origin using Nominatim helper exposed by MapBridge
        if (origin && typeof window !== 'undefined' && typeof window.zoomToLocation === 'function'){
          try{ window.zoomToLocation(origin); }catch(e){}
        }
      }catch(e){ console.warn('Could not set map marker', e) }
      // No automatic save: keep the "Save to History" button enabled for manual control
    } catch (err) {
      setError(err.message || (t('identify.errors.failed_to_identify') || 'Failed to identify breed'));
    } finally {
      setLoading(false);
    }
  }

  async function saveIdentification(silent = false) {
    if (!result) return;

    try {
      // Try to get backend JWT token, ensure we have one
      let token = localStorage.getItem('jwtToken');
      
      // If no JWT token, try to exchange Google token now
      if (!token && session?.accessToken) {
        console.log('Save: No JWT token cached, exchanging Google token now...');
        try {
          const res = await fetch(`${API_BASE}/auth/oauth-callback`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              googleToken: session.accessToken,
              email: session.user.email,
              name: session.user.name
            })
          });
          
          if (res.ok) {
            const data = await res.json();
            token = data.token;
            localStorage.setItem('jwtToken', token);
            console.log('Save: Token exchanged and cached');
          }
        } catch (err) {
          console.warn('Save: Failed to exchange token on demand:', err);
        }
      }
      
      // Fallback to old token (may still be absent; backend save works with email only)
      if (!token) {
        token = session?.accessToken || getToken();
      }
      const userEmail = session?.user?.email;
      console.log('Save: Token available:', !!token, 'Email available:', !!userEmail);
      // Require email for backend save (JWT optional). If no email, bail.
      if (!userEmail) {
        alert(t('identify.errors.login_to_save') || 'Please log in to save identifications');
        return;
      }

      const payload = {
        breed: result.breed || result.name,
        confidence: result.confidence || 0,
        image_url: result.image_url || preview,
        species: result.species,
        origin_region: result.origin_region,
        latitude: result.latitude,
        longitude: result.longitude,
        email: userEmail  // Email required by backend for authentication-less save
      };
      console.log('Save: Payload:', payload);

      const saveRes = await fetch(`${API_BASE}/api/history`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
          // Don't send Authorization header - let's use email-based auth only
        },
        body: JSON.stringify(payload)
      });

      console.log('Save: Response status:', saveRes.status);
      const responseText = await saveRes.text();
      console.log('Save: Response text:', responseText);
      
      let responseData = {};
      try {
        responseData = JSON.parse(responseText);
      } catch (e) {
        console.warn('Save: Could not parse response as JSON:', e);
        responseData = { error: responseText || 'Unknown error' };
      }
      console.log('Save: Response data:', responseData);
      
      if (saveRes.ok) {
        if (!silent) {
          alert('Identification saved successfully!');
        }
        // Trigger dashboard refresh by broadcasting an event
        if (typeof window !== 'undefined') {
          // Persist lightweight local history for offline/unauthenticated scenarios
          try {
            const raw = JSON.parse(window.localStorage.getItem('breedHistory') || '[]');
            const entry = {
              image_url: payload.image_url || '',
              ai_predicted_breed_name: payload.breed,
              ai_confidence_score: payload.confidence || 0,
              created_at: new Date().toISOString()
            };
            raw.push(entry);
            window.localStorage.setItem('breedHistory', JSON.stringify(raw));
          } catch(e) { /* ignore */ }

          const detail = { confidence: payload.confidence || 0, breed: payload.breed, image_url: payload.image_url || '', timestamp: Date.now() };
          window.localStorage.setItem('identificationSaved', JSON.stringify(detail));
          if (responseData.stats) {
            window.localStorage.setItem('identificationSavedStats', JSON.stringify(responseData.stats));
          }
          window.dispatchEvent(new CustomEvent('identificationSaved', { detail }));
          // Broadcast to other open tabs/pages (dashboard, history) immediately
          try { identChannelRef.current && identChannelRef.current.postMessage({ type: 'saved', detail }); } catch(e) {}
        }
        if (!silent) {
          // Redirect to dashboard so user immediately sees updated stats
          try { router.push('/dashboard'); } catch(e) { console.warn('Redirect failed', e); }
        }
      } else {
        console.error('Save error:', responseData);
        const errorMsg = responseData.error || responseText || 'Unknown error';
        if (!silent) {
          alert(`${t('identify.errors.save_failed') || 'Save failed:'} ` + errorMsg);
        }
      }
    } catch (err) {
      console.error('Save exception:', err);
      if (!silent) {
        alert(`${t('identify.errors.save_error') || 'Error saving identification:'} ` + err.message);
      }
    }
  }

  async function startCamera() {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'environment' } 
      });
      setStream(mediaStream);
      setUseCamera(true);
      setResult(null);
      setError(null);
      
      setTimeout(() => {
        const video = document.getElementById('camera-video');
        if (video) {
          video.srcObject = mediaStream;
          // kick off live human detection if model is ready
          if (cocoModel) {
            detectingRef.current = true;
            detectLoop(video);
          } else {
            const wait = setInterval(() => {
              if (cocoModel) {
                clearInterval(wait);
                detectingRef.current = true;
                detectLoop(video);
              }
            }, 250);
            setTimeout(() => clearInterval(wait), 5000);
          }
        }
      }, 100);
    } catch (err) {
      setError(`${t('identify.camera.access_denied') || 'Could not access camera'}: ` + err.message);
    }
  }

  function capturePhoto() {
    if (humanDetectedLive) {
      setError(t('identify.errors.human_detected') || 'HUMAN DETECTED PLEASE TRY AGAIN');
      return;
    }
    const video = document.getElementById('camera-video');
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0);
    
    canvas.toBlob((blob) => {
      const file = new File([blob], 'camera-capture.jpg', { type: 'image/jpeg' });
      setSelectedFile(file);
      setPreview(URL.createObjectURL(file));
      
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
      setStream(null);
      setUseCamera(false);
      stopLiveDetection();
      setHumanDetectedLive(false);
    }, 'image/jpeg');
  }

  function handleReset() {
    setSelectedFile(null);
    setPreview(null);
    setResult(null);
    setError(null);
    setUseCamera(false);
    setMapMarkers([]);
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
  }

  return (
    <div className="page-wrapper">
      <Header />
      
      {/* Hero Section */}
      <section className="hero-banner">
        <div className="hero-content">
          <h1 className="hero-title">🐄 {t('identify.hero.title') || 'Cattle & Buffalo Breed Recognition System'}</h1>
          <p className="hero-subtitle">{t('identify.hero.subtitle') || 'Recognize the breed'}</p>
        </div>
      </section>

      {/* Main Content */}
      <div className="main-container">
        <div className="content-grid">
          {/* Left Panel - Upload and Controls */}
          <div className="left-panel">
            <div className="upload-card">
              {/* Upload Area */}
              <div
                className={`upload-area ${dragActive ? 'drag-active' : ''} ${preview ? 'has-preview' : ''}`}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                role="button"
                tabIndex={0}
                onClick={() => document.getElementById('file-input')?.click()}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { document.getElementById('file-input')?.click(); } }}
              >
                {useCamera ? (
                  <div className="camera-section">
                    <video 
                      id="camera-video" 
                      autoPlay 
                      playsInline
                      className="camera-video"
                    ></video>
                    {humanDetectedLive && (
                      <div className="human-warning-overlay">
                        {t('identify.camera.human_detected_overlay') || 'HUMAN DETECTED PLEASE TRY AGAIN'}
                      </div>
                    )}
                    <div className="camera-controls">
                      <button onClick={capturePhoto} className="btn-capture" disabled={humanDetectedLive}>
                        📸 {t('identify.camera.capture_photo') || 'Capture Photo'}
                      </button>
                      <button onClick={() => {
                        if (stream) {
                          stream.getTracks().forEach(track => track.stop());
                        }
                        setStream(null);
                        setUseCamera(false);
                        stopLiveDetection();
                        setHumanDetectedLive(false);
                      }} className="btn-cancel">
                        {t('identify.camera.cancel') || 'Cancel'}
                      </button>
                    </div>
                  </div>
                ) : preview ? (
                  <div className="preview-wrapper">
                    <img src={preview} alt="Preview" className="preview-image" />
                    <button onClick={handleReset} className="btn-clear">
                      ✕ {t('identify.upload.clear') || 'Clear'}
                    </button>
                  </div>
                ) : (
                  <div className="upload-placeholder">
                    <div className="upload-icon">📤</div>
                    <p className="upload-text">{t('identify.upload.drop_here') || 'Drop Image Here'}</p>
                    <p className="upload-subtext">{t('identify.upload.click_to_upload') || 'or click to upload'}</p>
                  </div>
                )}
              </div>

              {/* File Input */}
              <label htmlFor="file-input" className="file-input-label">
                <input
                  id="file-input"
                  type="file"
                  accept="image/*"
                  onChange={handleFileSelect}
                  className="file-input"
                />
              </label>

              {/* Model Selection */}
              <div className="model-section">
                <label className="model-label">{t('identify.model.label') || 'CNN Checkpoint:'}</label>
                <select 
                  value={selectedModel} 
                  onChange={(e) => setSelectedModel(e.target.value)}
                  className="model-select"
                >
                  <option value="best.pth">{t('identify.model.best') || 'best.pth (Recommended)'}</option>
                  <option value="resnet50.pth">{t('identify.model.resnet') || 'ResNet50'}</option>
                  <option value="densenet.pth">{t('identify.model.densenet') || 'DenseNet'}</option>
                </select>
              </div>

              {/* Action Buttons */}
              <div className="button-group">
                <button 
                  onClick={handleIdentify} 
                  disabled={!selectedFile || loading}
                  className="btn-identify"
                >
                  {loading ? `⏳ ${t('identify.actions.processing') || 'Processing...'}` : (t('identify.actions.identify') || 'Identify Breed')}
                </button>
                <button onClick={startCamera} className="btn-camera">
                  📷 {t('identify.actions.capture_mobile') || 'Capture (mobile)'}
                </button>
              </div>

              {/* Error Message */}
              {error && (
                <div className="error-box">
                  ⚠️ {error}
                </div>
              )}

              {/* Instructions */}
              <div className="instructions">
                <h3 className="instructions-title">📋 {t('identify.instructions.title') || 'Instructions:'}</h3>
                <ol className="instructions-list">
                  <li>{t('identify.instructions.item1') || 'Upload a clear photo of a cattle or buffalo'}</li>
                  <li>{t('identify.instructions.item2') || 'Select the CNN model from dropdown'}</li>
                  <li>{t('identify.instructions.item3') || 'Click "Identify Breed" to analyze'}</li>
                  <li>{t('identify.instructions.item4') || 'View results on the interactive map'}</li>
                </ol>
              </div>
            </div>
          </div>

          {/* Right Panel - Map and Results */}
          <div className="right-panel">
            <div className="map-card">
              {faceDetected && (
                <div className="face-detection-warning">
                  <div className="warning-icon">⚠️</div>
                  <h3>{t('identify.face_warning.title') || 'Human Face Detected'}</h3>
                  <p>{t('identify.face_warning.message') || 'Please upload an image of a cattle or buffalo animal instead of a human face.'}</p>
                </div>
              )}
              {result ? (
                <>
                  <div className="map-container">
                    <DynamicBreedMap breeds={mapMarkers} />
                  </div>
                  
                  {/* Result Info Card */}
                  <div className="result-info-card">
                    <div className="result-header">
                      <h2 className="result-breed-name">{result.breed || result.name}</h2>
                      <div className="confidence-badge">
                        {(() => {
                          let pct = null;
                          if (typeof result.confidence_percent !== 'undefined') {
                            pct = Number(result.confidence_percent);
                          } else {
                            const c = Number(result.confidence);
                            if (!isNaN(c)) {
                              pct = c > 1 ? Math.round(c) : Math.round(c * 100);
                            }
                          }
                          return pct ? `${pct}%` : 'N/A';
                        })()}
                      </div>
                    </div>

                    <div className="result-details">
                      <div className="detail-row">
                        <span className="detail-label">{t('identify.result.species') || 'Species:'}</span>
                        <span className="detail-value">{result.species || 'Unknown'}</span>
                      </div>
                      <div className="detail-row">
                        <span className="detail-label">{t('identify.result.origin') || 'Origin:'}</span>
                        <span className="detail-value">{result.origin_region || 'India'}</span>
                      </div>
                      <div className="detail-row">
                        <span className="detail-label">{t('identify.result.milk_yield') || 'Milk Yield:'}</span>
                        <span className="detail-value">{extractMilkYield(result.traits || result.description)}</span>
                      </div>
                      {result.traits && (
                        <div className="detail-row full-width">
                          <span className="detail-label">{t('identify.result.characteristics') || 'Characteristics:'}</span>
                          <span className="detail-value traits-text">{result.traits}</span>
                        </div>
                      )}
                    </div>

                    <button onClick={() => saveIdentification()} className="btn-save-identification" disabled={autoSaved}>
                      {autoSaved ? '✅ Saved to History' : `💾 ${t('identify.actions.save') || 'Save Identification'}`}
                    </button>
                    <button onClick={handleReset} className="btn-identify-another">
                      {t('identify.actions.identify_another') || 'Identify Another Breed'}
                    </button>
                  </div>
                </>
              ) : (
                <div className="empty-map-state">
                  <div className="empty-icon">🗺️</div>
                  <p className="empty-text">{t('identify.empty.title') || 'Upload an image to see the breed origin on the map'}</p>
                  <p className="empty-subtext">{t('identify.empty.subtitle') || 'The map will show the geographic location of the identified breed'}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <style jsx>{`
        .page-wrapper {
          min-height: 100vh;
          background: linear-gradient(135deg, #6D28D9 0%, #4F46E5 100%);
        }

        /* Hero Banner */
        .hero-banner {
          background: linear-gradient(135deg, rgba(109, 40, 217, 0.95) 0%, rgba(79, 70, 229, 0.95) 100%);
          padding: 3rem 2rem;
          text-align: center;
          border-bottom: 3px solid rgba(255, 255, 255, 0.1);
        }

        .hero-content {
          max-width: 1200px;
          margin: 0 auto;
        }

        .hero-title {
          font-size: 2.5rem;
          font-weight: 800;
          color: white;
          margin: 0 0 0.5rem 0;
        }

        .hero-subtitle {
          font-size: 1.125rem;
          color: rgba(255, 255, 255, 0.9);
          margin: 0;
        }

        /* Main Container */
        .main-container {
          max-width: 1400px;
          margin: 0 auto;
          padding: 3rem 2rem;
        }

        .content-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 2rem;
          align-items: start;
        }

        /* Left Panel */
        .left-panel {
          display: flex;
          flex-direction: column;
        }

        .upload-card {
          background: white;
          border-radius: 1.5rem;
          padding: 2rem;
          box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
          overflow: hidden;
        }

        /* Upload Area */
        .upload-area {
          border: 3px dashed #9575cd;
          border-radius: 1rem;
          padding: 2rem;
          text-align: center;
          background: #f3f0fd;
          transition: all 0.3s;
          cursor: pointer;
          min-height: 300px;
          display: flex;
          align-items: center;
          justify-content: center;
          position: relative;
          margin-bottom: 1.5rem;
        }

        .upload-area.drag-active {
          background: #e8dff8;
          border-color: #7c3aed;
          transform: scale(1.02);
        }

        .upload-area.has-preview {
          min-height: 350px;
          padding: 1rem;
        }

        .upload-icon {
          font-size: 3rem;
          margin-bottom: 0.5rem;
        }

        .upload-placeholder {
          width: 100%;
        }

        .upload-text {
          font-size: 1.25rem;
          font-weight: 600;
          color: #5e35b1;
          margin: 0.5rem 0;
        }

        .upload-subtext {
          font-size: 0.95rem;
          color: #9575cd;
          margin: 0;
        }

        .preview-wrapper {
          position: relative;
          width: 100%;
        }

        .preview-image {
          width: 100%;
          max-height: 400px;
          object-fit: contain;
          border-radius: 0.75rem;
        }

        .btn-clear {
          position: absolute;
          top: 10px;
          right: 10px;
          padding: 0.5rem 1rem;
          background: rgba(0, 0, 0, 0.7);
          color: white;
          border: none;
          border-radius: 0.5rem;
          cursor: pointer;
          font-weight: 600;
          transition: background 0.2s;
        }

        .btn-clear:hover {
          background: rgba(0, 0, 0, 0.9);
        }

        /* Camera Section */
        .camera-section {
          width: 100%;
        }

        .camera-video {
          width: 100%;
          border-radius: 0.75rem;
          background: #000;
          margin-bottom: 1rem;
        }

        .human-warning-overlay {
          position: absolute;
          top: 12px;
          left: 50%;
          transform: translateX(-50%);
          background: rgba(220, 53, 69, 0.92);
          color: #fff;
          padding: 10px 16px;
          border-radius: 8px;
          font-weight: 800;
          letter-spacing: 0.5px;
          z-index: 5;
        }

        .camera-controls {
          display: flex;
          gap: 1rem;
        }

        .btn-capture,
        .btn-cancel {
          flex: 1;
          padding: 0.75rem 1.5rem;
          border: none;
          border-radius: 0.5rem;
          cursor: pointer;
          font-weight: 600;
          transition: all 0.2s;
        }

        .btn-capture {
          background: linear-gradient(135deg, #7C3AED 0%, #6366F1 100%);
          color: white;
        }

        .btn-capture:hover {
          transform: translateY(-2px);
          box-shadow: 0 8px 16px rgba(124, 58, 237, 0.3);
        }

        .btn-cancel {
          background: #e5e7eb;
          color: #1f2937;
        }

        .btn-cancel:hover {
          background: #d1d5db;
        }

        /* File Input */
        .file-input-label {
          display: block;
          margin-bottom: 1.5rem;
        }

        .file-input {
          display: none;
        }

        /* Model Selection */
        .model-section {
          margin-bottom: 1.5rem;
        }

        .model-label {
          display: block;
          font-size: 0.875rem;
          font-weight: 600;
          color: #374151;
          margin-bottom: 0.5rem;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }

        .model-select {
          width: 100%;
          padding: 0.75rem;
          border: 2px solid #e5e7eb;
          border-radius: 0.5rem;
          font-size: 1rem;
          background: white;
          cursor: pointer;
          transition: border-color 0.2s;
        }

        .model-select:hover,
        .model-select:focus {
          border-color: #7c3aed;
          outline: none;
        }

        /* Button Group */
        .button-group {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 1rem;
          margin-bottom: 1.5rem;
        }

        .btn-identify,
        .btn-camera {
          padding: 1rem;
          border: none;
          border-radius: 0.75rem;
          font-size: 1rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.3s;
        }

        .btn-identify {
          background: linear-gradient(135deg, #7C3AED 0%, #6366F1 100%);
          color: white;
        }

        .btn-identify:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 10px 25px rgba(124, 58, 237, 0.3);
        }

        .btn-identify:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .btn-camera {
          background: #f3f4f6;
          color: #1f2937;
          border: 2px solid #e5e7eb;
        }

        .btn-camera:hover {
          border-color: #7c3aed;
          background: #f9fafb;
        }

        /* Error Box */
        .error-box {
          padding: 1rem;
          background: #fee;
          border: 2px solid #fcc;
          border-radius: 0.5rem;
          color: #c33;
          text-align: center;
          margin-bottom: 1rem;
          font-weight: 500;
        }

        /* Face Detection Warning */
        .face-detection-warning {
          padding: 2rem;
          background: linear-gradient(135deg, #fff3cd 0%, #ffe8a1 100%);
          border: 3px solid #ff9800;
          border-radius: 1rem;
          text-align: center;
          margin-bottom: 1.5rem;
          box-shadow: 0 4px 6px rgba(255, 152, 0, 0.2);
        }

        .face-detection-warning .warning-icon {
          font-size: 3rem;
          margin-bottom: 0.5rem;
        }

        .face-detection-warning h3 {
          margin: 0.5rem 0;
          font-size: 1.5rem;
          color: #e65100;
          font-weight: 700;
        }

        .face-detection-warning p {
          margin: 0.5rem 0 0 0;
          color: #d84315;
          font-size: 0.95rem;
        }

        /* Instructions */
        .instructions {
          background: #f9fafb;
          padding: 1.5rem;
          border-radius: 0.75rem;
          border-left: 4px solid #7c3aed;
        }

        .instructions-title {
          margin: 0 0 1rem 0;
          font-size: 1rem;
          font-weight: 700;
          color: #1f2937;
        }

        .instructions-list {
          list-style: decimal;
          padding-left: 1.5rem;
          margin: 0;
        }

        .instructions-list li {
          margin-bottom: 0.5rem;
          color: #4b5563;
          font-size: 0.95rem;
          line-height: 1.5;
        }

        /* Right Panel - Map */
        .right-panel {
          display: flex;
        }

        .map-card {
          background: white;
          border-radius: 1.5rem;
          overflow: hidden;
          box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
          display: flex;
          flex-direction: column;
          width: 100%;
          height: 100%;
          min-height: 600px;
        }

        .map-container {
          flex: 1;
          min-height: 400px;
          position: relative;
        }

        /* Empty State */
        .empty-map-state {
          flex: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 3rem 2rem;
          text-align: center;
        }

        .empty-icon {
          font-size: 4rem;
          margin-bottom: 1rem;
        }

        .empty-text {
          font-size: 1.25rem;
          font-weight: 600;
          color: #1f2937;
          margin: 0 0 0.5rem 0;
        }

        .empty-subtext {
          font-size: 1rem;
          color: #6b7280;
          margin: 0;
        }

        /* Result Info Card */
        .result-info-card {
          padding: 2rem;
          border-top: 1px solid #e5e7eb;
          background: white;
        }

        .result-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 1.5rem;
          padding-bottom: 1rem;
          border-bottom: 2px solid #f3f4f6;
        }

        .result-breed-name {
          font-size: 1.75rem;
          font-weight: 800;
          color: #7c3aed;
          margin: 0;
        }

        .confidence-badge {
          background: linear-gradient(135deg, #7C3AED 0%, #6366F1 100%);
          color: white;
          padding: 0.5rem 1rem;
          border-radius: 9999px;
          font-weight: 700;
          font-size: 0.95rem;
        }

        .result-details {
          margin-bottom: 1.5rem;
        }

        .detail-row {
          display: grid;
          grid-template-columns: 150px 1fr;
          gap: 1rem;
          padding: 0.75rem 0;
          border-bottom: 1px solid #f3f4f6;
        }

        .detail-row.full-width {
          grid-template-columns: 1fr;
        }

        .detail-label {
          font-weight: 600;
          color: #6b7280;
          text-transform: uppercase;
          font-size: 0.875rem;
          letter-spacing: 0.5px;
        }

        .detail-value {
          color: #FFD700;
          font-weight: 500;
        }

        .traits-text {
          line-height: 1.6;
          color: red;
        }

        .btn-identify-another {
          width: 100%;
          padding: 1rem;
          background: linear-gradient(135deg, #7C3AED 0%, #6366F1 100%);
          color: white;
          border: none;
          border-radius: 0.75rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.3s;
          margin-top: 0.5rem;
        }

        .btn-identify-another:hover {
          transform: translateY(-2px);
          box-shadow: 0 10px 25px rgba(124, 58, 237, 0.3);
        }

        .btn-save-identification {
          width: 100%;
          padding: 1rem;
          background: linear-gradient(135deg, #10B981 0%, #059669 100%);
          color: white;
          border: none;
          border-radius: 0.75rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.3s;
          margin-bottom: 0.5rem;
        }

        .btn-save-identification:hover {
          transform: translateY(-2px);
          box-shadow: 0 10px 25px rgba(16, 185, 129, 0.3);
        }

        /* Responsive Design */
        @media (max-width: 1024px) {
          .content-grid {
            grid-template-columns: 1fr;
            gap: 1.5rem;
          }

          .hero-title {
            font-size: 2rem;
          }
        }

        @media (max-width: 768px) {
          .main-container {
            padding: 2rem 1rem;
          }

          .hero-banner {
            padding: 2rem 1rem;
          }

          .hero-title {
            font-size: 1.5rem;
          }

          .upload-card,
          .map-card {
            border-radius: 1rem;
            padding: 1.5rem;
          }

          .button-group {
            grid-template-columns: 1fr;
          }

          .map-card {
            min-height: 400px;
          }

          .detail-row {
            grid-template-columns: 1fr;
            gap: 0.5rem;
          }

          .result-breed-name {
            font-size: 1.5rem;
          }
        }
      `}</style>
    </div>
  );
}

function extractMilkYield(traits) {
  if (!traits) return 'Not specified';
  const s = typeof traits === 'string' ? traits : JSON.stringify(traits);
  const re = /(milk[^,;:\n]*?\b(\d+(?:\.\d+)?\s?(kg|liters?|l|ltr|kgs?)|high|medium|low))/i;
  const m = s.match(re);
  if (m) return m[0];
  return 'Information available in characteristics';
}
