import { getServerSession } from 'next-auth/next';
import { authOptions } from './auth/[...nextauth]';

export default async function handler(req, res) {
  try {
    const session = await getServerSession(req, res, authOptions);
    return res.status(200).json({
      session: session || null,
      cookies: req.headers.cookie || null,
      now: new Date().toISOString(),
    });
  } catch (err) {
    console.error('debug-session error', err);
    return res.status(500).json({ error: String(err) });
  }
}
