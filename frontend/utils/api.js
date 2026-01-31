// API base URL - prefer NEXT_PUBLIC_API_BASE, fall back to NEXT_PUBLIC_API_URL
// If neither is set, default to 127.0.0.1:5000 which is the local Flask dev server
export const API_BASE = (typeof window !== 'undefined' && window.__API_BASE__)
  || process.env.NEXT_PUBLIC_API_BASE
  || process.env.NEXT_PUBLIC_API_URL
  || 'http://127.0.0.1:5000';

export async function fetchBreeds() {
  const base = API_BASE || '';
  // normalize and ensure no trailing slash
  const baseNorm = base.replace(/\/$/, '');
  const url = baseNorm ? `${baseNorm}/api/breeds` : '/api/breeds';

  // Helpful debug log to surface the exact URL being requested in browser console
  try {
    if (typeof window !== 'undefined') {
      console.debug('fetchBreeds -> requesting', url, '(API_BASE:', baseNorm, ')');
    }

    const response = await fetch(url, { mode: 'cors' });

    if (!response.ok) {
      const txt = await response.text().catch(() => null);
      const errMsg = txt ? `HTTP ${response.status}: ${txt}` : `HTTP ${response.status}`;
      throw new Error(errMsg);
    }

    const data = await response.json();
    return data;
  } catch (error) {
    // Distinguish network errors vs HTTP errors in logs
    if (error instanceof TypeError) {
      console.error('Network error fetching breeds from', url, error);
    } else {
      console.error('Error fetching breeds (HTTP or parse):', error);
    }
    return [];
  }
}

export async function searchBreeds(query = '', region = '') {
  const base = API_BASE || '';
  const baseNorm = base.replace(/\/$/, '');
  
  const params = new URLSearchParams();
  if (query) params.append('q', query);
  if (region) params.append('region', region);
  
  const url = `${baseNorm}/api/breeds/search?${params.toString()}`;

  try {
    const response = await fetch(url, { mode: 'cors' });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return await response.json();
  } catch (error) {
    console.error('Error searching breeds:', error);
    return [];
  }
}

export async function predictBreed(imageFile) {
  const base = API_BASE || '';
  const baseNorm = base.replace(/\/$/, '');
  const url = `${baseNorm}/api/predict`;

  try {
    const formData = new FormData();
    formData.append('image', imageFile);

    const response = await fetch(url, {
      method: 'POST',
      body: formData,
      mode: 'cors',
    });

    if (!response.ok) {
      const txt = await response.text().catch(() => null);
      throw new Error(txt || `HTTP ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error('Error predicting breed:', error);
    throw error;
  }
}

export async function getBreedLocation(breedName) {
  const base = API_BASE || '';
  const baseNorm = base.replace(/\/$/, '');
  const url = `${baseNorm}/api/breeds/location/${encodeURIComponent(breedName)}`;

  try {
    const response = await fetch(url, { mode: 'cors' });
    if (!response.ok) {
      return null;
    }
    return await response.json();
  } catch (error) {
    console.error('Error fetching breed location:', error);
    return null;
  }
}

export async function uploadBreedImage(breedId, imageFile) {
  const base = API_BASE || '';
  const baseNorm = base.replace(/\/$/, '');
  const url = `${baseNorm}/api/breeds/${breedId}/upload`;

  try {
    const formData = new FormData();
    formData.append('image', imageFile);

    const response = await fetch(url, {
      method: 'POST',
      body: formData,
      mode: 'cors',
    });

    if (!response.ok) {
      const txt = await response.text().catch(() => null);
      throw new Error(txt || `HTTP ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error('Error uploading breed image:', error);
    throw error;
  }
}

export async function triggerBreedUpdate(adminToken) {
  const base = API_BASE || '';
  const baseNorm = base.replace(/\/$/, '');
  const url = `${baseNorm}/api/admin/update_breeds?token=${encodeURIComponent(adminToken)}`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      mode: 'cors',
    });

    if (!response.ok) {
      const txt = await response.text().catch(() => null);
      throw new Error(txt || `HTTP ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error('Error triggering breed update:', error);
    throw error;
  }
}

export async function fetchBreedsFromWikipedia() {
  const base = API_BASE || '';
  const baseNorm = base.replace(/\/$/, '');
  const url = `${baseNorm}/api/fetch_breeds`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      mode: 'cors',
    });

    if (!response.ok) {
      const txt = await response.text().catch(() => null);
      throw new Error(txt || `HTTP ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error('Error fetching breeds from Wikipedia:', error);
    throw error;
  }
}

export async function registerUser(username, password) {
  const base = API_BASE || '';
  const baseNorm = base.replace(/\/$/, '');
  const url = `${baseNorm}/api/register`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ username, password }),
      mode: 'cors',
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.msg || `HTTP ${response.status}`);
    }

    return data;
  } catch (error) {
    console.error('Error registering user:', error);
    throw error;
  }
}

export async function loginUser(username, password) {
  const base = API_BASE || '';
  const baseNorm = base.replace(/\/$/, '');
  const url = `${baseNorm}/api/login`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ username, password }),
      mode: 'cors',
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.msg || `HTTP ${response.status}`);
    }

    return data;
  } catch (error) {
    console.error('Error logging in:', error);
    throw error;
  }
}

export async function createIdentification(imageFile, confirmedBreedId, token) {
  const base = API_BASE || '';
  const baseNorm = base.replace(/\/$/, '');
  const url = `${baseNorm}/api/identifications`;

  try {
    const formData = new FormData();
    formData.append('image', imageFile);
    formData.append('confirmed_breed_id', confirmedBreedId);

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
      },
      body: formData,
      mode: 'cors',
    });

    if (!response.ok) {
      const txt = await response.text().catch(() => null);
      throw new Error(txt || `HTTP ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error('Error creating identification:', error);
    throw error;
  }
}
