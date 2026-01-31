import { useState } from 'react';
import { API_BASE } from '../utils/api';
import { setToken } from '../utils/auth';
import { useTranslation } from '../context/TranslationContext';

export default function Register(){
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleRegister(e){
    e.preventDefault();
    setLoading(true);
    try{
      const res = await fetch(`${API_BASE.replace(/\/$/, '')}/auth/register`, {
        method: 'POST',
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify({ name, phone: username, password })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || t('register.failed', 'Register failed'));
      setToken(data.token);
      window.location.href = '/';
    }catch(err){
      alert(err.message || String(err));
    }finally{setLoading(false)}
  }

  return (
    <div style={{display:'flex',alignItems:'center',justifyContent:'center',height:'100vh',background:'#071021',color:'#fff'}}>
      <form onSubmit={handleRegister} style={{background:'#0b2433',padding:24,borderRadius:12,width:360}}>
        <h2 style={{marginTop:0}}>{t('register.title', 'Register')}</h2>
        <input placeholder={t('register.name', 'Name')} value={name} onChange={e=>setName(e.target.value)} style={{width:'100%',padding:10,marginBottom:8}} />
        <input placeholder={t('register.phone', 'Phone or Username')} value={username} onChange={e=>setUsername(e.target.value)} style={{width:'100%',padding:10,marginBottom:8}} />
        <input placeholder={t('register.password', 'Password')} type="password" value={password} onChange={e=>setPassword(e.target.value)} style={{width:'100%',padding:10,marginBottom:12}} />
        <button type="submit" disabled={loading} style={{width:'100%',padding:10}}> {loading ? t('register.registering', 'Registering...') : t('register.button', 'Register')} </button>
      </form>
    </div>
  )
}
