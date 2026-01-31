import { useEffect, useState } from 'react';
import useSWR from 'swr';
import { useRouter } from 'next/router';
import Header from '../components/Header';
import { API_BASE } from '../utils/api';
import FallbackImage from '../components/FallbackImage';
import { useTranslation } from '../context/TranslationContext';
import dynamic from 'next/dynamic';

const MapView = dynamic(() => import('../components/MapView'), { ssr: false });

const fetcher = (url) => fetch(url).then(res => res.json());

function extractImage(item) {
  if (!item) return null;
  return (
    item.image_url ||
    item.imageUrl ||
    item.image ||
    (item.photos && item.photos[0]) ||
    (item.photos?.length ? item.photos[0] : null) ||
    (item.photos?.[0]) ||
    null
  );
}

function extractOrigin(item) {
  return item.origin || item.origin_region || '';
}

function extractMilkYield(item) {
  // Use the new milk_yield field if available
  if (item.milk_yield) return item.milk_yield;
  
  // Fallback to extracting from traits
  const traits = item.traits || item.description || '';
  if (!traits) return 'Not specified';
  
  const s = typeof traits === 'string' ? traits : JSON.stringify(traits);
  const re = /(milk[^,;:\n]*?\b(\d+(?:\.\d+)?\s?(kg|liters?|l|ltr|kgs?)|high|medium|low))/i;
  const m = s.match(re);
  if (m) return m[0];
  
  return 'Not specified';
}

