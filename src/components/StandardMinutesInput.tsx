import {useState} from 'react'
import {formatStandardMinutes} from '../domain/technicalEnhancements'
export default function StandardMinutesInput({value,disabled,onChange}:{value:number|null;disabled:boolean;onChange:(n:number|null)=>void}){
 const [draft,setDraft]=useState<string|null>(null)
 const display=value===null?'':formatStandardMinutes(value)
 return <input type="text" inputMode="decimal" aria-label="Tempo padrão em minutos" disabled={disabled} value={draft??display} onFocus={()=>setDraft(display)} onBlur={()=>setDraft(null)} onChange={e=>{const s=e.target.value;if(!/^\\d*(?:[,.]\\d{0,2})?$/.test(s))return;setDraft(s);if(!s||s===','||s==='.'){onChange(null);return}const n=Number(s.replace(',','.'));if(Number.isFinite(n)&&n>=0)onChange(n)}}/>
}
