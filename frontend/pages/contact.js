import { useState } from 'react';
import Header from '../components/Header';
import { useTranslation } from '../context/TranslationContext';
import { API_BASE } from '../utils/api';

export default function ContactPage() {
  const { t } = useTranslation();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subject: '',
    message: ''
  });
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  function handleChange(e) {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success !== false) {
        setSubmitted(true);
        setFormData({ name: '', email: '', subject: '', message: '' });
      } else {
        alert(data.error || data.message || 'Failed to send message');
      }
    } catch (err) {
      alert('Error sending message: ' + err.message);
    }
    setLoading(false);
  }

  return (
    <div>
      <Header />
      <div className="container">
        <div className="hero-section">
          <h1>Contact & Help Center</h1>
          <p>We're here to help! Get in touch with us or find answers to common questions.</p>
        </div>

        <div className="content-grid">
          <div className="contact-section">
            <h2>Get in Touch</h2>
            {submitted ? (
              <div className="success-message">
                <div className="icon">✓</div>
                <h3>Thank you for contacting us!</h3>
                <p>We've received your message and will get back to you soon.</p>
                <button onClick={() => setSubmitted(false)} className="btn-primary">
                  Send Another Message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="contact-form">
                <div className="form-group">
                  <label>Name *</label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    required
                    placeholder="Your full name"
                  />
                </div>

                <div className="form-group">
                  <label>Email *</label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    required
                    placeholder="your.email@example.com"
                  />
                </div>

                <div className="form-group">
                  <label>Subject *</label>
                  <select name="subject" value={formData.subject} onChange={handleChange} required>
                    <option value="">Select a subject</option>
                    <option value="general">General Inquiry</option>
                    <option value="technical">Technical Support</option>
                    <option value="feedback">Feedback</option>
                    <option value="breed-info">Breed Information</option>
                    <option value="partnership">Partnership Inquiry</option>
                  </select>
                </div>

                <div className="form-group">
                  <label>Message *</label>
                  <textarea
                    name="message"
                    value={formData.message}
                    onChange={handleChange}
                    required
                    rows="6"
                    placeholder="Tell us how we can help you..."
                  />
                </div>

                <button type="submit" className="btn-primary" disabled={loading}>
                  {loading ? 'Sending...' : 'Send Message'}
                </button>
              </form>
            )}

            <div className="contact-info">
              <h3>Other Ways to Reach Us</h3>
              <div className="info-item">
                <span className="icon">📧</span>
                <div>
                  <strong>Email</strong>
                  <p>support@cattlebreedid.com</p>
                </div>
              </div>
              <div className="info-item">
                <span className="icon">📞</span>
                <div>
                  <strong>Phone</strong>
                  <p>+91 XXX XXX XXXX</p>
                </div>
              </div>
              <div className="info-item">
                <span className="icon">📍</span>
                <div>
                  <strong>Address</strong>
                  <p>Agricultural Research Center<br/>New Delhi, India</p>
                </div>
              </div>
            </div>
          </div>

          <div className="faq-section">
            <h2>Frequently Asked Questions</h2>
            
            <div className="faq-item">
              <h3>How accurate is the breed identification?</h3>
              <p>Our AI model has been trained on thousands of images and achieves over 90% accuracy for common Indian cattle and buffalo breeds. However, accuracy may vary depending on image quality and breed variations.</p>
            </div>

            <div className="faq-item">
              <h3>Which breeds can the system identify?</h3>
              <p>We currently support 12+ major Indian cattle and buffalo breeds including Gir, Sahiwal, Red Sindhi, Murrah, and many more. We're constantly adding new breeds to our database.</p>
            </div>

            <div className="faq-item">
              <h3>Do I need an account to use the identification feature?</h3>
              <p>No, you can use the basic identification feature without creating an account. However, registered users get access to history tracking, advanced features, and the FLW dashboard.</p>
            </div>

            <div className="faq-item">
              <h3>How do I get the best results?</h3>
              <p>For best results:
                <ul>
                  <li>Take clear, well-lit photos</li>
                  <li>Capture the full body of the animal</li>
                  <li>Avoid blurry or dark images</li>
                  <li>Try to include distinctive features</li>
                </ul>
              </p>
            </div>

            <div className="faq-item">
              <h3>Is my data secure?</h3>
              <p>Yes, we take data security seriously. All uploaded images and personal information are encrypted and stored securely. We never share your data with third parties without your consent.</p>
            </div>

            <div className="faq-item">
              <h3>Can I contribute breed data?</h3>
              <p>Absolutely! We welcome contributions from farmers, veterinarians, and breed experts. Contact us to learn how you can help improve our database.</p>
            </div>

            <div className="faq-item">
              <h3>Is there a mobile app available?</h3>
              <p>Currently, we offer a mobile-responsive web application. A dedicated mobile app for iOS and Android is planned for future release.</p>
            </div>

            <div className="faq-item">
              <h3>How can I report an error?</h3>
              <p>If you find an incorrect identification or breed information, please use the contact form above or email us directly. Your feedback helps us improve the system.</p>
            </div>
          </div>
        </div>
      </div>

      <style jsx>{`
        .container {
          max-width: 1200px;
          margin: 0 auto;
          padding: 20px;
        }
        .hero-section {
          text-align: center;
          padding: 60px 20px;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          border-radius: 16px;
          color: white;
          margin-bottom: 40px;
        }
        .hero-section h1 {
          margin: 0 0 16px 0;
          font-size: 42px;
        }
        .hero-section p {
          font-size: 18px;
          opacity: 0.95;
        }
        .content-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 40px;
          margin-bottom: 40px;
        }
        @media (max-width: 968px) {
          .content-grid {
            grid-template-columns: 1fr;
          }
        }
        .contact-section, .faq-section {
          background: white;
          padding: 30px;
          border-radius: 12px;
          box-shadow: 0 2px 12px rgba(0,0,0,0.08);
        }
        h2 {
          margin-top: 0;
          margin-bottom: 24px;
          font-size: 28px;
          color: #1a1a1a;
        }
        .contact-form {
          margin-bottom: 40px;
        }
        .form-group {
          margin-bottom: 20px;
        }
        label {
          display: block;
          margin-bottom: 8px;
          font-weight: 600;
          color: #333;
          font-size: 14px;
        }
        input, select, textarea {
          width: 100%;
          padding: 12px;
          border: 1px solid #ddd;
          border-radius: 8px;
          font-size: 14px;
          font-family: inherit;
        }
        input:focus, select:focus, textarea:focus {
          outline: none;
          border-color: #667eea;
          box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.1);
        }
        textarea {
          resize: vertical;
        }
        .btn-primary {
          width: 100%;
          padding: 14px 24px;
          background: #667eea;
          color: white;
          border: none;
          border-radius: 8px;
          font-size: 16px;
          font-weight: 600;
          cursor: pointer;
          transition: background 0.2s;
        }
        .btn-primary:hover:not(:disabled) {
          background: #5568d3;
        }
        .btn-primary:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }
        .success-message {
          text-align: center;
          padding: 40px 20px;
        }
        .success-message .icon {
          width: 80px;
          height: 80px;
          background: #4caf50;
          color: white;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 48px;
          margin: 0 auto 24px;
        }
        .success-message h3 {
          margin-bottom: 12px;
          color: #1a1a1a;
        }
        .success-message p {
          color: #666;
          margin-bottom: 24px;
        }
        .contact-info {
          margin-top: 40px;
          padding-top: 30px;
          border-top: 2px solid #f0f0f0;
        }
        .contact-info h3 {
          margin-bottom: 20px;
          font-size: 20px;
        }
        .info-item {
          display: flex;
          gap: 16px;
          margin-bottom: 20px;
        }
        .info-item .icon {
          font-size: 24px;
          width: 40px;
          height: 40px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: #f5f5f5;
          border-radius: 8px;
        }
        .info-item strong {
          display: block;
          margin-bottom: 4px;
          color: #1a1a1a;
        }
        .info-item p {
          margin: 0;
          color: #666;
          font-size: 14px;
        }
        .faq-item {
          margin-bottom: 28px;
          padding-bottom: 28px;
          border-bottom: 1px solid #f0f0f0;
        }
        .faq-item:last-child {
          border-bottom: none;
        }
        .faq-item h3 {
          font-size: 18px;
          margin-bottom: 12px;
          color: #1a1a1a;
        }
        .faq-item p {
          color: #555;
          line-height: 1.6;
          margin: 0;
        }
        .faq-item ul {
          margin: 12px 0 0 20px;
          color: #555;
        }
        .faq-item li {
          margin-bottom: 8px;
        }
      `}</style>
    </div>
  );
}