export default function BreedsPage() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [regionFilter, setRegionFilter] = useState('');
  const [filteredBreeds, setFilteredBreeds] = useState([]);
  const [selectedBreed, setSelectedBreed] = useState(null);
  const [mapInstance, setMapInstance] = useState(null);
  const { t } = useTranslation();

  const { data: breeds, error, isLoading } = useSWR(
    `${API_BASE}/api/breeds`,
    fetcher,
    {
      revalidateOnFocus: false,
      dedupingInterval: 60000
    }
  );

  useEffect(() => {
    if (!breeds) {
      setFilteredBreeds([]);
      return;
    }

    let filtered = breeds;

    if (searchQuery || regionFilter) {
      filtered = breeds.filter(breed => {
        const matchesQuery = !searchQuery || 
          breed.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          breed.traits?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          breed.species?.toLowerCase().includes(searchQuery.toLowerCase());

        const matchesRegion = !regionFilter ||
          extractOrigin(breed)?.toLowerCase().includes(regionFilter.toLowerCase());

        return matchesQuery && matchesRegion;
      });
    }

    setFilteredBreeds(filtered);
  }, [breeds, searchQuery, regionFilter]);

  const handleClearSearch = () => {
    setSearchQuery('');
    setRegionFilter('');
  };

  return (
    <div className="page-container">
      <Header />
      <div className="container">
        <div className="header-section">
          <h2 className="page-title">{t('browse.title', 'Browse Breeds')}</h2>
          <p className="page-subtitle">
            Explore our comprehensive database of Indian cattle and buffalo breeds
          </p>
        </div>
        
        <div className="search-card">
          <div className="search-inputs">
            <input
              type="text"
              placeholder={t('search.query', 'Search by name, traits...')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="search-input"
            />
            <input
              type="text"
              placeholder={t('search.region', 'Filter by region...')}
              value={regionFilter}
              onChange={(e) => setRegionFilter(e.target.value)}
              className="search-input"
            />
            {(searchQuery || regionFilter) && (
              <button onClick={handleClearSearch} className="btn-clear">
                ✕ Clear
              </button>
            )}
          </div>
          <div className="search-stats">
            <span className="breed-count">
              {filteredBreeds.length} {filteredBreeds.length === 1 ? 'breed' : 'breeds'} found
            </span>
          </div>
        </div>

        {filteredBreeds.length > 0 && (
          <div className="map-wrapper">
            <MapView 
              markers={filteredBreeds.filter(b => 
                b && (b.latitude || b.lat) && (b.longitude || b.lng)
              )}
              onMapReady={(map) => setMapInstance(map)}
            />
          </div>
        )}

        {isLoading && (
          <div className="loading-state">
            <div className="spinner"></div>
            <p>Loading breeds...</p>
          </div>
        )}

        {error && (
          <div className="error-state">
            <div className="error-icon">⚠️</div>
            <h3>Failed to Load Breeds</h3>
            <p>Unable to fetch breed data from the server</p>
            <p className="error-details">{error.message || 'Unknown error'}</p>
          </div>
        )}

        {!isLoading && !error && filteredBreeds.length === 0 && (
          <div className="empty-state">
            <div className="empty-icon">🔍</div>
            <h3>No Breeds Found</h3>
            <p>
              {searchQuery || regionFilter
                ? 'Try adjusting your search filters'
                : 'No breed data available'}
            </p>
            {(searchQuery || regionFilter) && (
              <button onClick={handleClearSearch} className="btn-primary">
                Clear Filters
              </button>
            )}
          </div>
        )}

        {!isLoading && !error && filteredBreeds.length > 0 && (
          <div className="breeds-grid">
            {filteredBreeds.map((breed, idx) => {
              const imgSrc = extractImage(breed);
              return (
                <div
                  key={breed.id || breed.name || idx}
                  className={`breed-card ${selectedBreed?.name === breed.name ? 'selected' : ''}`}
                  onClick={() => {
                    // If breed has coordinates and map is available, zoom to it first
                    if (breed.latitude && breed.longitude && mapInstance) {
                      setSelectedBreed(breed);
                      mapInstance.setView([breed.latitude, breed.longitude], 8);
                      
                      // Scroll to map
                      const mapElement = document.querySelector('.map-wrapper');
                      if (mapElement) {
                        mapElement.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                      }
                      
                      // After 2.5 seconds, redirect to breed detail page
                      setTimeout(() => {
                        router.push(`/breed/${breed.id || breed.name}`);
                      }, 2500);
                    } else {
                      // Direct navigation if no coordinates
                      router.push(`/breed/${breed.id || breed.name}`);
                    }
                  }}
                >
                  <div className="breed-image">
                    {imgSrc ? (
                      <FallbackImage
                        src={imgSrc}
                        alt={breed.name}
                        width={400}
                        height={200}
                        style={{
                          width: '100%',
                          height: '100%',
                          objectFit: 'cover',
                          backgroundColor: '#f6f6f6'
                        }}
                      />
                    ) : (
                      <div className="placeholder-image">
                        <div className="placeholder-icon">🐄</div>
                      </div>
                    )}
                  </div>
                  
                  <div className="breed-content">
                    <h3 className="breed-name">{breed.name || 'Unknown'}</h3>
                    
                    <div className="breed-details">
                      <div className="detail-row">
                        <span className="detail-label">Species:</span>
                        <span className="detail-value">{breed.species || 'Unknown'}</span>
                      </div>
                      
                      <div className="detail-row">
                        <span className="detail-label">Origin:</span>
                        <span className="detail-value">{extractOrigin(breed) || breed.region || breed.origin_region || 'Unknown'}</span>
                      </div>
                      
                      <div className="detail-row">
                        <span className="detail-label">🥛 Milk Yield:</span>
                        <span className="detail-value milk-yield">{extractMilkYield(breed)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <style jsx>{`
        .page-container {
          min-height: 100vh;
          background: linear-gradient(to bottom, #f8f9fa 0%, #ffffff 100%);
        }
        .container {
          max-width: 1400px;
          margin: 0 auto;
          padding: 24px;
        }
        .header-section {
          text-align: center;
          padding: 40px 20px;
          margin-bottom: 32px;
        }
        .page-title {
          margin: 0 0 12px 0;
          font-size: 36px;
          font-weight: 700;
          color: #1a1a1a;
        }
        .page-subtitle {
          margin: 0;
          font-size: 16px;
          color: #666;
        }
        .search-card {
          background: white;
          border-radius: 12px;
          padding: 24px;
          box-shadow: 0 2px 8px rgba(0,0,0,0.06);
          margin-bottom: 24px;
        }
        .search-inputs {
          display: flex;
          gap: 12px;
          margin-bottom: 16px;
          flex-wrap: wrap;
        }
        .search-input {
          flex: 1;
          min-width: 200px;
          padding: 12px 16px;
          border: 1px solid #ddd;
          border-radius: 8px;
          font-size: 14px;
          transition: all 0.2s;
        }
        .search-input:focus {
          outline: none;
          border-color: #0b74de;
          box-shadow: 0 0 0 3px rgba(11, 116, 222, 0.1);
        }
        .btn-clear {
          padding: 12px 24px;
          background: #f5f5f5;
          color: #666;
          border: 1px solid #ddd;
          border-radius: 8px;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s;
          white-space: nowrap;
        }
        .btn-clear:hover {
          background: #e8e8e8;
          border-color: #ccc;
        }
        .search-stats {
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .breed-count {
          font-size: 14px;
          color: #666;
          font-weight: 600;
        }
        .map-wrapper {
          margin-bottom: 24px;
          border-radius: 12px;
          overflow: hidden;
          box-shadow: 0 2px 8px rgba(0,0,0,0.06);
        }
        .loading-state, .error-state, .empty-state {
          text-align: center;
          padding: 80px 20px;
        .detail-value {
          color: #111;
        }
        }
        .spinner {
          border: 4px solid #f3f3f3;
          border-top: 4px solid #0b74de;
          border-radius: 50%;
          width: 50px;
          height: 50px;
          animation: spin 1s linear infinite;
          margin: 0 auto 16px;
        }
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        .error-icon, .empty-icon {
          font-size: 64px;
          margin-bottom: 20px;
          opacity: 0.5;
        }
        .error-state h3, .empty-state h3 {
          margin: 0 0 8px 0;
          font-size: 24px;
          color: #333;
        }
        .error-state p, .empty-state p {
          margin: 0 0 8px 0;
          color: #666;
          font-size: 16px;
        }
        .error-details {
          font-size: 14px;
          color: #999;
          font-family: monospace;
        }
        .btn-primary {
          margin-top: 16px;
          padding: 12px 32px;
          background: #0b74de;
          color: white;
          border: none;
          border-radius: 8px;
          font-size: 15px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s;
        }
        .btn-primary:hover {
          background: #0960c2;
          transform: translateY(-1px);
        }
        .breeds-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
          gap: 24px;
        }
        .breed-card {
          background: white;
          border-radius: 12px;
          overflow: hidden;
          box-shadow: 0 2px 8px rgba(0,0,0,0.06);
          transition: all 0.3s;
          cursor: pointer;
        }
        .breed-card:hover {
          box-shadow: 0 8px 24px rgba(0,0,0,0.12);
          transform: translateY(-4px);
        }
        .breed-card.selected {
          border: 2px solid #0b74de;
          box-shadow: 0 8px 24px rgba(11, 116, 222, 0.2);
          background: #f0f6ff;
        }
        .breed-card::after {
          content: '→';
          position: absolute;
          top: 16px;
          right: 16px;
          font-size: 24px;
          color: #0b74de;
          opacity: 0;
          transition: opacity 0.3s;
        }
        .breed-card:hover::after {
          opacity: 1;
        }
        .breed-image {
          width: 100%;
          height: 200px;
          background: #f6f8fb;
          overflow: hidden;
        }
        .placeholder-image {
          width: 100%;
          height: 100%;
          display: flex;
          align-items: center;
          justify-center: center;
          background: linear-gradient(135deg, #f6f8fb 0%, #e9ecef 100%);
        }
        .placeholder-icon {
          font-size: 64px;
          opacity: 0.5;
        }
        .breed-content {
          padding: 20px;
        }
        .breed-name {
          margin: 0 0 16px 0;
          font-size: 20px;
          font-weight: 700;
          color: #1a1a1a;
        }
        .breed-details {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        .detail-row {
          display: flex;
          gap: 8px;
          font-size: 14px;
        }
        .detail-label {
          font-weight: 600;
          color: #666;
          min-width: 70px;
        }
        .detail-value {
          color: #333;
          flex: 1;
        }
     .detail-value.traits {
          line-height: 1.4;
          color: #555;
        }
        @media (max-width: 768px) {
          .page-title {
            font-size: 28px;
          }
          .search-inputs {
            flex-direction: column;
          }
          .search-input {
            width: 100%;
          }
          .breeds-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </div>
  );
}
