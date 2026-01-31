import { useEffect, useMemo, useState } from 'react';
import { getToken, clearToken } from '../utils/auth';
import { useRouter } from 'next/router';
import { useSession, signOut } from 'next-auth/react';
import { getServerSession } from 'next-auth/next';
import { authOptions } from './api/auth/[...nextauth]';
import Header from '../components/Header';
import { API_BASE } from '../utils/api';
import { useTranslation } from '../context/TranslationContext';

export default function Dashboard(){
  const router = useRouter();
  const { data: session, status } = useSession();
  const { t } = useTranslation();
  const [info, setInfo] = useState(null);
  const [identifications, setIdentifications] = useState([]);
  const [stats, setStats] = useState({ total: 0, high: 0, week: 0, recent24h: 0, max: 0 });
  const [loading, setLoading] = useState(true);
  const [initialLoadDone, setInitialLoadDone] = useState(false);
  const [uploadFile, setUploadFile] = useState(null);
  const [uploading, setUploading] = useState(false);


  // Use real identifications from the server
  const displayedIdentifications = identifications || [];
  // Compute the two most recent by created_at (fallback to first two)
  const lastTwoIdentifications = useMemo(() => {
    try {
      return [...(displayedIdentifications || [])]
        .sort((a, b) => new Date(b?.created_at || 0) - new Date(a?.created_at || 0))
        .slice(0, 2);
    } catch (e) {
      return (displayedIdentifications || []).slice(0, 2);
    }
  }, [displayedIdentifications]);

  useEffect(()=>{
    // Avoid redirecting while NextAuth is still loading the session on the client.
    if (status === 'loading') return;

    const token = session?.accessToken || getToken();
    if (!token && status === 'unauthenticated') {
      router.replace('/login');
      return;
    }

    // If we have a token (either from session or local storage), load data.
    if (token) loadDashboardData();
  }, [session, status]);

  // On initial mount check if an identification was just saved in another page
  useEffect(() => {
    try {
      const cached = window.localStorage.getItem('identificationSaved');
      if (cached) {
        let detail = null;
        try { detail = JSON.parse(cached); } catch { /* legacy numeric */ }
        const conf = Number(detail?.confidence || 0);
        setStats(prev => ({
          total: prev.total + 1,
          high: prev.high + (conf > 80 ? 1 : 0),
          week: prev.week + 1,
          recent24h: prev.recent24h + 1,
          max: Math.max(prev.max || 0, conf || 0)
        }));
        // If we have server-computed stats from save response, use them instead of optimistic math
        const authoritative = window.localStorage.getItem('identificationSavedStats');
        if (authoritative) {
          try {
            const s = JSON.parse(authoritative);
            if (typeof s.total === 'number') {
              setStats({
                total: s.total,
                high: s.high_confidence || s.high || 0,
                week: s.this_week || s.week || 0,
                recent24h: s.recent_24h || s.recent24h || 0,
                max: s.max_confidence || s.max || 0
              });
            }
          } catch(e) { /* ignore parse */ }
        }
        // Fetch authoritative numbers
        fetchSummary();
        // Clear cached so it doesn't double count future visits
        window.localStorage.removeItem('identificationSaved');
        window.localStorage.removeItem('identificationSavedStats');
      } else {
        // Hydrate from statsCache if present and current stats are zero
        try {
          const cache = window.localStorage.getItem('statsCache');
          if (cache) {
            const sc = JSON.parse(cache);
            if (typeof sc.total === 'number' && stats.total === 0) {
              setStats({
                total: sc.total,
                high: sc.high,
                week: sc.week,
                recent24h: sc.recent24h || sc.recent_24h || 0,
                max: sc.max || sc.max_confidence || 0
              });
            }
          }
        } catch(e){ console.warn('Dashboard: statsCache hydration failed', e); }
      }
    } catch (e) {
      console.warn('Dashboard: mount localStorage check failed', e);
    }
  }, []);
  // Exchange Google OAuth token for backend JWT token
  useEffect(() => {
    if (session?.accessToken && session?.user?.email) {
      const exchangeToken = async () => {
        try {
          console.log('Dashboard Exchange: Starting token exchange for', session.user.email);
          const res = await fetch(`${API_BASE}/auth/oauth-callback`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              googleToken: session.accessToken,
              email: session.user.email,
              name: session.user.name
            })
          });
          console.log('Dashboard Exchange: Response status:', res.status);
          const data = await res.json();
          console.log('Dashboard Exchange: Response:', data);
          if (res.ok && data.token) {
            localStorage.setItem('jwtToken', data.token);
            console.log('Dashboard Exchange: JWT token cached');
            // After obtaining JWT load dashboard data if not loaded yet
            loadDashboardData();
          }
        } catch (err) {
          console.warn('Dashboard Exchange: Error exchanging OAuth token:', err);
        }
      };
      exchangeToken();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.accessToken, session?.user?.email]);

  // Refresh data when page becomes visible (user returns to dashboard)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        console.log('Dashboard: Page became visible, refreshing...');
        loadDashboardData({ background: true });
      }
    };

    const handleFocus = () => {
      console.log('Dashboard: Window focused, refreshing...');
      loadDashboardData({ background: true });
    };

    // Listen for identification saved event from identify page
    const handleIdentificationSaved = (e) => {
      const detail = e?.detail || {};
      const conf = Number(detail.confidence || 0);
      console.log('Dashboard: Identification saved event received, optimistic update...', detail);
      // Optimistic stats update
      setStats(prev => ({
        total: prev.total + 1,
        high: prev.high + (conf > 80 ? 1 : 0),
        week: prev.week + 1,
        recent24h: prev.recent24h + 1,
        max: Math.max(prev.max || 0, conf || 0)
      }));
      // Refresh from server (summary + full list if JWT available)
      fetchSummary();
      loadDashboardData({ background: true });
      // Optimistically prepend the new identification to list
      try {
        setIdentifications(prev => [{
          ai_predicted_breed_name: detail.breed || 'Unknown',
          ai_confidence_score: conf,
          created_at: new Date().toISOString(),
          image_url: detail.image_url || '',
        }, ...(prev || [])]);
      } catch (err) { /* ignore */ }
    };

    // Also refresh periodically while page is visible (reduced frequency)
    const interval = setInterval(() => {
      if (!document.hidden) {
        console.log('Dashboard: Periodic refresh...');
        loadDashboardData({ background: true });
      }
    }, 30000);

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('identificationSaved', handleIdentificationSaved);
    // Cross-tab localStorage propagation fallback
    const handleStorage = (e) => {
      try {
        if (e && e.key === 'identificationSaved' && e.newValue) {
          const detail = JSON.parse(e.newValue);
          console.log('Dashboard: storage event received');
          handleIdentificationSaved({ detail });
        }
      } catch (err) {
        /* ignore */
      }
    };
    window.addEventListener('storage', handleStorage);

    // BroadcastChannel listener as fallback for cases where CustomEvent is missed (cross-tab, race conditions)
    let bc = null;
    try {
      if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
        bc = new BroadcastChannel('identifications');
        bc.onmessage = (msg) => {
          if (msg?.data?.type === 'saved') {
            console.log('Dashboard: BroadcastChannel identification saved message');
            handleIdentificationSaved({ detail: msg.data.detail });
          }
        };
      }
    } catch(e){ console.warn('Dashboard: BroadcastChannel setup failed', e); }

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('identificationSaved', handleIdentificationSaved);
      window.removeEventListener('storage', handleStorage);
      try { bc && bc.close(); } catch(e){}
    };
  }, []);

  async function loadDashboardData(options = {}) {
    const background = options?.background === true;
    if (!background) setLoading(true);
    try {
      setInfo({ username: session?.user?.name || session?.user?.email || 'User' });
      const jwt = (typeof window !== 'undefined') ? localStorage.getItem('jwtToken') : null;
      if (jwt) {
        try {
          const histRes = await fetch(`${API_BASE}/api/identifications?t=${Date.now()}`, {
            headers: { Authorization: `Bearer ${jwt}` },
            cache: 'no-store'
          });
          console.log('Dashboard: identifications status', histRes.status);
          if (histRes.ok) {
            const histData = await histRes.json();
            setIdentifications(histData);
            if (Array.isArray(histData) && histData.length > 0) {
              computeAndSetStats(histData);
            } else {
              await fetchSummary();
            }
          } else {
            console.warn('Dashboard: identifications fetch failed status', histRes.status);
            await fetchSummary();
            await loadPublicIdentifications();
          }
        } catch (e) {
          console.warn('Dashboard: identifications exception', e);
          await fetchSummary();
          await loadPublicIdentifications();
        }
      } else {
        // No backend JWT: go straight to summary + public identifications to avoid 422
        await fetchSummary();
        await loadPublicIdentifications();
      }
    } catch (e) {
      console.warn('Dashboard: load error', e);
    }
    if (!background) setLoading(false);
    setInitialLoadDone(true);
  }

  async function loadPublicIdentifications(){
    try {
      const email = session?.user?.email;
      if (!email) return;
      const res = await fetch(`${API_BASE}/api/identifications/public?email=${encodeURIComponent(email)}&t=${Date.now()}`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          setIdentifications(data);
          computeAndSetStats(data);
        }
      }
    } catch (e) { console.warn('Dashboard: loadPublicIdentifications failed', e); }
  }

  async function fetchSummary(){
    const email = session?.user?.email;
    if (!email) return;
    const ts = Date.now();
    // Primary
    try {
      const primary = await fetch(`${API_BASE}/api/identifications/summary?email=${encodeURIComponent(email)}&t=${ts}`, { cache: 'no-store' });
      if (primary.ok) {
        const data = await primary.json();
        setStats({
          total: data.total,
          high: data.high_confidence,
          week: data.this_week,
          recent24h: data.recent_24h || 0,
          max: data.max_confidence || 0
        });
        localStorage.setItem('statsCache', JSON.stringify({
          total: data.total,
          high: data.high_confidence,
          week: data.this_week,
          recent24h: data.recent_24h || 0,
          max: data.max_confidence || 0
        }));
        return;
      }
    } catch (e) { console.warn('Dashboard: summary primary error', e); }
    // Fallback
    try {
      const fallback = await fetch(`${API_BASE}/api/identifications/stats?email=${encodeURIComponent(email)}&t=${ts}`, { cache: 'no-store' });
      if (fallback.ok) {
        const data = await fallback.json();
        setStats({
          total: data.total,
          high: data.high_confidence,
          week: data.this_week,
          recent24h: data.recent_24h || 0,
          max: data.max_confidence || 0
        });
        localStorage.setItem('statsCache', JSON.stringify({
          total: data.total,
          high: data.high_confidence,
          week: data.this_week,
          recent24h: data.recent_24h || 0,
          max: data.max_confidence || 0
        }));
        return;
      }
    } catch (e) { console.warn('Dashboard: summary fallback error', e); }
    // If both failed, keep previous stats; attempt cache hydrate
    try {
      const cache = localStorage.getItem('statsCache');
      if (cache) {
        const sc = JSON.parse(cache);
        if (typeof sc.total === 'number') setStats({
          total: sc.total,
          high: sc.high,
          week: sc.week,
          recent24h: sc.recent24h || sc.recent_24h || 0,
          max: sc.max || sc.max_confidence || 0
        });
      }
    } catch(e){ /* ignore */ }
  }

  function computeAndSetStats(list){
    if (!Array.isArray(list) || list.length === 0) return;
    try {
      const total = list.length;
      const high = list.filter(i => (i.ai_confidence_score || 0) > 80).length;
      const now = Date.now();
      const weekCutoff = now - 7 * 24 * 60 * 60 * 1000;
      const dayCutoff = now - 24 * 60 * 60 * 1000;
      const week = list.filter(i => new Date(i.created_at).getTime() > weekCutoff).length;
      const recent24h = list.filter(i => new Date(i.created_at).getTime() > dayCutoff).length;
      const max = list.reduce((m,i)=>Math.max(m, i.ai_confidence_score || 0), 0);
      const newStats = { total, high, week, recent24h, max };
      setStats(newStats);
      localStorage.setItem('statsCache', JSON.stringify(newStats));
    } catch(e){ console.warn('Dashboard: compute stats failed', e); }
  }

  function handleLogout(){
    clearToken();
    signOut({ callbackUrl: '/login' });
  }

  async function handleUpload(e) {
    e.preventDefault();
    if (!uploadFile) return;

    setUploading(true);
    const formData = new FormData();
    formData.append('image', uploadFile);

    try {
      const res = await fetch(`${API_BASE}/api/predict`, {
        method: 'POST',
        body: formData
      });
      
      if (res.ok) {
        alert('Image uploaded and analyzed successfully!');
        setUploadFile(null);
        // Add a small delay to ensure backend has processed the data
        await new Promise(resolve => setTimeout(resolve, 500));
        // Force reload of dashboard data
        await loadDashboardData();
      } else {
        alert('Upload failed');
      }
    } catch (err) {
      alert('Error: ' + err.message);
    }
    setUploading(false);
  }

  if (loading && !initialLoadDone) {
    return (
      <div>
        <Header />
        <div style={{ padding: 40, textAlign: 'center' }}>{t('dashboard.loading', 'Loading dashboard...')}</div>
      </div>
    );
  }

  return (
    <div>
      
      <Header />
      <div className="dashboard-container">
        <div className="dashboard-header">
          <div>
            <h1>{t('dashboard.title', 'Field Worker Dashboard')}</h1>
            <p>{t('dashboard.welcome', 'Welcome back')}, {info?.username || 'User'}!</p>
          </div>
          <button onClick={handleLogout} className="btn-logout">{t('dashboard.logout', 'Logout')}</button>
        </div>

        <div className="dashboard-grid">
          <div className="stats-card">
            <div className="stat-icon">📊</div>
            <div className="stat-info">
              <div className="stat-number">{stats.total}</div>
              <div className="stat-label">{t('dashboard.stats.total', 'Total Identifications')}</div>
            </div>
          </div>

          <div className="stats-card">
            <div className="stat-icon">✓</div>
            <div className="stat-info">
              <div className="stat-number">{stats.high}</div>
              <div className="stat-label">{t('dashboard.stats.high_confidence', 'High Confidence')}</div>
            </div>
          </div>

          <div className="stats-card">
            <div className="stat-icon">📆</div>
            <div className="stat-info">
              <div className="stat-number">{stats.week}</div>
              <div className="stat-label">{t('dashboard.stats.this_week', 'This Week')}</div>
            </div>
          </div>
          <div className="stats-card">
            <div className="stat-icon">🕒</div>
            <div className="stat-info">
              <div className="stat-number">{stats.recent24h}</div>
              <div className="stat-label">{t('dashboard.stats.last_24h', 'Last 24h')}</div>
            </div>
          </div>
          <div className="stats-card">
            <div className="stat-icon">🚀</div>
            <div className="stat-info">
              <div className="stat-number">{stats.max}</div>
              <div className="stat-label">{t('dashboard.stats.max_confidence', 'Highest Confidence')}</div>
            </div>
          </div>
        </div>

        <div className="content-sections">
          <div className="upload-section">
            <h2>{t('dashboard.upload.title', 'Upload New Animal')}</h2>
            <form onSubmit={(e) => { e.preventDefault(); router.push('/identify'); }} className="upload-form">
              <div className="file-input-wrapper">
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setUploadFile(e.target.files[0])}
                  id="file-upload"
                />
                <label htmlFor="file-upload" className="file-label">
                  {uploadFile ? uploadFile.name : `📁 ${t('dashboard.upload.choose', 'Choose Image')}`}
                </label>
              </div>
              <button type="submit" className="btn-upload">
                {t('dashboard.upload.button', 'Upload & Identify')}
              </button>
            </form>
            <p className="upload-hint">{t('dashboard.upload.hint', 'Upload clear images for best results')}</p>
          </div>

          <div className="history-section">
            <h2>{t('dashboard.recent.last_two', 'Past Two Identifications')}</h2>
            {lastTwoIdentifications.length > 0 ? (
              <div className="history-list">
                {lastTwoIdentifications.map((item, i) => (
                  <div key={i} className="history-item">
                    <div className="history-image">
                      {item.image_url ? (
                        <img src={item.image_url} alt="Identification" />
                      ) : (
                        <div className="placeholder">🐄</div>
                      )}
                    </div>
                    <div className="history-info">
                      <div className="breed-name">{item.ai_predicted_breed_name || t('dashboard.recent.unknown', 'Unknown')}</div>
                      <div className="confidence">
                        {t('dashboard.recent.confidence', 'Confidence')}: {item.ai_confidence_score ? `${item.ai_confidence_score}%` : 'N/A'}
                      </div>
                      <div className="date">
                        {item.created_at ? new Date(item.created_at).toLocaleDateString() : 'N/A'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="no-data">{t('dashboard.recent.no_data', 'No identifications yet. Upload your first image!')}</p>
            )}
          </div>
        </div>

        <div className="quick-actions">
          <h2>{t('dashboard.quick_actions.title', 'Quick Actions')}</h2>
          <div className="action-grid">
            <button onClick={() => router.push('/identify')} className="action-btn">
              <span className="action-icon">🔍</span>
              <span>{t('dashboard.quick_actions.identify', 'Identify Breed')}</span>
            </button>
            <button onClick={() => router.push('/breeds')} className="action-btn">
              <span className="action-icon">📚</span>
              <span>{t('dashboard.quick_actions.browse', 'Browse Database')}</span>
            </button>
            <button onClick={() => router.push('/history')} className="action-btn">
              <span className="action-icon">📜</span>
              <span>{t('dashboard.quick_actions.history', 'Full History')}</span>
            </button>
            <button onClick={() => router.push('/profile')} className="action-btn">
              <span className="action-icon">👤</span>
              <span>{t('dashboard.quick_actions.profile', 'Profile Settings')}</span>
            </button>
          </div>
        </div>
      </div>

      <style jsx>{`
        .dashboard-container {
          max-width: 1200px;
          margin: 0 auto;
          padding: 20px;
        }
        .dashboard-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 30px;
        }
        .dashboard-header h1 {
          margin: 0 0 8px 0;
          font-size: 32px;
        }
        .dashboard-header p {
          margin: 0;
          color: #666;
        }
        .btn-logout {
          padding: 10px 20px;
          background: #dc3545;
          color: white;
          border: none;
          border-radius: 8px;
          cursor: pointer;
          font-weight: 600;
        }
        .btn-logout:hover {
          background: #c82333;
        }
        .dashboard-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
          gap: 20px;
          margin-bottom: 40px;
        }
        .stats-card {
          background: white;
          padding: 24px;
          border-radius: 12px;
          box-shadow: 0 2px 8px rgba(0,0,0,0.08);
          display: flex;
          align-items: center;
          gap: 20px;
        }
        .stat-icon {
          font-size: 48px;
        }
        .stat-number {
          font-size: 32px;
          font-weight: 700;
          color: #1a1a1a;
        }
        .stat-label {
          font-size: 14px;
          color: #666;
        }
        .content-sections {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 30px;
          margin-bottom: 40px;
        }
        @media (max-width: 968px) {
          .content-sections {
            grid-template-columns: 1fr;
          }
        }
        .upload-section, .history-section {
          background: white;
          padding: 30px;
          border-radius: 12px;
          box-shadow: 0 2px 8px rgba(0,0,0,0.08);
        }
        h2 {
          margin-top: 0;
          margin-bottom: 20px;
          font-size: 22px;
        }
        .upload-form {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }
        .file-input-wrapper input[type="file"] {
          display: none;
        }
        .file-label {
          display: block;
          padding: 12px;
          background: #f5f5f5;
          border: 2px dashed #ddd;
          border-radius: 8px;
          text-align: center;
          cursor: pointer;
          transition: all 0.2s;
        }
        .file-label:hover {
          background: #e8e8e8;
          border-color: #0b74de;
        }
        .btn-upload {
          padding: 12px;
          background: #0b74de;
          color: white;
          border: none;
          border-radius: 8px;
          font-weight: 600;
          cursor: pointer;
        }
        .btn-upload:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }
        .upload-hint {
          margin-top: 8px;
          font-size: 13px;
          color: #666;
        }
        .history-list {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }
        .history-item {
          display: flex;
          gap: 12px;
          padding: 12px;
          background: #f8f8f8;
          border-radius: 8px;
        }
        .history-image {
          width: 80px;
          height: 80px;
          border-radius: 8px;
          overflow: hidden;
          background: #e0e0e0;
          flex-shrink: 0;
        }
        .history-image img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
        .placeholder {
          width: 100%;
          height: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 32px;
        }
        .history-info {
          flex: 1;
        }
        .breed-name {
          font-weight: 600;
          margin-bottom: 4px;
        }
        .confidence {
          font-size: 13px;
          color: #666;
          margin-bottom: 4px;
        }
        .date {
          font-size: 12px;
          color: #999;
        }
        .no-data {
          text-align: center;
          color: #999;
          padding: 40px 20px;
        }
        .quick-actions {
          background: white;
          padding: 30px;
          border-radius: 12px;
          box-shadow: 0 2px 8px rgba(0,0,0,0.08);
        }
        .action-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 16px;
        }
        .action-btn {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 12px;
          padding: 24px;
          background: #f5f5f5;
          border: 2px solid transparent;
          border-radius: 12px;
          cursor: pointer;
          transition: all 0.2s;
          font-size: 15px;
          font-weight: 600;
        }
        .action-btn:hover {
          background: #e8e8e8;
          border-color: #0b74de;
        }
        .action-icon {
          font-size: 32px;
        }
      `}</style>
    </div>
  );
}

export async function getServerSideProps(context) {
  const session = await getServerSession(context.req, context.res, authOptions);
  if (!session) {
    return {
      redirect: {
        destination: '/login',
        permanent: false,
      },
    };
  }
  // Provide the session to the client so SessionProvider is hydrated and
  // useSession() doesn't start unauthenticated on first render.
  return { props: { session } };
}
