import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import Header from '../../components/Header';
import { API_BASE } from '../../utils/api';
import FallbackImage from '../../components/FallbackImage';
import { useTranslation } from '../../context/TranslationContext';
import dynamic from 'next/dynamic';

const DynamicBreedMap = dynamic(() => import('../../components/DynamicBreedMap'), { ssr: false });

export default function BreedDetailsPage() {
  const router = useRouter();
  const { id } = router.query;
  const [breed, setBreed] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { t } = useTranslation();

  useEffect(() => {
    if (!id) return;
    
    setLoading(true);
    fetch(`${API_BASE}/api/breeds`)
      .then(r => r.json())
      .then(breeds => {
        const found = breeds.find(b => 
          String(b.id) === String(id) || 
          b.name?.toLowerCase() === String(id).toLowerCase()
        );
        if (found) {
          setBreed(found);
        } else {
          setError('Breed not found');
        }
        setLoading(false);
      })
      .catch(err => {
        setError(err.message);
        setLoading(false);
      });
  }, [id]);

  if (loading) {
    return (
      <div>
        <Header />
        <div style={{ padding: 40, textAlign: 'center' }}>
          <div style={{ fontSize: 48 }}>🐄</div>
          <p>Loading breed details...</p>
        </div>
      </div>
    );
  }

  if (error || !breed) {
    return (
      <div>
        <Header />
        <div style={{ padding: 40, textAlign: 'center' }}>
          <h2>{error || 'Breed not found'}</h2>
          <button onClick={() => router.push('/breeds')} style={{ padding: '10px 20px', marginTop: 20 }}>
            Back to Breeds
          </button>
        </div>
      </div>
    );
  }

  const imageUrl = breed.image_url || breed.imageUrl || breed.image || (breed.photos && breed.photos[0]);
  const origin = breed.origin || breed.origin_region || 'Unknown';
  const description = breed.description || breed.traits || 'No information available';
  const milkYield = breed.milk_yield || extractMilkYield(breed.traits || breed.description || '');
  
  // Parse characteristics from JSON string
  let characteristics = [];
  try {
    if (breed.characteristics) {
      characteristics = typeof breed.characteristics === 'string' 
        ? JSON.parse(breed.characteristics) 
        : breed.characteristics;
    }
  } catch (e) {
    console.error('Error parsing characteristics:', e);
  }

  return (
    <div>
      <Header />
      <div className="container">
        <div className="back-button" onClick={() => router.push('/breeds')}>
          ← Back to Breeds
        </div>

        <div className="breed-header">
          <div className="breed-image-container">
            {imageUrl ? (
              <FallbackImage
                src={imageUrl}
                alt={breed.name}
                width={600}
                height={400}
                style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 12 }}
              />
            ) : (
              <div className="placeholder-image">🐄</div>
            )}
          </div>
          
          <div className="breed-info">
            <h1>{breed.name}</h1>
            <div className="info-grid">
              <div className="info-item">
                <span className="info-label">Species:</span>
                <span className="info-value">{breed.species || 'Unknown'}</span>
              </div>
              <div className="info-item">
                <span className="info-label">Origin:</span>
                <span className="info-value">{origin}</span>
              </div>
              <div className="info-item">
                <span className="info-label">Milk Yield:</span>
                <span className="info-value">{milkYield}</span>
              </div>
              {breed.type && (
                <div className="info-item">
                  <span className="info-label">Type:</span>
                  <span className="info-value">{breed.type}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="section">
          <h2>Description</h2>
          <p className="description-text">{description}</p>
        </div>

        {characteristics.length > 0 && (
          <div className="section">
            <h2>Characteristics</h2>
            <ul className="characteristics-list">
              {characteristics.map((char, index) => (
                <li key={index}>{char}</li>
              ))}
            </ul>
          </div>
        )}

        {(breed.latitude && breed.longitude) && (
          <div className="section">
            <h2>Origin Location</h2>
            <div style={{ height: 400, borderRadius: 12, overflow: 'hidden' }}>
              <DynamicBreedMap 
                breeds={[{
                  name: breed.name,
                  latitude: breed.latitude,
                  longitude: breed.longitude,
                  origin_region: origin,
                  species: breed.species
                }]}
              />
            </div>
          </div>
        )}

        {(!breed.latitude || !breed.longitude) && (
          <div className="section">
            <h2>Origin Location</h2>
            <div style={{ height: 400, borderRadius: 12, overflow: 'hidden', backgroundColor: '#f5f5f5', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <p style={{ textAlign: 'center', color: '#999' }}>Location coordinates not available for this breed</p>
            </div>
          </div>
        )}

        {breed.crossbreeds && (
          <div className="section">
            <h2>Related Crossbreeds</h2>
            <p>{breed.crossbreeds}</p>
          </div>
        )}

        {breed.photos && breed.photos.length > 1 && (
          <div className="section">
            <h2>Photo Gallery</h2>
            <div className="gallery">
              {breed.photos.map((photo, i) => (
                <div key={i} className="gallery-item">
                  <FallbackImage
                    src={photo}
                    alt={`${breed.name} ${i + 1}`}
                    width={300}
                    height={200}
                    style={{ width: '100%', height: 200, objectFit: 'cover', borderRadius: 8 }}
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <style jsx>{`
        .container {
          max-width: 1200px;
          margin: 0 auto;
          padding: 20px;
        }
        .back-button {
          cursor: pointer;
          color: #0b74de;
          font-size: 14px;
          margin-bottom: 20px;
          display: inline-block;
        }
        .back-button:hover {
          text-decoration: underline;
        }
        .breed-header {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 40px;
          margin-bottom: 40px;
        }
        @media (max-width: 768px) {
          .breed-header {
            grid-template-columns: 1fr;
            gap: 20px;
          }
        }
        .breed-image-container {
          width: 100%;
          height: 400px;
          background: #f5f5f5;
          border-radius: 12px;
          overflow: hidden;
        }
        .placeholder-image {
          width: 100%;
          height: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 120px;
        }
        .breed-info h1 {
          margin: 0 0 20px 0;
          font-size: 36px;
          color: #0b74de;
        }
        .info-grid {
          display: grid;
          gap: 16px;
        }
        .info-item {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }
        .info-label {
          font-size: 13px;
          color: #666;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }
        .info-value {
          font-size: 16px;
          color: #FFD700;
        }
        .section {
          margin-bottom: 40px;
        }
        .section h2 {
          font-size: 24px;
          margin-bottom: 16px;
          color: #0b74de;
        }
        .description-text {
          line-height: 1.7;
          color: #FFD700;
          font-size: 16px;
        }
        .characteristics-list {
          list-style: none;
          padding: 0;
          display: grid;
          gap: 12px;
        }
        .characteristics-list li {
          padding: 12px 16px;
          background: #f8f9fa;
          border-left: 4px solid #0b74de;
          border-radius: 4px;
          font-size: 15px;
          color: red;
        }
        .gallery {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
          gap: 16px;
        }
        .gallery-item {
          border-radius: 8px;
          overflow: hidden;
          box-shadow: 0 2px 8px rgba(0,0,0,0.1);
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
  return 'Information available in traits';
}
