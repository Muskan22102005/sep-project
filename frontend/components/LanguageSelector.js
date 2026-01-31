import { useTranslation } from '../context/TranslationContext';

export default function LanguageSelector(){
  const { lang, setLang, AVAILABLE_LANGS } = useTranslation();

  return (
    <select value={lang} onChange={e=>setLang(e.target.value)} style={{marginLeft:12}}>
      {AVAILABLE_LANGS.map(l => (
        <option key={l} value={l}>{l.toUpperCase()}</option>
      ))}
    </select>
  )
}
