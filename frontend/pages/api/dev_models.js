// Dev-only proxy endpoint to test frontend->backend connectivity.
// Remove this file before production use.
export default async function handler(req, res) {
  try {
    const backendUrl = process.env.BACKEND_URL || 'http://127.0.0.1:5000';
    const r = await fetch(`${backendUrl}/api/models`);
    if (!r.ok) return res.status(502).json({ error: 'Bad response from backend', status: r.status });
    const data = await r.json();
    return res.status(200).json(data);
  } catch (err) {
    console.error('dev_models proxy error', err);
    return res.status(500).json({ error: 'Proxy error', message: String(err) });
  }
}
