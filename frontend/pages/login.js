import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { signIn } from 'next-auth/react';
import { useTranslation } from '../context/TranslationContext';

// Simple login page with only Google OAuth
export default function Login() {
  const [error, setError] = useState('');
  const [providers, setProviders] = useState(null);
  const router = useRouter();
  const { t } = useTranslation();

  // Fetch available NextAuth providers
  useEffect(() => {
    fetch('/api/auth/providers')
      .then(r => r.json())
      .then(setProviders)
      .catch(() => setProviders({}));
  }, []);

  // Check for error in URL params (from OAuth callback) and show friendly messages
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const errorParam = urlParams.get('error');
    if (errorParam) {
      // Map common NextAuth/Google OAuth errors to helpful suggestions
      const friendly = {
        OAuthCallback: t('login.errors.oauth_callback'),
        OAuthSignin: t('login.errors.oauth_signin'),
        OAuthCreateAccount: t('login.errors.oauth_create'),
        Configuration: t('login.errors.configuration'),
        AccessDenied: t('login.errors.access_denied'),
        access_denied: t('login.errors.access_denied'),
        default: `Authentication error: ${errorParam}`
      };
      setError(friendly[errorParam] || friendly.default);
    }
  }, []);

  function handleGoogleSignIn() {
    const callbackUrl = '/dashboard';
    if (providers && providers.google) {
      signIn('google', { callbackUrl });
    } else {
      setError(t('login.errors.not_configured', 'Google sign-in is not configured. Please check your environment variables in .env.local file.'));
    }
  }

  // UI Components
  const Panel = ({ children, style }) => (
    <div style={{
      background: '#0b2433',
      color: '#fff',
      width: 420,
      maxWidth: '92vw',
      borderRadius: 16,
      padding: 20,
      boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
      ...style
    }}>{children}</div>
  );

  const RowBtn = ({ label, onClick, aria, icon }) => (
    <button
      onClick={onClick}
      aria-label={aria || label}
      style={{
        width: '100%',
        background: '#0f1b2b',
        color: '#e8f0ff',
        border: '1px solid #1e2d44',
        borderRadius: 12,
        padding: '12px 14px',
        textAlign: 'left',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        cursor: 'pointer',
        transition: 'background 120ms ease, border-color 120ms ease',
      }}
      onMouseEnter={e => {
        e.currentTarget.style.background = '#132235';
        e.currentTarget.style.borderColor = '#24405f';
      }}
      onMouseLeave={e => {
        e.currentTarget.style.background = '#0f1b2b';
        e.currentTarget.style.borderColor = '#1e2d44';
      }}
    >
      <span style={{
        width: 22,
        height: 22,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}>
        {icon}
      </span>
      <span style={{fontWeight:600}}>{label}</span>
    </button>
  );

  return (
    <div style={{
      minHeight: '100vh',
      background: '#071021',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 24
    }}>
      <Panel>
        <h2 style={{margin:'6px 0 8px', fontSize:24}}>{t('login.title', 'Welcome back')}</h2>
        <p style={{margin:'0 0 20px',color:'#9fb2c9',lineHeight:1.4,fontSize:14}}>
          {t('login.subtitle', 'Log in or sign up to get smarter responses, upload files and images, and more.')}
        </p>

        {error && (
          <div style={{
            padding: '12px',
            marginBottom: '16px',
            background: '#3d1a1a',
            border: '1px solid #ff6b6b',
            borderRadius: '8px',
            color: '#ffb4b4',
            fontSize: '14px'
          }}>
            {error}
          </div>
        )}

        <RowBtn 
          label={t('login.google', 'Continue with Google')}
          onClick={handleGoogleSignIn}
          icon={<IconGoogle />} 
        />

        <div style={{
          textAlign: 'center',
          marginTop: 16,
          padding: '12px',
          background: '#0f2433',
          borderRadius: 8,
          border: '1px solid #1a3a4d'
        }}>
          <p style={{
            margin: 0,
            color: '#8db3d4',
            fontSize: 13,
            lineHeight: 1.5
          }}>
            <strong style={{color: '#bfe1ff'}}>{t('login.new_user', 'New user?')}</strong> {t('login.auto_create', 'No problem! Clicking "Continue with Google" will automatically create your account.')}
          </p>
        </div>

        <div style={{textAlign:'center',marginTop:16}}>
          <a href="/" style={{color:'#bfe1ff',fontSize:12,textDecoration:'underline'}}>
            {t('login.stay_out', 'Stay logged out')}
          </a>
        </div>
      </Panel>
    </div>
  );
}

// Google icon (inline SVG)
function IconGoogle() {
  // Simplified multi-color "G" using 4 arcs
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
      <path d="M10 2 A8 8 0 0 1 17.6 7" stroke="#EA4335" strokeWidth="2.2" fill="none" strokeLinecap="round"/>
      <path d="M18 10 A8 8 0 0 1 10 18" stroke="#4285F4" strokeWidth="2.2" fill="none" strokeLinecap="round"/>
      <path d="M10 18 A8 8 0 0 1 2 10" stroke="#34A853" strokeWidth="2.2" fill="none" strokeLinecap="round"/>
      <path d="M2.5 10 A8 8 0 0 1 10 2" stroke="#FBBC05" strokeWidth="2.2" fill="none" strokeLinecap="round"/>
      <rect x="10" y="9" width="6" height="2.2" fill="#4285F4" rx="1"/>
    </svg>
  );
}
