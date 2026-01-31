import { createContext, useContext, useEffect, useState } from 'react';
import { AVAILABLE_LANGS, getTranslation } from '../lib/i18n';

const TranslationContext = createContext({});

export function TranslationProvider({ children }){
  const [lang, setLang] = useState('en');

  useEffect(()=>{
    try{
      const stored = localStorage.getItem('site_lang');
      if (stored && AVAILABLE_LANGS.includes(stored)) setLang(stored);
    }catch(e){}
  },[])

  function changeLang(l){
    if (!AVAILABLE_LANGS.includes(l)) return;
    setLang(l);
    try{ localStorage.setItem('site_lang', l); }catch(e){}
  }

  function t(path, fallback=''){
    return getTranslation(lang, path, fallback);
  }

  return (
    <TranslationContext.Provider value={{ lang, setLang: changeLang, t, AVAILABLE_LANGS }}>
      {children}
    </TranslationContext.Provider>
  )
}

export function useTranslation(){
  return useContext(TranslationContext);
}
