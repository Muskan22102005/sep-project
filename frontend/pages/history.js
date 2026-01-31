import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import useSWR from 'swr';
import Header from '../components/Header';
import { useTranslation } from '../context/TranslationContext';
import { API_BASE } from '../utils/api';
import { getToken } from '../utils/auth';

const fetcher = (url, token) => 
  fetch(url, {
    headers: token ? { 'Authorization': `Bearer ${token}` } : {}
  }).then(res => res.json());

function formatDate(iso) {
  try {
    const d = new Date(iso);
    return d.toLocaleString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch (e) {
    return iso;
  }
}

export default function HistoryPage() {
  const { data: session } = useSession();
  const [localItems, setLocalItems] = useState([]);
  const [optimistic, setOptimistic] = useState([]); // items injected immediately after identification
  const { t } = useTranslation();
  const jwtToken = (typeof window !== 'undefined') ? window.localStorage.getItem('jwtToken') : null;
  const hasValidJwt = !!jwtToken;
  const token = jwtToken || (session?.accessToken ? session.accessToken : ((typeof window !== 'undefined') ? getToken() : null));
  const email = session?.user?.email;

  // Demo identifications to show when no real history is available
  const DEMO_HISTORY = [
    {
      id: 'demo-1',
      ai_predicted_breed_name: 'Gir',
      ai_confidence_score: 92,
      image_url: '',
      created_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString()
    },
    {
      id: 'demo-2',
      ai_predicted_breed_name: 'Sahiwal',
      ai_confidence_score: 86,
      image_url: '',
      created_at: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString()
    },
    {
      id: 'demo-3',
      ai_predicted_breed_name: 'Murrah',
      ai_confidence_score: 74,
      image_url: '',
      created_at: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString()
    }
  ];

  // Fetch from backend using SWR (auto-revalidates)
  const { data: backendHistory, error, mutate } = useSWR(
    hasValidJwt ? [`${API_BASE}/api/identifications`, token] : null,
    ([url, token]) => fetcher(url, token),
    {
      refreshInterval: 15000, // Lighter polling; rely on event for immediate updates
      revalidateOnFocus: true,
      revalidateOnReconnect: true
    }
  );

  // Public fallback when JWT isn't available yet but user email is known
  const { data: publicHistory, mutate: mutatePublic } = useSWR(
    !hasValidJwt && email ? `${API_BASE}/api/identifications/public?email=${encodeURIComponent(email)}&t=${Date.now()}` : null,
    (url) => fetch(url).then(r => r.json()),
    {
      refreshInterval: 20000,
      revalidateOnFocus: true,
      revalidateOnReconnect: true
    }
  );

  // Load localStorage history
  useEffect(() => {
    try {
      const raw = JSON.parse(localStorage.getItem('breedHistory') || '[]');
      const normalized = (raw || []).map(it => ({
        image_url: it.image_url || it.image || it.result?.imageUrl || null,
        ai_predicted_breed_name: it.breed || it.topBreed || it.result?.topBreed || it.ai_predicted_breed_name || 'Unknown',
        ai_confidence_score: it.confidence || it.ai_confidence_score || null,
        milk_yield: it.milk_yield || it.result?.breed_info?.milk_yield || null,
        location: it.location || it.result?.breed_info?.location || null,
        created_at: it.date || it.timestamp || it.created_at || new Date().toISOString()
      }));
      setLocalItems(normalized.reverse());
    } catch (e) {
      setLocalItems([]);
    }
  }, []);

  // Listen for identificationSaved events to instantly update history
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handler = (e) => {
      try {
        const detail = e.detail || JSON.parse(localStorage.getItem('identificationSaved') || '{}');
        if (detail && detail.breed) {
          // Optimistically add new item at top
          const optimisticItem = {
            id: `optimistic-${detail.timestamp || Date.now()}`,
            ai_predicted_breed_name: detail.breed,
            ai_confidence_score: detail.confidence || detail.confidence_percent || 0,
            image_url: '',
            created_at: new Date().toISOString()
          };
          setOptimistic((prev) => [optimisticItem, ...prev.slice(0, 9)]); // limit optimistic list
        }
      } catch (err) {
        console.warn('History optimistic update failed:', err);
      }
      // Trigger revalidation to get authoritative server data
      if (mutate) mutate();
      if (mutatePublic) mutatePublic();
    };
    window.addEventListener('identificationSaved', handler);
    // BroadcastChannel listener for cross-tab/page updates
    let bc = null;
    try {
      if ('BroadcastChannel' in window) {
        bc = new BroadcastChannel('identifications');
        bc.onmessage = (msg) => {
          if (msg?.data?.type === 'saved') {
            handler({ detail: msg.data.detail });
          }
        };
      }
    } catch(e){ console.warn('History: BroadcastChannel setup failed', e); }
    return () => window.removeEventListener('identificationSaved', handler);
  }, [mutate, mutatePublic]);

  // Merge backend and local history, with demo fallback
  let items = [];
  if (hasValidJwt && Array.isArray(backendHistory) && backendHistory.length > 0) {
    // Use backend data when authenticated and available
    items = backendHistory.map(it => ({
      ...it,
      breed: it.ai_predicted_breed_name || it.breed || 'Unknown',
      confidence: it.ai_confidence_score || it.confidence,
      date: it.created_at
    }));
  } else if (!hasValidJwt && Array.isArray(publicHistory) && publicHistory.length > 0) {
    // Use public history if JWT not present yet
    items = publicHistory.map(it => ({
      ...it,
      breed: it.ai_predicted_breed_name || it.breed || 'Unknown',
      confidence: it.ai_confidence_score || it.confidence,
      date: it.created_at
    }));
  } else if (localItems.length > 0) {
    // Use local storage data if no backend data
    items = localItems;
  } else {
    // Use demo data as final fallback
    items = DEMO_HISTORY;
  }

  // Prepend optimistic items (avoid duplicates by breed+created_at match)
  if (optimistic.length > 0) {
    const existingKeys = new Set(items.map(i => `${i.ai_predicted_breed_name || i.breed}-${i.created_at || i.date}`));
    const filteredOptimistic = optimistic.filter(o => !existingKeys.has(`${o.ai_predicted_breed_name}-${o.created_at}`));
    items = [...filteredOptimistic, ...items];
  }

  function clearHistory() {
    if (!confirm('Clear all history?')) return;
    localStorage.removeItem('breedHistory');
    setLocalItems([]);
    if (mutate) mutate([]); // Force SWR to update
  }

  return (
    <div className="page-container">
      <Header />
      <div className="container">
        <div className="header-row">
          <h2 className="page-title">{t('history.title', 'Prediction History')}</h2>
          <div className="header-actions">
            {items.length > 0 && (
              <button onClick={clearHistory} className="btn-clear">
                🗑️ Clear History
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="error-banner">
            ⚠️ Failed to load history from server. Showing local history.
          </div>
        )}

        {items.length === 0 && (
          <div className="empty-state">
            <div className="empty-icon">📋</div>
            <h3>No History Yet</h3>
            <p>Your breed identification history will appear here</p>
            <a href="/identify" className="btn-primary">
              Start Identifying
            </a>
          </div>
        )}

        {items.length > 0 && (
          <div className="history-grid">
            {items.map((item, idx) => (
              <div key={item.id || idx} className="history-card">
                <div className="card-image">
                  {item.image_url ? (
                    <img
                      src={item.image_url}
                      alt={item.ai_predicted_breed_name || item.breed || 'upload'}
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        borderRadius: '8px',
                        backgroundColor: '#f6f8fb'
                      }}
                      onError={(e) => {
                        e.target.style.display = 'none';
                      }}
                    />
                  ) : (
                    <div className="placeholder-icon">🐄</div>
                  )}
                </div>
                
                <div className="card-content">
                  <div className="breed-header">
                    <h3 className="breed-name">{item.ai_predicted_breed_name || item.breed || 'Unknown'}</h3>
                    {(item.ai_confidence_score || item.confidence) && (
                      <span className={`confidence-badge ${
                        (item.ai_confidence_score || item.confidence) > 80 ? 'high' : 
                        (item.ai_confidence_score || item.confidence) > 60 ? 'medium' : 'low'
                      }`}>
                        {Math.round(item.ai_confidence_score || item.confidence)}% confidence
                      </span>
                    )}
                  </div>
                  
                  <div className="metadata">
                    {item.milk_yield && (
                      <div className="meta-item">
                        <span className="meta-icon">🥛</span>
                        <span className="meta-text">{item.milk_yield}</span>
                      </div>
                    )}
                    {item.location && (
                      <div className="meta-item">
                        <span className="meta-icon">📍</span>
                        <span className="meta-text">{item.location}</span>
                      </div>
                    )}
                    <div className="meta-item">
                      <span className="meta-icon">🕒</span>
                      <span className="meta-text">{formatDate(item.created_at || item.date || item.timestamp)}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <style jsx>{`
        .page-container {
          min-height: 100vh;
          background: linear-gradient(to bottom, #f8f9fa 0%, #ffffff 100%);
        }
        .container {
          max-width: 1200px;
          margin: 0 auto;
          padding: 24px;
        }
        .header-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 32px;
          flex-wrap: wrap;
          gap: 16px;
        }
        .page-title {
          margin: 0;
          font-size: 32px;
          font-weight: 700;
          color: #1a1a1a;
        }
        .header-actions {
          display: flex;
          gap: 12px;
        }
        .btn-clear {
          padding: 10px 20px;
          background: #f5f5f5;
          color: #666;
          border: 1px solid #ddd;
          border-radius: 8px;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s;
        }
        .btn-clear:hover {
          background: #e8e8e8;
          border-color: #ccc;
        }
        .error-banner {
          padding: 16px;
          background: #fff3cd;
          border: 1px solid #ffeaa7;
          border-radius: 8px;
          color: #856404;
          margin-bottom: 24px;
          font-size: 14px;
        }
        .empty-state {
          text-align: center;
          padding: 80px 20px;
          background: white;
          border-radius: 16px;
          box-shadow: 0 2px 8px rgba(0,0,0,0.04);
        }
        .empty-icon {
          font-size: 64px;
          margin-bottom: 20px;
          opacity: 0.5;
        }
        .empty-state h3 {
          margin: 0 0 8px 0;
          font-size: 24px;
          color: #333;
        }
        .empty-state p {
          margin: 0 0 24px 0;
          color: #666;
          font-size: 16px;
        }
        .btn-primary {
          display: inline-block;
          padding: 12px 32px;
          background: #0b74de;
          color: white;
          border: none;
          border-radius: 8px;
          font-size: 15px;
          font-weight: 600;
          text-decoration: none;
          cursor: pointer;
          transition: all 0.2s;
        }
        .btn-primary:hover {
          background: #0960c2;
          transform: translateY(-1px);
        }
        .history-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
          gap: 20px;
        }
        .history-card {
          background: white;
          border-radius: 12px;
          padding: 16px;
          box-shadow: 0 2px 8px rgba(0,0,0,0.06);
          transition: all 0.2s;
          display: flex;
          gap: 16px;
        }
        .history-card:hover {
          box-shadow: 0 4px 16px rgba(0,0,0,0.1);
          transform: translateY(-2px);
        }
        .card-image {
          width: 120px;
          height: 90px;
          flex-shrink: 0;
          background: #f6f8fb;
          border-radius: 8px;
          overflow: hidden;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .placeholder-icon {
          font-size: 40px;
          opacity: 0.5;
        }
        .card-content {
          flex: 1;
          min-width: 0;
        }
        .breed-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 12px;
          margin-bottom: 12px;
        }
        .breed-name {
          margin: 0;
          font-size: 18px;
          font-weight: 700;
          color: #1a1a1a;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .confidence-badge {
          padding: 4px 10px;
          border-radius: 12px;
          font-size: 11px;
          font-weight: 600;
          white-space: nowrap;
          flex-shrink: 0;
        }
        .confidence-badge.high {
          background: #d4edda;
          color: #155724;
        }
        .confidence-badge.medium {
          background: #fff3cd;
          color: #856404;
        }
        .confidence-badge.low {
          background: #f8d7da;
          color: #721c24;
        }
        .metadata {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .meta-item {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 13px;
          color: #666;
        }
        .meta-icon {
          font-size: 16px;
        }
        .meta-text {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        @media (max-width: 768px) {
          .page-title {
            font-size: 24px;
          }
          .history-grid {
            grid-template-columns: 1fr;
          }
          .history-card {
            flex-direction: column;
          }
          .card-image {
            width: 100%;
            height: 180px;
          }
        }
      `}</style>
    </div>
  );
}
