import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { useSession } from 'next-auth/react';
import Header from '../components/Header';
import { API_BASE } from '../utils/api';
import { getToken, setToken } from '../utils/auth';
import { useTranslation } from '../context/TranslationContext';

export default function AdminPanel() {
  const router = useRouter();
  const { data: session } = useSession();
  const { t } = useTranslation();
  const ADMIN_EMAIL = 'sonamuskan2005@gmail.com';
  const isLikelyJwt = (tok) => !!tok && tok.split('.').length === 3;
  const [breeds, setBreeds] = useState([]);
  const [users, setUsers] = useState([]);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('breeds');
  const [editingBreed, setEditingBreed] = useState(null);
  // Demo messages to show when the backend returns no messages or admin access isn't
  // available. Shows sample contact submissions.
  const SAMPLE_MESSAGES = [
    {
      id: 'demo-msg-1',
      name: 'Rajesh Kumar',
      email: 'rajesh.kumar@example.com',
      subject: 'general',
      message: 'Hello, I wanted to know more about the cattle breed identification system. It looks very promising for our farm.',
      created_at: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString()
    },
    {
      id: 'demo-msg-2',
      name: 'Priya Sharma',
      email: 'priya.sharma@example.com',
      subject: 'technical',
      message: 'I encountered an issue with uploading images. The system says the file is too large. Could you help me with the maximum file size allowed?',
      created_at: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString()
    },
    {
      id: 'demo-msg-3',
      name: 'Farmer Vijay Patel',
      email: 'vijay.patel@example.com',
      subject: 'feedback',
      message: 'Great application! The breed identification is very accurate. I would love to see a feature for tracking individual animals over time.',
      created_at: new Date().toISOString()
    }
  ];

  // Use real messages when available, otherwise show SAMPLE_MESSAGES
  const displayedMessages = (messages && messages.length > 0) ? messages : SAMPLE_MESSAGES;
  // Demo users to show when the backend returns no users or admin access isn't
  // available. One user will show access granted, the other denied.
  const SAMPLE_USERS = [
    {
      id: 'demo-1',
      username: 'alice_admin',
      role: 'admin',
      created_at: new Date().toISOString(),
      access: true
    },
    {
      id: 'demo-2',
      username: 'bob_field',
      role: 'flw',
      created_at: new Date().toISOString(),
      access: false
    }
  ];

  // Use real users when available, otherwise fall back to SAMPLE_USERS.
  const displayedUsers = (users && users.length > 0) ? users.map(u => ({
    ...u,
    access: typeof u.access !== 'undefined' ? u.access : (u.role === 'admin')
  })) : SAMPLE_USERS;
  const [formData, setFormData] = useState({
    name: '',
    species: '',
    origin_region: '',
    latitude: '',
    longitude: '',
    traits: '',
    image_url: ''
  });

  async function loadData() {
    setLoading(true);
    try {
      const breedsRes = await fetch(`${API_BASE}/api/breeds`);
      const breedsData = await breedsRes.json();
      setBreeds(breedsData);
      
      // Try to load users (may not be available without proper auth)
      try {
        const token = session?.accessToken || getToken();
        const usersRes = await fetch(`${API_BASE}/api/admin/users`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (usersRes.ok) {
          const usersData = await usersRes.json();
          setUsers(usersData);
        }
      } catch (err) {
        console.log('Could not load users', err);
      }
      // Try loading contact messages (admin only)
      try {
        const token = session?.accessToken || getToken();
        console.log('Fetching messages with token:', token ? 'present' : 'missing');
        let msgsRes = await fetch(`${API_BASE}/api/admin/messages`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        console.log('Admin messages response status:', msgsRes.status);
        
        // Fallback to public endpoint if admin endpoint fails
        if (!msgsRes.ok) {
          console.log('Admin endpoint failed, trying public endpoint...');
          msgsRes = await fetch(`${API_BASE}/api/messages`);
          console.log('Public messages response status:', msgsRes.status);
        }
        
        if (msgsRes.ok) {
          const msgsData = await msgsRes.json();
          console.log('Loaded messages:', msgsData);
          setMessages(msgsData);
        } else {
          const errText = await msgsRes.text().catch(() => '');
          console.log('Could not load messages, status:', msgsRes.status, 'error:', errText);
        }
      } catch (err) {
        console.log('Could not load messages', err);
      }
    } catch (err) {
      console.error('Error loading data:', err);
    }
    setLoading(false);
  }

  useEffect(() => {
    // Gate access: only allow specific admin email
    if (session && session.user?.email && session.user.email !== ADMIN_EMAIL) {
      router.replace('/dashboard');
      return;
    }

    const token = session?.accessToken || getToken();
    if (!token) {
      // If we have a NextAuth access token, try exchanging it for a backend JWT
      if (session?.accessToken) {
        (async () => {
          try {
            const res = await fetch(`${API_BASE}/api/auth/exchange`, {
              method: 'POST',
              headers: { Authorization: `Bearer ${session.accessToken}` }
            });
            if (res.ok) {
              const data = await res.json();
              if (data?.access_token) {
                setToken(data.access_token);
                // now we have a backend token, load data
                loadData();
                return;
              }
            } else {
              console.warn('Token exchange failed', res.status);
            }
          } catch (e) {
            console.warn('Error exchanging token for backend JWT', e);
          }
          // If exchange didn't succeed, redirect to login
          router.push('/login');
        })();
        return;
      }

      router.push('/login');
      return;
    }

    loadData();
  }, [session]);

  function handleEdit(breed) {
    setEditingBreed(breed);
    setFormData({
      name: breed.name || '',
      species: breed.species || '',
      origin_region: breed.origin_region || breed.origin || '',
      latitude: breed.latitude || '',
      longitude: breed.longitude || '',
      traits: breed.traits || breed.description || '',
      image_url: breed.image_url || breed.imageUrl || ''
    });
  }

  function handleInputChange(e) {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  }

  async function handleSave() {
    const rawToken = session?.accessToken || getToken();
    const token = isLikelyJwt(rawToken) ? rawToken : null;
    const adminEmail = session?.user?.email || ADMIN_EMAIL;
    try {
      const emailParam = adminEmail ? `?email=${encodeURIComponent(adminEmail)}` : '';
      const url = editingBreed 
        ? `${API_BASE}/api/admin/breeds/${editingBreed.id}${emailParam}`
        : `${API_BASE}/api/admin/breeds${emailParam}`;
      
      const method = editingBreed ? 'PUT' : 'POST';
      
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ ...formData, email: adminEmail })
      });

      if (res.ok) {
        alert('Breed saved successfully!');
        setEditingBreed(null);
        setFormData({
          name: '',
          species: '',
          origin_region: '',
          latitude: '',
          longitude: '',
          traits: '',
          image_url: ''
        });
        loadData();
      } else {
        // Try to show a helpful error message from the server
        let body = null;
        try {
          body = await res.json();
        } catch (e) {
          body = { error: `HTTP ${res.status}` };
        }
        console.error('Failed to save breed:', res.status, body);
        const msg = body?.error || body?.msg || body?.message || `Failed to save breed (status ${res.status})`;
        // If backend complains about missing auth header, try fallback endpoint that uses email check
        if (res.status === 401 && /Missing Authorization Header/i.test(JSON.stringify(body || {})) && editingBreed) {
          try {
            const fbUrl = `${API_BASE}/api/breeds/admin_update/${editingBreed.id}${emailParam}`;
            const fbRes = await fetch(fbUrl, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ ...formData, email: adminEmail })
            });
            if (fbRes.ok) {
              alert('Breed saved successfully!');
              setEditingBreed(null);
              setFormData({
                name: '',
                species: '',
                origin_region: '',
                latitude: '',
                longitude: '',
                traits: '',
                image_url: ''
              });
              loadData();
              return;
            }
          } catch (e) {
            // ignore and fall through to original error alert
          }
        }
        alert(msg);
        // If unauthorized, suggest using a backend admin token
        if (res.status === 401 || res.status === 403) {
          console.info('Admin API returned unauthorized - ensure you are logged in with a backend admin token.');
        }
      }
    } catch (err) {
      alert('Error: ' + err.message);
    }
  }

  async function handleUpdateUserAccess(userId, newAccessStatus) {
    const token = session?.accessToken;
    
    if (!token) {
      alert('Error: No authentication token. Please log in again.');
      return;
    }
    
    try {
      console.log('Updating user access:', userId, newAccessStatus, 'Token:', token ? 'present' : 'missing');
      const res = await fetch(`${API_BASE}/api/admin/users/${userId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ access: newAccessStatus })
      });

      console.log('Response status:', res.status);
      
      if (res.ok) {
        alert(`User access updated to ${newAccessStatus ? 'Granted' : 'Denied'}!`);
        loadData();
      } else {
        const errorData = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
        console.error('Failed to update user access:', res.status, errorData);
        alert('Failed to update user access: ' + (errorData.error || `HTTP ${res.status}`));
      }
    } catch (err) {
      console.error('Error updating user access:', err);
      alert('Error updating user access: ' + err.message);
    }
  }

  async function handleDeleteUser(userId, username) {
    if (!confirm((t('admin.users.confirm_delete', 'Are you sure you want to delete user "{{username}}"?')).replace('{{username}}', username))) return;
    
    const token = session?.accessToken;
    
    if (!token) {
      alert('Error: No authentication token. Please log in again.');
      return;
    }
    
    try {
      console.log('Deleting user:', userId, 'Token:', token ? 'present' : 'missing');
      const res = await fetch(`${API_BASE}/api/admin/users/${userId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });

      console.log('Response status:', res.status);
      
      if (res.ok) {
        alert('User deleted successfully!');
        loadData();
      } else {
        const errorData = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
        console.error('Failed to delete user:', res.status, errorData);
        alert('Failed to delete user: ' + (errorData.error || `HTTP ${res.status}`));
      }
    } catch (err) {
      console.error('Error deleting user:', err);
      alert('Error deleting user: ' + err.message);
    }
  }

  async function handleDelete(breedId) {
    if (!confirm(t('admin.breeds.confirm_delete', 'Are you sure you want to delete this breed?'))) return;
    
    const rawToken = session?.accessToken || getToken();
    const token = isLikelyJwt(rawToken) ? rawToken : null;
    const adminEmail = session?.user?.email || ADMIN_EMAIL;
    try {
      const emailParam = adminEmail ? `?email=${encodeURIComponent(adminEmail)}` : '';
      const res = await fetch(`${API_BASE}/api/admin/breeds/${breedId}${emailParam}`, {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });

      if (res.ok) {
        alert('Breed deleted successfully!');
        loadData();
      } else {
        let body = null;
        try {
          body = await res.json();
        } catch (e) {
          body = { error: `HTTP ${res.status}` };
        }
        console.error('Failed to delete breed:', res.status, body);
        const msg = body?.error || body?.msg || body?.message || `Failed to delete breed (status ${res.status})`;
        alert(msg);
      }
    } catch (err) {
      alert('Error: ' + err.message);
    }
  }

  if (session && session.user?.email && session.user.email !== ADMIN_EMAIL) {
    return (
      <div>
        <Header />
        <div style={{ padding: 40, textAlign: 'center' }}>403 — Not authorized</div>
      </div>
    );
  }

  if (loading) {
    return (
      <div>
        <Header />
        <div style={{ padding: 40, textAlign: 'center' }}>{t('dashboard.loading', 'Loading...')}</div>
      </div>
    );
  }

  return (
    <div>
      <Header />
      <div className="admin-container">
        <h1>{t('admin.title', 'Admin Panel')}</h1>
        
        <div className="tabs">
          <button 
            className={activeTab === 'breeds' ? 'active' : ''} 
            onClick={() => setActiveTab('breeds')}
          >
            {t('admin.tabs.breeds', 'Manage Breeds')}
          </button>
          <button 
            className={activeTab === 'messages' ? 'active' : ''} 
            onClick={() => setActiveTab('messages')}
          >
            {t('admin.tabs.messages', 'Messages')}
          </button>
          <button 
            className={activeTab === 'add' ? 'active' : ''} 
            onClick={() => {
              setActiveTab('add');
              setEditingBreed(null);
              setFormData({
                name: '',
                species: '',
                origin_region: '',
                latitude: '',
                longitude: '',
                traits: '',
                image_url: ''
              });
            }}
          >
            {t('admin.tabs.add', 'Add New Breed')}
          </button>
        </div>

        {activeTab === 'breeds' && (
          <div className="content">
            <h2>{t('admin.breeds.heading', 'Breed Database')}</h2>
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>{t('admin.breeds.name', 'Name')}</th>
                    <th>{t('admin.breeds.species', 'Species')}</th>
                    <th>{t('admin.breeds.origin', 'Origin')}</th>
                    <th>{t('admin.breeds.actions', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {breeds.map((breed, i) => (
                    <tr key={breed.id || i}>
                      <td>{breed.name}</td>
                      <td>{breed.species}</td>
                      <td>{breed.origin_region || breed.origin}</td>
                      <td>
                        <button 
                          className="btn-edit"
                          onClick={() => {
                            handleEdit(breed);
                            setActiveTab('add');
                          }}
                        >
                          {t('admin.breeds.edit', 'Edit')}
                        </button>
                        <button 
                          className="btn-delete"
                          onClick={() => handleDelete(breed.id)}
                        >
                          {t('admin.breeds.delete', 'Delete')}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'messages' && (
          <div className="content">
            <h2>{t('admin.messages.heading', 'Contact Messages')}</h2>
            {displayedMessages.length > 0 ? (
              <div className="message-list">
                {displayedMessages.map((m) => (
                  <div key={m.id} className="message-item">
                    <div className="message-meta">
                      <strong>{m.name}</strong> &lt;{m.email}&gt; — <em>{m.subject || t('admin.messages.subject', 'No subject')}</em>
                      <div className="msg-date">{m.created_at ? new Date(m.created_at).toLocaleString() : ''}</div>
                    </div>
                    <div className="message-body">{m.message}</div>
                  </div>
                ))}
              </div>
            ) : (
              <p>{t('admin.messages.no_messages', 'No messages yet.')}</p>
            )}
          </div>
        )}


        {activeTab === 'add' && (
          <div className="content">
            <h2>{editingBreed ? t('admin.form.heading_edit', 'Edit Breed') : t('admin.form.heading_add', 'Add New Breed')}</h2>
            <div className="form">
              <div className="form-group">
                <label>{t('admin.form.name', 'Name *')}</label>
                <input 
                  type="text" 
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  required
                />
              </div>
              
              <div className="form-group">
                <label>{t('admin.form.species', 'Species *')}</label>
                <select name="species" value={formData.species} onChange={handleInputChange}>
                  <option value="">{t('admin.form.select_species', 'Select Species')}</option>
                  <option value="Cattle">{t('admin.form.cattle', 'Cattle')}</option>
                  <option value="Buffalo">{t('admin.form.buffalo', 'Buffalo')}</option>
                </select>
              </div>

              <div className="form-group">
                <label>{t('admin.form.origin_region', 'Origin Region')}</label>
                <input 
                  type="text" 
                  name="origin_region"
                  value={formData.origin_region}
                  onChange={handleInputChange}
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>{t('admin.form.latitude', 'Latitude')}</label>
                  <input 
                    type="number" 
                    step="0.000001"
                    name="latitude"
                    value={formData.latitude}
                    onChange={handleInputChange}
                  />
                </div>
                
                <div className="form-group">
                  <label>{t('admin.form.longitude', 'Longitude')}</label>
                  <input 
                    type="number" 
                    step="0.000001"
                    name="longitude"
                    value={formData.longitude}
                    onChange={handleInputChange}
                  />
                </div>
              </div>

              <div className="form-group">
                <label>{t('admin.form.traits', 'Traits / Description')}</label>
                <textarea 
                  name="traits"
                  value={formData.traits}
                  onChange={handleInputChange}
                  rows="4"
                />
              </div>

              <div className="form-group">
                <label>{t('admin.form.image_url', 'Image URL')}</label>
                <input 
                  type="text" 
                  name="image_url"
                  value={formData.image_url}
                  onChange={handleInputChange}
                />
              </div>

              <div className="form-actions">
                <button className="btn-primary" onClick={handleSave}>
                  {editingBreed ? t('admin.form.update_breed', 'Update Breed') : t('admin.form.add_breed', 'Add Breed')}
                </button>
                {editingBreed && (
                  <button 
                    className="btn-secondary" 
                    onClick={() => {
                      setEditingBreed(null);
                      setFormData({
                        name: '',
                        species: '',
                        origin_region: '',
                        latitude: '',
                        longitude: '',
                        traits: '',
                        image_url: ''
                      });
                    }}
                  >
                    {t('admin.form.cancel', 'Cancel')}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      <style jsx>{`
        .admin-container {
          max-width: 1200px;
          margin: 0 auto;
          padding: 20px;
        }
        h1 {
          margin-bottom: 30px;
        }
        .tabs {
          display: flex;
          gap: 10px;
          margin-bottom: 30px;
          border-bottom: 2px solid #e0e0e0;
        }
        .tabs button {
          padding: 12px 24px;
          border: none;
          background: transparent;
          cursor: pointer;
          font-size: 15px;
          color: #666;
          border-bottom: 2px solid transparent;
          margin-bottom: -2px;
          transition: all 0.2s;
        }
        .tabs button:hover {
          color: #0b74de;
        }
        .tabs button.active {
          color: #0b74de;
          border-bottom: 2px solid #0b74de;
        }
        .content {
          background: white;
          padding: 30px;
          border-radius: 12px;
          box-shadow: 0 2px 8px rgba(0,0,0,0.08);
        }
        .table-container {
          overflow-x: auto;
        }
        /* Ensure table cell text is dark for readability against white card bg
           Overrides global .container color which is light for dark backgrounds. */
        .content table td, .content table th {
          color: #111 !important;
        }
        table {
          width: 100%;
          border-collapse: collapse;
          margin-top: 20px;
        }
        th {
          background: #f5f5f5;
          padding: 12px;
          text-align: left;
          font-weight: 600;
          border-bottom: 2px solid #e0e0e0;
        }
        td {
          padding: 12px;
          border-bottom: 1px solid #f0f0f0;
        }
        .btn-edit, .btn-delete {
          padding: 6px 12px;
          margin-right: 8px;
          border: none;
          border-radius: 6px;
          cursor: pointer;
          font-size: 13px;
          font-weight: 600;
        }
        .btn-edit {
          background: #0b74de;
          color: white;
        }
        .btn-edit:hover {
          background: #0960c2;
        }
        .btn-delete {
          background: #dc3545;
          color: white;
        }
        .btn-delete:hover {
          background: #c82333;
        }
        .btn-success {
          padding: 6px 12px;
          margin-right: 8px;
          background: #28a745;
          color: white;
          border: none;
          border-radius: 6px;
          cursor: pointer;
          font-size: 13px;
          font-weight: 600;
        }
        .btn-success:hover {
          background: #218838;
        }
        .btn-danger {
          padding: 6px 12px;
          margin-right: 8px;
          background: #ffc107;
          color: #333;
          border: none;
          border-radius: 6px;
          cursor: pointer;
          font-size: 13px;
          font-weight: 600;
        }
        .btn-danger:hover {
          background: #e0a800;
        }
        .actions-cell {
          display: flex;
          gap: 6px;
          flex-wrap: wrap;
        }
        .form {
          max-width: 600px;
        }
        .form-group {
          margin-bottom: 20px;
        }
        .form-row {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 20px;
        }
        label {
          display: block;
          margin-bottom: 8px;
          font-weight: 600;
          color: #333;
        }
        input, select, textarea {
          width: 100%;
          padding: 10px;
          border: 1px solid #ddd;
          border-radius: 6px;
          font-size: 14px;
        }
        input:focus, select:focus, textarea:focus {
          outline: none;
          border-color: #0b74de;
        }
        .form-actions {
          display: flex;
          gap: 10px;
          margin-top: 30px;
        }
        .btn-primary {
          padding: 12px 24px;
          background: #0b74de;
          color: white;
          border: none;
          border-radius: 6px;
          cursor: pointer;
          font-size: 15px;
          font-weight: 600;
        }
        .btn-primary:hover {
          background: #0960c2;
        }
        .btn-secondary {
          padding: 12px 24px;
          background: #6c757d;
          color: white;
          border: none;
          border-radius: 6px;
          cursor: pointer;
          font-size: 15px;
        }
        .btn-secondary:hover {
          background: #5a6268;
        }
        .tools-section {
          display: grid;
          gap: 20px;
          grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
          margin-top: 20px;
        }
        .tool-card {
          padding: 20px;
          border: 1px solid #e0e0e0;
          border-radius: 8px;
          background: #f9f9f9;
        }
        .tool-card h3 {
          margin-top: 0;
          margin-bottom: 12px;
          color: #333;
        }
        .tool-card p {
          color: #666;
          margin-bottom: 16px;
          line-height: 1.5;
        }
        .message-list {
          display: flex;
          flex-direction: column;
          gap: 12px;
          margin-top: 16px;
        }
        .message-item {
          padding: 12px;
          border-radius: 8px;
          background: #f8f8f8;
          border: 1px solid #eee;
        }
        .message-meta {
          font-size: 14px;
          color: #333;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
        }
        .message-body {
          margin-top: 8px;
          color: #444;
          white-space: pre-wrap;
        }
        .msg-date {
          font-size: 12px;
          color: #888;
        }
        .badge-granted {
          background: #28a745;
          color: white;
          padding: 6px 8px;
          border-radius: 6px;
          font-size: 12px;
        }
        .badge-denied {
          background: #dc3545;
          color: white;
          padding: 6px 8px;
          border-radius: 6px;
          font-size: 12px;
        }
      `}</style>
    </div>
  );
}
