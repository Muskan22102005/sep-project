/** @type {import('next').NextConfig} */
const nextConfig = {
  // Silence the workspace root inference warning by pinning the root to this folder
  turbopack: {
    root: __dirname,
  },
  images: {
    // Next.js 16: use remotePatterns instead of deprecated images.domains
    remotePatterns: [
      { protocol: 'https', hostname: 'upload.wikimedia.org' },
      { protocol: 'https', hostname: 'via.placeholder.com' },
      // Allow Cloudinary avatars if enabled on the backend
      { protocol: 'https', hostname: 'res.cloudinary.com' },
      // Allow localhost for dev uploads
      { protocol: 'http', hostname: 'localhost' },
      { protocol: 'http', hostname: '127.0.0.1' },
    ],
  },
};

module.exports = nextConfig;
