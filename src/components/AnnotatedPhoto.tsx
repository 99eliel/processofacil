
import {useState} from 'react'
import type {TechnicalProductImage,PhotoAnnotation} from '../domain/types'
export default function AnnotatedPhoto({image,onChange}:{image:TechnicalProductImage;onChange?:(a:PhotoAnnotation[])=>void}){
 const [adding,setAdding]=useState(false),[note,setNote]=useState('')
 const marks=image.anotacoes??[]
 return <div className="ft-annotated-photo">
 <div className={'ft-annotation-stage '+(adding?'ft-marking':'')} onClick={e=>{if(!adding||!onChange||!note.trim())return;const b=e.currentTarget.getBoundingClientRect();if(!b.width||!b.height)return;onChange([...marks,{id:crypto.randomUUID(),x:Math.max(0,Math.min(100,(e.clientX-b.left)/b.width*100)),y:Math.max(0,Math.min(100,(e.clientY-b.top)/b.height*100)),text:note.trim()}]);setAdding(false);setNote('')}}>
 <img src={image.url} alt={image.legenda||'Referência visual'}/>
 {marks.map((a,i)=><span key={a.id} className="ft-photo-pin" style={{left:a.x+'%',top:a.y+'%'}}>{i+1}</span>)}
 </div>
 {marks.length>0&&<div className="ft-photo-notes">{marks.map((a,i)=><div key={a.id}><b>{i+1}.</b>{onChange?<><input aria-label={'Observação '+(i+1)} value={a.text} maxLength={250} onChange={e=>onChange(marks.map(m=>m.id===a.id?{...m,text:e.target.value}:m))}/><button type="button" className="secondary-button" onClick={()=>onChange(marks.filter(m=>m.id!==a.id))}>×</button></>:<span>{a.text}</span>}</div>)}</div>}
 {onChange&&<div className="ft-note-controls print-hidden"><input placeholder="Ex.: Barra 1,5 cm" value={note} maxLength={250} onChange={e=>setNote(e.target.value)}/><button type="button" className="secondary-button" disabled={!note.trim()&&!adding} onClick={()=>setAdding(!adding)}>{adding?'Cancelar marcação':'Marcar na foto'}</button>{adding&&<small>Clique na região da imagem que deseja destacar.</small>}</div>}
 </div>
}
