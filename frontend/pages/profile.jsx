import { useState, useEffect, useRef } from 'react'
import { useSession } from 'next-auth/react'
import Header from '../components/Header'
import { API_BASE } from '../utils/api'
import { getToken, setToken } from '../utils/auth'
import { useTranslation } from '../context/TranslationContext'

export default function Profile(){
  const { data: session, update } = useSession()
  const { t } = useTranslation()
  
  // State
  const [preview, setPreview] = useState('')
  const [file, setFile] = useState(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const initializedRef = useRef(false)

  // Exchange provider token for backend token once session available
  useEffect(() => {
    const exchange = async () => {
      try {
        const providerToken = session?.accessToken
        if (providerToken && !getToken()) {
          const base = (API_BASE || '').replace(/\/$/, '')
          const res = await fetch(`${base}/api/auth/exchange`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${providerToken}` }
          })
          if (res.ok) {
            const data = await res.json()
            if (data?.access_token) setToken(data.access_token)
          }
        }
      } catch (e) {
        console.debug('Avatar token exchange failed', e)
      }
    }
    exchange()
  }, [session])

  // Initialize preview from existing avatar once
  useEffect(() => {
    if (initializedRef.current) return
    const existing = session?.user?.image || (typeof window !== 'undefined' ? localStorage.getItem('userAvatarUrl') : '')
    if (existing) {
      const full = existing.startsWith('http') ? existing : `${(API_BASE||'').replace(/\/$/,'')}${existing}`
      setPreview(full)
    }
    initializedRef.current = true
  }, [session])

  function onPick(e){
    const f = e.target.files?.[0]
    setFile(f || null)
    setMsg('')
    if (f){
      const url = URL.createObjectURL(f)
      setPreview(url)
    } else {
      setPreview('')
    }
  }

  async function onUpload(e){
    e.preventDefault()
    if (!file){ setMsg(t('profile.choose_image', 'Please choose an image')); return }
    setBusy(true)
    setMsg('')
    try{
      const fd = new FormData()
      fd.append('avatar', file)
      const base = (API_BASE || '').replace(/\/$/, '')
      const token = session?.accessToken || getToken()
      const res = await fetch(`${base}/auth/avatar`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: fd
      })
      const data = await res.json().catch(()=>({}))
      if (!res.ok) throw new Error(data.message || t('profile.upload_failed', 'Upload failed'))
      const avatarUrlRel = data.avatar_url || data.relative_url
      if (!avatarUrlRel) throw new Error(t('profile.upload_failed', 'Upload failed'))
      const fullUrl = avatarUrlRel.startsWith('http') ? avatarUrlRel : `${(API_BASE||'').replace(/\/$/,'')}${avatarUrlRel}`
      setPreview(fullUrl)
      try { if (typeof window !== 'undefined') localStorage.setItem('userAvatarUrl', fullUrl) } catch {}
      setMsg(t('profile.updated', 'Avatar updated'))
      // Update session only if different
      try {
        if (session?.user?.image !== avatarUrlRel) {
          await update({ user: { ...session?.user, image: avatarUrlRel } })
        }
      } catch {}
    } catch(err) {
      setMsg(err.message || String(err))
    } finally {
      setBusy(false)
    }
  }

  function onResetAvatar(e){
    if (e) e.preventDefault()
    try {
      // Remove stored avatar reference
      if (typeof window !== 'undefined') {
        localStorage.removeItem('userAvatarUrl')
      }
    } catch {}
    setPreview('')
    setFile(null)
    setMsg(t('profile.removed', 'Avatar removed'))
    // Optional: do not call update to avoid session thrash unless necessary
    try {
      if (session?.user?.image) {
        update({ user: { ...session?.user, image: '' } })
      }
    } catch {}
  }

  return (
    <div>
      <Header />
      <div style={{maxWidth:720,margin:'24px auto',padding:'0 16px'}}>
        <h2>{t('profile.title', 'Profile')}</h2>
        <form onSubmit={onUpload}>
          <div style={{display:'flex',gap:16,alignItems:'center',marginBottom:12}}>
            <div>
              {preview ? (
                <img src={preview} alt="preview" style={{width:96,height:96,borderRadius:'50%',objectFit:'cover',border:'1px solid #dfe7f1'}} />
              ) : (
                <div style={{width:96,height:96,borderRadius:'50%',background:'#f2f6fb',display:'flex',alignItems:'center',justifyContent:'center',color:'#789'}}>{t('profile.no_image', 'No image')}</div>
              )}
            </div>
            <div>
              <input type="file" accept="image/*" onChange={onPick} />
              <div style={{display:'flex',gap:8,marginTop:8,flexWrap:'wrap'}}>
                <button type="submit" disabled={busy} style={{padding:'8px 12px'}}>
                  {busy ? t('profile.uploading', 'Uploading...') : t('profile.upload_avatar', 'Upload avatar')}
                </button>
                {preview && (
                  <button type="button" onClick={onResetAvatar} style={{padding:'8px 12px',background:'#f5f5f5',border:'1px solid #ddd',cursor:'pointer'}}>
                    {t('profile.remove_avatar', 'Remove avatar')}
                  </button>
                )}
              </div>
              {msg && <div style={{marginTop:8,color: msg.includes('updated') ? '#137333' : '#b00020'}}>{msg}</div>}
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
