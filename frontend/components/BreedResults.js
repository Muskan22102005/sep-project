import { useTranslation } from '../context/TranslationContext';
import FallbackImage from './FallbackImage';
import { useRouter } from 'next/router';

export default function BreedResults({ result, onShowOnMap }) {
  const { t } = useTranslation();
  const router = useRouter();
  if (!result) return null;

  const top3 = result.predictions?.slice(0,3) || [];
  const top = top3[0];

  return (
    <div style={{padding:12, marginTop:12, borderRadius:8, background:"#fff", boxShadow:"0 4px 12px rgba(0,0,0,0.04)"}}>
      <h3>{t('predictions.title','Predictions')}</h3>

      {/* Optional image preview for the uploaded/predicted image with robust fallback */}
      {result.image_url ? (
        <div style={{height:140, overflow:'hidden', borderRadius:8, backgroundColor:'#f6f6f6', display:'flex', alignItems:'center', justifyContent:'center', marginBottom:12}}>
          <FallbackImage
            src={result.image_url}
            alt={result.breed || 'preview'}
            width={400}
            height={140}
            style={{width:'100%', height:140, objectFit:'cover', borderRadius:8, backgroundColor:'#f6f6f6'}}
          />
        </div>
      ) : null}

      {/* Prominent top prediction */}
      {top ? (
        <div style={{display:'flex',alignItems:'center',gap:12,marginBottom:10}}>
          <div style={{flex:1}}>
            <div style={{fontSize:18,fontWeight:700}}>{top.name}</div>
            <div style={{fontSize:13,color:'#555'}}>{top.summary || ''}</div>
          </div>
          <div style={{width:140,textAlign:'right'}}>
            {/* confidence is stored as a percentage (e.g. 92 for 92%), so avoid multiplying by 100 */}
            <div style={{fontSize:18,fontWeight:700}}>{Math.round(top.confidence || 0)}%</div>
            <div style={{height:8,background:'#eee',borderRadius:4,overflow:'hidden',marginTop:6}}>
              <div style={{width:`${Math.min(100, Math.round(top.confidence || 0))}%`,height:'100%',background:'#0b74de'}} />
            </div>
          </div>
        </div>
      ) : (
        <div>{t('predictions.no_predictions','No predictions returned.')}</div>
      )}

      {/* Show origin and milk yield if available */}
      <div style={{marginTop:8}}>
        {result.origin && (
          <div style={{fontSize:13, color:'#444', marginBottom:6}}>
            <strong>Origin:</strong> {result.origin}
          </div>
        )}
        {result.breed_info && (result.breed_info.milk_yield || result.breed_info.milkYield) && (
          <div style={{fontSize:13, color:'#444'}}>
            <strong>Milk yield:</strong> {result.breed_info.milk_yield || result.breed_info.milkYield}
          </div>
        )}
      </div>

      {/* List top3 details */}
      <ul style={{marginTop:8}}>
        {top3.map((p, i) => (
          <li key={i} style={{marginBottom:8}}>
            <strong>{i+1}. {p.name}</strong> — {Math.round(p.confidence||0)}%
            <div style={{fontSize:13, color:'#555'}}>{p.summary || "No info available."}</div>
            <div style={{marginTop:6}}>
              <button onClick={() => router.push('/breeds')}>{t('actions.browse','Browse Breeds')}</button>
            </div>
          </li>
        ))}
      </ul>

      <div style={{marginTop:8}}>
        <button onClick={() => alert(t('predictions.suggest_correction','Suggest Correction'))}> 
          {t('predictions.suggest_correction','Suggest Correction')}
        </button>
      </div>
    </div>
  )
}
