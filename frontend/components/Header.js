import LanguageSelector from './LanguageSelector'
import { useTranslation } from '../context/TranslationContext'
import { useSession, signOut } from 'next-auth/react'
import { useEffect, useRef, useState } from 'react'
import { clearToken } from '../utils/auth'
import { useRouter } from 'next/router'
import Link from 'next/link'
import { API_BASE } from '../utils/api'

export default function Header(){
  const { t } = useTranslation();
  const { data: session } = useSession();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    function onDocClick(e){
      if (menuRef.current && !menuRef.current.contains(e.target)) setOpen(false);
    }
    if (open) document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  const userName = session?.user?.name || '';
  const userEmail = session?.user?.email || '';
  const isAdmin = userEmail === 'sonamuskan2005@gmail.com';
  const avatarLetter = (userName || userEmail || 'U').charAt(0).toUpperCase();
  // Derive avatar URL: prefer session user image, else localStorage persisted value.
  let avatarUrl = session?.user?.image || '';
  if (!avatarUrl && typeof window !== 'undefined') {
    try { avatarUrl = localStorage.getItem('userAvatarUrl') || ''; } catch {}
  }
  if (avatarUrl && !avatarUrl.startsWith('http')) {
    avatarUrl = `${(API_BASE||'').replace(/\/$/,'')}${avatarUrl}`;
  }

  function handleSignOut(){
    try { clearToken(); } catch {}
    signOut({ callbackUrl: '/login' });
  }

  return (
    <header style={{
      padding: '16px 24px', display:'flex',alignItems:'center',justifyContent:'space-between',
      borderBottom: '1px solid #e8eef5', background:'#fff', color: 'var(--header-color)'
    }}>
      <Link href="/" style={{textDecoration: 'none'}}>
        <h1 style={{fontSize: 28, margin: 0, fontFamily: 'serif', color: 'var(--header-color)', cursor: 'pointer'}}>
          {t('site.title','BreedID Project')}
        </h1>
      </Link>

      <nav style={{display:'flex',alignItems:'center',gap:24}}>
        <Link href="/identify" style={{
          textDecoration:'none', color: router.pathname === '/identify' ? '#0b74de' : '#334155',
          fontWeight: router.pathname === '/identify' ? 600 : 400, fontSize: 15
        }}>
          {t('nav.identify', 'Identify')}
        </Link>
        <Link href="/breeds" style={{
          textDecoration:'none', color: router.pathname === '/breeds' ? '#0b74de' : '#334155',
          fontWeight: router.pathname === '/breeds' ? 600 : 400, fontSize: 15
        }}>
          {t('nav.breeds', 'Breeds')}
        </Link>
        <Link href="/dashboard" style={{
          textDecoration:'none', color: router.pathname === '/dashboard' ? '#0b74de' : '#334155',
          fontWeight: router.pathname === '/dashboard' ? 600 : 400, fontSize: 15
        }}>
          {t('nav.dashboard', 'Dashboard')}
        </Link>
        <Link href="/contact" style={{
          textDecoration:'none', color: router.pathname === '/contact' ? '#0b74de' : '#334155',
          fontWeight: router.pathname === '/contact' ? 600 : 400, fontSize: 15
        }}>
          {t('nav.contact', 'Contact')}
        </Link>
        {session && isAdmin && (
          <Link href="/admin" style={{
            textDecoration:'none', color: router.pathname === '/admin' ? '#0b74de' : '#334155',
            fontWeight: router.pathname === '/admin' ? 600 : 400, fontSize: 15
          }}>
            {t('nav.admin', 'Admin')}
          </Link>
        )}
      </nav>

      <div style={{display:'flex',alignItems:'center',gap:12,position:'relative'}} ref={menuRef}>
        <LanguageSelector />

        {session ? (
          <button onClick={()=>setOpen(v=>!v)} aria-label="Account menu" style={{
            display:'inline-flex',alignItems:'center',gap:8,background:'transparent',
            border:'1px solid #dfe7f1',borderRadius:999,padding:'6px 10px',cursor:'pointer'
          }}>
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={userName || userEmail || 'User avatar'}
                referrerPolicy="no-referrer"
                style={{
                  width:26,height:26,borderRadius:'50%',objectFit:'cover',
                  border:'1px solid #cfe0f5', background:'#eef5ff'
                }}
                onError={(e)=>{ e.currentTarget.style.display='none'; e.currentTarget.nextSibling.style.display='inline-flex'; }}
              />
            ) : null}
            <span style={{
              width:26,height:26,borderRadius:'50%',background:'#0b74de',color:'#fff',
              display: avatarUrl ? 'none' : 'inline-flex',
              alignItems:'center',justifyContent:'center',fontWeight:700
            }}>{avatarLetter}</span>
            <span style={{textAlign:'left'}}>
              <span style={{display:'block',fontSize:13,color:'#123'}}>{userName || userEmail}</span>
              {userName && userEmail ? (
                <span style={{display:'block',fontSize:11,color:'#6a7d91'}}>{userEmail}</span>
              ) : null}
            </span>
          </button>
        ) : (
          <a href="/login" style={{
            padding:'8px 12px',border:'1px solid #dfe7f1',borderRadius:8,color:'#0b74de',textDecoration:'none'
          }}>{t('nav.login', 'Log in')}</a>
        )}

        {open && (
          <div style={{
            position:'absolute', right:0, top:'calc(100% + 8px)', minWidth:220,
            background:'#fff', border:'1px solid #e3ebf5', borderRadius:12,
            boxShadow:'0 8px 24px rgba(16,40,80,0.12)', padding:10, zIndex:30
          }}>
            <div style={{padding:'8px 10px',borderBottom:'1px solid #eef3f8'}}>
              <div style={{fontWeight:600, fontSize:13, color:'#122'}}>{userName || 'Signed in'}</div>
              <div style={{fontSize:12, color:'#6a7d91'}}>{userEmail}</div>
            </div>
            <a href="/profile" style={{
              display:'block', marginTop:8, padding:'8px 10px', color:'#123', textDecoration:'none',
              borderRadius:8
            }}>{t('nav.profile', 'Profile')}</a>
            <button onClick={handleSignOut} style={{
              marginTop:8, width:'100%', textAlign:'left', background:'transparent',
              border:'none', padding:'8px 10px', cursor:'pointer', color:'#c00', fontWeight:600
            }}>{t('nav.sign_out', 'Sign out')}</button>
          </div>
        )}
      </div>
    </header>
  )
}
