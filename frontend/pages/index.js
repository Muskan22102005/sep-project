import { useRouter } from 'next/router';
import { useState, useEffect } from 'react';
import Header from '../components/Header';
import { useTranslation } from '../context/TranslationContext';
import dynamic from 'next/dynamic';

const DynamicBreedMap = dynamic(() => import('../components/DynamicBreedMap'), { ssr: false });

export default function Home() {
  const router = useRouter();
  const { t } = useTranslation();
  const [displayConfidence, setDisplayConfidence] = useState(0);
  const [activeSlide, setActiveSlide] = useState(0); // 0 = icon, 1 = buffalo image

  useEffect(() => {
    let target = 95;
    let current = 0;
    const interval = setInterval(() => {
      current += Math.ceil((target - current) * 0.15);
      if (current >= target) {
        current = target;
        clearInterval(interval);
      }
      setDisplayConfidence(current);
    }, 300);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const slideInterval = setInterval(() => {
      setActiveSlide(prev => (prev === 0 ? 1 : 0));
    }, 6000); // change every 6s
    return () => clearInterval(slideInterval);
  }, []);

  return (
    <div className="page-container">
      <Header />
      
      {/* Hero Section */}
      <section className="hero-section">
        <div className="hero-content">
          <div className="hero-text">
            <h1 className="hero-title">
              <span className="line">IMAGE BASED BREED RECOGNITION</span>
              <span className="line mid">FOR</span>
              <span className="line">CATTLE AND BUFFALOES OF INDIA</span>
            </h1>
            <p className="hero-subtitle">
              Instantly identify cattle breeds, explore their origins, and learn more about India's native livestock heritage.
            </p>
            <div className="hero-buttons">
              <button 
                className="btn-primary"
                onClick={() => router.push('/identify')}
              >
                🔍 Identify Breed
              </button>
              <button 
                className="btn-secondary"
                onClick={() => router.push('/breeds')}
              >
                🐄 Explore Breeds
              </button>
            </div>
          </div>
          <div className="hero-image">
            <div className="hero-mockup">
              <div className="mockup-header">
                <div className="mockup-dots">
                  <span></span>
                  <span></span>
                  <span></span>
                </div>
              </div>
              <div className="mockup-content">
                <div className="mockup-slider">
                  <div className={`mockup-slide ${activeSlide === 0 ? 'active' : ''}`}>
                    <div className="mockup-icon">🐄</div>
                  </div>
                  <div className={`mockup-slide ${activeSlide === 1 ? 'active' : ''}`}>
                    <img src="https://res.cloudinary.com/dvohglwfl/image/upload/v1763360388/Screenshot_2025-11-17_113830_xi0rj5.png" alt="Buffalo scanning" className="slide-image" />
                  </div>
                </div>
                <div className="mockup-text">AI Recognition</div>
                <div className="mockup-bar"></div>
                <div className="mockup-info">
                  <div className="info-item">
                    <span className="info-label">Breed:</span>
                    <span className="info-value">Gir</span>
                  </div>
                  <div className="info-item">
                    <span className="info-label">Confidence:</span>
                    <span className="info-value">{displayConfidence}%</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* About Section */}
      <section className="about-section">
        <div className="container">
          <div className="section-header">
            <h2 className="section-title">About the System</h2>
            <div className="title-underline"></div>
          </div>
          <div className="about-content">
            <p className="about-text">
              The system uses a deep learning CNN model (ResNet50) trained on Indian cattle and buffalo datasets 
              to recognize breeds like Gir, Sahiwal, Tharparkar, and others. It provides breed-specific insights 
              such as origin, milk yield, and physical characteristics — helping farmers, researchers, and students 
              understand India's rich livestock heritage.
            </p>
            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-number">15+</div>
                <div className="stat-label">Indian Breeds</div>
              </div>
              <div className="stat-card">
                <div className="stat-number">95%</div>
                <div className="stat-label">Accuracy Rate</div>
              </div>
              <div className="stat-card">
                <div className="stat-number">10K+</div>
                <div className="stat-label">Identifications</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="features-section">
        <div className="container">
          <div className="section-header">
            <h2 className="section-title">Key Features</h2>
            <div className="title-underline"></div>
          </div>
          <div className="features-grid">
            <div className="feature-card">
              <div className="feature-icon brain">🧠</div>
              <h3 className="feature-title">AI Recognition</h3>
              <p className="feature-text">
                Identify cattle breeds instantly with image upload or camera capture using advanced deep learning technology.
              </p>
            </div>
            <div className="feature-card">
              <div className="feature-icon map">🗺️</div>
              <h3 className="feature-title">Interactive Map</h3>
              <p className="feature-text">
                Explore the geographic origins of Indian breeds on an interactive map showing regional distribution.
              </p>
            </div>
            <div className="feature-card">
              <div className="feature-icon info">🥛</div>
              <h3 className="feature-title">Breed Information</h3>
              <p className="feature-text">
                Learn about milk yield, origin, physical characteristics, and cultural significance of each breed.
              </p>
            </div>
            <div className="feature-card">
              <div className="feature-icon dashboard">📈</div>
              <h3 className="feature-title">Dashboard Insights</h3>
              <p className="feature-text">
                View recognition statistics, performance metrics, and track your identification history.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Preview Section */}
      <section className="preview-section">
        <div className="container">
          <div className="preview-grid">
            <div className="preview-map">
              <div className="map-container-home">
                <DynamicBreedMap
                  breedLocation={{
                    name: 'India',
                    latitude: 20.5937,
                    longitude: 78.9629,
                    origin: 'India'
                  }}
                />
              </div>
            </div>
            <div className="preview-content">
              <h2 className="preview-title">Discover Breed Origins</h2>
              <p className="preview-text">
                See where each breed originates — from the deserts of Rajasthan to the coasts of Andhra Pradesh. 
                Our interactive map helps you understand the geographical distribution and native regions of 
                India's diverse cattle and buffalo breeds.
              </p>
              <ul className="preview-list">
                <li>📍 Regional breed distribution across India</li>
                <li>🌾 Native habitats and climate adaptation</li>
                <li>🏛️ Historical significance and cultural heritage</li>
                <li>🔗 Connected breed families and genetic links</li>
              </ul>
              <button 
                className="btn-explore"
                onClick={() => router.push('/breeds')}
              >
                Explore All Breeds →
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="cta-section">
        <div className="cta-content">
          <h2 className="cta-title">Ready to Identify a Breed?</h2>
          <p className="cta-subtitle">Upload an image or capture a photo to get started</p>
          <button 
            className="btn-cta"
            onClick={() => router.push('/identify')}
          >
            Get Started →
          </button>
        </div>
      </section>

      {/* Footer */}
      <footer className="footer">
        <div className="container">
          <div className="footer-content">
            <div className="footer-left">
              <div className="footer-logo">
                <span className="footer-icon">🐄</span>
                <span className="footer-brand">Cattle & Buffalo Breed Recognition</span>
              </div>
              <p className="footer-copyright">
                © 2025 Cattle & Buffalo Breed Recognition System
              </p>
            </div>
            <div className="footer-right">
              <div className="footer-links">
                <a href="/contact" className="footer-link">Contact</a>
                <a href="#" className="footer-link">Privacy Policy</a>
                <a href="#" className="footer-link">Terms of Service</a>
              </div>
              <div className="footer-social">
                <a href="#" className="social-icon" aria-label="Twitter">🐦</a>
                <a href="#" className="social-icon" aria-label="Facebook">📘</a>
                <a href="#" className="social-icon" aria-label="LinkedIn">💼</a>
              </div>
            </div>
          </div>
        </div>
      </footer>

      <style jsx>{`
        .page-container {
          min-height: 100vh;
          background: #ffffff;
        }

        /* Hero Section */
        .hero-section {
          background: linear-gradient(135deg, #6D28D9 0%, #4F46E5 100%);
          padding: 5rem 2rem;
          position: relative;
          overflow: hidden;
        }

        .hero-section::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 600"><path d="M0,300 Q300,100 600,300 T1200,300 L1200,600 L0,600 Z" fill="rgba(255,255,255,0.05)"/></svg>') no-repeat center bottom;
          background-size: cover;
          opacity: 0.3;
        }

        .hero-content {
          max-width: 1200px;
          margin: 0 auto;
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 4rem;
          align-items: center;
          position: relative;
          z-index: 1;
        }

        .hero-text {
          color: white;
        }

        .hero-title {
          font-size: 2.9rem; /* reduced slightly for long text */
          font-weight: 800;
          line-height: 1.1;
          margin: 0 0 1.5rem 0;
          color: white;
          word-break: break-word;
          text-align: center;
        }
        .hero-title .line { display:block; color: white; }
        .hero-title .mid { margin: 0.75rem 0; color: white; }
        @media (max-width: 900px) {
          .hero-title { font-size: 2.4rem; }
        }
        @media (max-width: 600px) {
          .hero-title { font-size: 2rem; }
        }

        .hero-subtitle {
          font-size: 1.25rem;
          line-height: 1.6;
          margin-bottom: 2.5rem;
          color: rgba(255, 255, 255, 0.9);
        }

        .hero-buttons {
          display: flex;
          gap: 1rem;
          flex-wrap: wrap;
        }

        .btn-primary,
        .btn-secondary {
          padding: 1rem 2rem;
          font-size: 1.125rem;
          font-weight: 600;
          border-radius: 0.75rem;
          border: none;
          cursor: pointer;
          transition: all 0.3s;
          display: inline-flex;
          align-items: center;
          gap: 0.5rem;
        }

        .btn-primary {
          background: white;
          color: #6D28D9;
        }

        .btn-primary:hover {
          transform: translateY(-2px);
          box-shadow: 0 10px 25px rgba(0, 0, 0, 0.2);
        }

        .btn-secondary {
          background: rgba(255, 255, 255, 0.2);
          color: white;
          backdrop-filter: blur(10px);
        }

        .btn-secondary:hover {
          background: rgba(255, 255, 255, 0.3);
          transform: translateY(-2px);
        }

        .hero-image {
          display: flex;
          justify-content: center;
          align-items: center;
        }

        .hero-mockup {
          background: white;
          border-radius: 1rem;
          width: 100%;
          max-width: 400px;
          box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
          overflow: hidden;
        }

        .mockup-header {
          background: #f3f4f6;
          padding: 0.75rem;
          border-bottom: 1px solid #e5e7eb;
        }

        .mockup-dots {
          display: flex;
          gap: 0.5rem;
        }

        .mockup-dots span {
          width: 12px;
          height: 12px;
          border-radius: 50%;
          background: #d1d5db;
        }

        .mockup-content {
          padding: 2rem;
          text-align: center;
        }

        .mockup-slider {
          position: relative;
          height: 120px;
          margin-bottom: 1rem;
          overflow: hidden;
        }
        .mockup-slide {
          position: absolute;
          top:0; left:0; right:0; bottom:0;
          display:flex;
          align-items:center;
          justify-content:center;
          opacity:0;
          transform:translateX(40px);
          transition: opacity 0.8s ease, transform 0.8s ease;
        }
        .mockup-slide.active { opacity:1; transform:translateX(0); }
        .mockup-icon {
          font-size: 4rem;
          animation: float 6s ease-in-out infinite;
          transform-origin: center bottom;
        }
        .slide-image {
          width:100%;
          height:100%;
          object-fit:cover;
          border-radius:0.75rem;
          box-shadow:0 6px 18px rgba(0,0,0,0.2);
        }

        .mockup-text {
          font-size: 1.25rem;
          font-weight: 600;
          color: #1f2937;
          margin-bottom: 1.5rem;
        }

        .mockup-bar {
          position: relative;
          height: 10px;
          background: linear-gradient(90deg,#4F46E5,#6D28D9,#4F46E5);
          background-size: 200% 100%;
          animation: progressMove 4s linear infinite;
          border-radius: 6px;
          margin-bottom: 1.5rem;
          overflow: hidden;
          box-shadow: 0 0 10px rgba(79,70,229,0.5), 0 0 4px rgba(109,40,217,0.4) inset;
        }
        .mockup-bar::after {
          content:'';
          position:absolute;
          top:0; left:-40%;
          width:40%; height:100%;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.85), transparent);
          animation: sweep 2.5s ease-in-out infinite;
        }
        @keyframes progressMove { 0% { background-position:0 0;} 100% { background-position:200% 0;} }
        @keyframes sweep { 0% { left:-40%; } 60% { left:100%; } 100% { left:100%; } }
        @keyframes float { 0% { transform:translateY(0);} 50% { transform:translateY(-8px);} 100% { transform:translateY(0);} }

        .mockup-info {
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
        }

        .info-item {
          display: flex;
          justify-content: space-between;
          padding: 0.75rem;
          background: #f9fafb;
          border-radius: 0.5rem;
        }

        .info-label {
          color: #6b7280;
          font-size: 0.875rem;
        }

        .info-value {
          color: #1f2937;
          font-weight: 600;
        }

        /* About Section */
        .about-section {
          padding: 5rem 2rem;
          background: white;
        }

        .container {
          max-width: 1200px;
          margin: 0 auto;
        }

        .section-header {
          text-align: center;
          margin-bottom: 3rem;
        }

        .section-title {
          font-size: 2.5rem;
          font-weight: 700;
          color: #1f2937;
          margin: 0 0 1rem 0;
        }

        .title-underline {
          width: 80px;
          height: 4px;
          background: linear-gradient(90deg, #6D28D9 0%, #4F46E5 100%);
          margin: 0 auto;
          border-radius: 2px;
        }

        .about-content {
          max-width: 900px;
          margin: 0 auto;
        }

        .about-text {
          font-size: 1.125rem;
          line-height: 1.8;
          color: #4b5563;
          text-align: center;
          margin-bottom: 3rem;
        }

        .stats-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 2rem;
        }

        .stat-card {
          text-align: center;
          padding: 2rem;
          background: linear-gradient(135deg, #f9fafb 0%, #f3f4f6 100%);
          border-radius: 1rem;
          transition: all 0.3s;
        }

        .stat-card:hover {
          transform: translateY(-5px);
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.1);
        }

        .stat-number {
          font-size: 3rem;
          font-weight: 800;
          background: linear-gradient(135deg, #6D28D9 0%, #4F46E5 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
          margin-bottom: 0.5rem;
        }

        .stat-label {
          font-size: 1rem;
          color: #6b7280;
          font-weight: 600;
        }

        /* Features Section */
        .features-section {
          padding: 5rem 2rem;
          background: #f9fafb;
        }

        .features-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
          gap: 2rem;
        }

        .feature-card {
          background: white;
          padding: 2rem;
          border-radius: 1rem;
          box-shadow: 0 4px 16px rgba(0, 0, 0, 0.08);
          transition: all 0.3s;
          text-align: center;
        }

        .feature-card:hover {
          transform: translateY(-8px);
          box-shadow: 0 12px 30px rgba(109, 40, 217, 0.15);
        }

        .feature-icon {
          width: 80px;
          height: 80px;
          margin: 0 auto 1.5rem;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 2.5rem;
        }

        .feature-icon.brain {
          background: linear-gradient(135deg, #fef3c7 0%, #fde68a 100%);
        }

        .feature-icon.map {
          background: linear-gradient(135deg, #dbeafe 0%, #bfdbfe 100%);
        }

        .feature-icon.info {
          background: linear-gradient(135deg, #fce7f3 0%, #fbcfe8 100%);
        }

        .feature-icon.dashboard {
          background: linear-gradient(135deg, #d1fae5 0%, #a7f3d0 100%);
        }

        .feature-title {
          font-size: 1.5rem;
          font-weight: 700;
          color: #1f2937;
          margin: 0 0 1rem 0;
        }

        .feature-text {
          font-size: 1rem;
          line-height: 1.6;
          color: #6b7280;
          margin: 0;
        }

        /* Preview Section */
        .preview-section {
          padding: 5rem 2rem;
          background: white;
        }

        .preview-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 4rem;
          align-items: center;
        }

        .preview-map {
          position: relative;
        }

        .map-container-home {
          height: 450px;
          border-radius: 1rem;
          overflow: hidden;
          box-shadow: 0 10px 40px rgba(0, 0, 0, 0.1);
        }

        .preview-content {
          padding: 0 2rem;
        }

        .preview-title {
          font-size: 2.5rem;
          font-weight: 700;
          color: #1f2937;
          margin: 0 0 1.5rem 0;
        }

        .preview-text {
          font-size: 1.125rem;
          line-height: 1.8;
          color: #4b5563;
          margin-bottom: 2rem;
        }

        .preview-list {
          list-style: none;
          padding: 0;
          margin: 0 0 2rem 0;
        }

        .preview-list li {
          font-size: 1rem;
          color: #4b5563;
          margin-bottom: 1rem;
          padding-left: 2rem;
          position: relative;
        }

        .btn-explore {
          padding: 1rem 2rem;
          font-size: 1.125rem;
          font-weight: 600;
          background: linear-gradient(135deg, #6D28D9 0%, #4F46E5 100%);
          color: white;
          border: none;
          border-radius: 0.75rem;
          cursor: pointer;
          transition: all 0.3s;
        }

        .btn-explore:hover {
          transform: translateY(-2px);
          box-shadow: 0 10px 25px rgba(109, 40, 217, 0.3);
        }

        /* CTA Section */
        .cta-section {
          padding: 5rem 2rem;
          background: linear-gradient(135deg, #6D28D9 0%, #4F46E5 100%);
          position: relative;
          overflow: hidden;
        }

        .cta-section::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: radial-gradient(circle at 20% 50%, rgba(255, 255, 255, 0.1) 0%, transparent 50%),
                      radial-gradient(circle at 80% 50%, rgba(255, 255, 255, 0.1) 0%, transparent 50%);
        }

        .cta-content {
          max-width: 800px;
          margin: 0 auto;
          text-align: center;
          position: relative;
          z-index: 1;
        }

        .cta-title {
          font-size: 3rem;
          font-weight: 800;
          color: white;
          margin: 0 0 1rem 0;
        }

        .cta-subtitle {
          font-size: 1.25rem;
          color: rgba(255, 255, 255, 0.9);
          margin-bottom: 2.5rem;
        }

        .btn-cta {
          padding: 1.25rem 3rem;
          font-size: 1.25rem;
          font-weight: 700;
          background: white;
          color: #6D28D9;
          border: none;
          border-radius: 0.75rem;
          cursor: pointer;
          transition: all 0.3s;
        }

        .btn-cta:hover {
          transform: translateY(-3px);
          box-shadow: 0 15px 40px rgba(0, 0, 0, 0.3);
        }

        /* Footer */
        .footer {
          background: #1f2937;
          padding: 3rem 2rem;
          color: white;
        }

        .footer-content {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 2rem;
        }

        .footer-logo {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          margin-bottom: 1rem;
        }

        .footer-icon {
          font-size: 2rem;
        }

        .footer-brand {
          font-size: 1.125rem;
          font-weight: 600;
        }

        .footer-copyright {
          color: #9ca3af;
          font-size: 0.875rem;
          margin: 0;
        }

        .footer-right {
          display: flex;
          gap: 3rem;
          align-items: center;
        }

        .footer-links {
          display: flex;
          gap: 2rem;
        }

        .footer-link {
          color: #d1d5db;
          text-decoration: none;
          font-size: 0.875rem;
          transition: color 0.2s;
        }

        .footer-link:hover {
          color: white;
        }

        .footer-social {
          display: flex;
          gap: 1rem;
        }

        .social-icon {
          width: 36px;
          height: 36px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: rgba(255, 255, 255, 0.1);
          border-radius: 50%;
          text-decoration: none;
          font-size: 1.125rem;
          transition: all 0.2s;
        }

        .social-icon:hover {
          background: rgba(255, 255, 255, 0.2);
          transform: translateY(-2px);
        }

        /* Responsive Design */
        @media (max-width: 1024px) {
          .hero-content {
            grid-template-columns: 1fr;
            gap: 3rem;
          }

          .hero-title {
            font-size: 2.5rem;
          }

          .preview-grid {
            grid-template-columns: 1fr;
            gap: 3rem;
          }

          .stats-grid {
            grid-template-columns: 1fr;
          }
        }

        @media (max-width: 768px) {
          .hero-section {
            padding: 3rem 1.5rem;
          }

          .hero-title {
            font-size: 2rem;
          }

          .hero-subtitle {
            font-size: 1rem;
          }

          .hero-buttons {
            flex-direction: column;
          }

          .btn-primary,
          .btn-secondary {
            width: 100%;
            justify-content: center;
          }

          .section-title {
            font-size: 2rem;
          }

          .preview-title {
            font-size: 2rem;
          }

          .cta-title {
            font-size: 2rem;
          }

          .footer-content {
            flex-direction: column;
            text-align: center;
          }

          .footer-right {
            flex-direction: column;
            gap: 1.5rem;
          }

          .map-container-home {
            height: 300px;
          }
        }
      `}</style>
    </div>
  );
}
