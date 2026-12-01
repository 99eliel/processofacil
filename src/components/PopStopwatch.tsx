
import {useEffect,useState} from 'react'
import {Timer,Play,Pause,RotateCcw,Save} from 'lucide-react'
import {useSystem} from '../system/SystemProvider'
import type {PopRecord} from '../domain/popModel'
import {newTimer,elapsedTime,pauseTimer,resumeTimer,markerTimes,formatTimer,type TimerSession,type PopTimeMarker} from '../domain/popTimer'
import {subscribePopMarkers,savePopMarker} from '../firebase/popTimerRepository'

function restore(key:string):TimerSession {
 try {
  const s=JSON.parse(sessionStorage.getItem(key)||'null') as TimerSession|null
  if(s&&typeof s.id==='string'&&Number.isFinite(s.elapsedMs)&&s.elapsedMs>=0&&Number.isFinite(s.markedMs)&&s.markedMs>=0&&s.markedMs<=s.elapsedMs&&(s.startedAt===null||Number.isFinite(s.startedAt))&&typeof s.name==='string')return s
 } catch { /* storage unavailable */ }
 return newTimer()
}
export default function PopStopwatch({record}:{record:PopRecord}) {
 const system=useSystem(), company=system.activeCompany?.id, uid=system.user.uid
 const canMeasure=system.activeMembership.perfis.some(r=>['admin','engenharia','pcp','operador'].includes(r))
 const storageKey='pf-pop-timer:'+JSON.stringify([company,uid,record.id])
 return <Stopwatch key={storageKey} record={record} company={company} uid={uid} author={system.user.displayName} canMeasure={canMeasure} storageKey={storageKey}/>
}
function Stopwatch({record,company,uid,author,canMeasure,storageKey}:{record:PopRecord;company:string|undefined;uid:string;author:string;canMeasure:boolean;storageKey:string}) {
 const [session,setSession]=useState(()=>restore(storageKey))
 const [now,setNow]=useState(Date.now)
 const [markers,setMarkers]=useState<PopTimeMarker[]>([])
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[loadError,setLoadError]=useState(''),[notice,setNotice]=useState('')
 const [loading,setLoading]=useState(Boolean(company))
 const running=session.startedAt!==null
 const total=elapsedTime(session,now), segment=Math.max(0,total-session.markedMs)
 const change=(next:TimerSession)=>{setSession(next);setNow(Date.now());try{sessionStorage.setItem(storageKey,JSON.stringify(next))}catch{/* timer works without storage */}}
 useEffect(()=>{if(!running)return;const id=window.setInterval(()=>setNow(Date.now()),40);return()=>window.clearInterval(id)},[running])
 useEffect(()=>{if(!company){setLoading(false);return}setLoading(true);return subscribePopMarkers(company,record.id,m=>{setMarkers(m);setLoading(false);setLoadError('')},e=>{setLoadError('Não foi possível carregar os marcadores: '+e.message);setLoading(false)})},[company,record.id])
 const save=async()=>{
  if(!company||!canMeasure||busy)return
  setError('');setNotice('');setBusy(true)
  try{
   const times=markerTimes(session)
   const m:PopTimeMarker={...times,id:session.id+'-'+session.elapsedMs,popId:record.id,groupId:record.groupId,version:record.version,sessionId:session.id,createdAt:new Date().toISOString(),uid,author}
   await savePopMarker(company,m)
   change({...session,markedMs:session.elapsedMs,name:''})
   setNotice('Marcador salvo.')
  }catch(e){setError(e instanceof Error?e.message:String(e))}finally{setBusy(false)}
 }
 const toggle=()=>{setError('');setNotice('');change(running?pauseTimer(session,Date.now()):resumeTimer(session,Date.now()))}
 const reset=()=>{if(segment>0&&!window.confirm('Zerar a medição atual? O intervalo ainda não salvo será descartado. Os marcadores gravados serão mantidos.'))return;change(newTimer());setError('');setNotice('')}
 return <section className="pop-stopwatch" aria-label="Cronômetro de processo">
  <div className="pop-timer-title"><Timer size={20}/><strong>Cronômetro do processo</strong><span>{running?'Em execução':total>0?'Pausado':'Pronto'}</span></div>
  {canMeasure&&<>
   <div className="pop-timer-display"><small>Tempo acumulado</small><output aria-label="Tempo acumulado">{formatTimer(total)}</output><small>Etapa atual: <b>{formatTimer(segment)}</b></small></div>
   <div className="pop-timer-buttons"><button type="button" disabled={busy} onClick={toggle} className="pop-timer-main">{running?<Pause size={16}/>:<Play size={16}/>} {running?'Pausar':total>0?'Retomar':'Iniciar'}</button><button type="button" disabled={busy} onClick={reset}><RotateCcw size={16}/> Zerar</button></div>
   {!running&&segment>0&&<div className="pop-timer-save"><label><span>Nome da tarefa / marcador</span><input maxLength={120} value={session.name} disabled={busy} onChange={e=>change({...session,name:e.target.value})} placeholder="Ex.: Aplicar gola"/></label><button type="button" disabled={busy||!session.name.trim()||!company} onClick={()=>void save()}><Save size={16}/> {busy?'Salvando...':'Salvar marcador'}</button></div>}
   <p className="pop-timer-hint">Pause, nomeie e salve a etapa. Retome para medir a próxima. O cronômetro é independente do vídeo e continua contando se você trocar de aba do POP sem pausar.</p>
   {error&&<p role="alert" className="pop-timer-error">{error}</p>}{notice&&<p role="status" className="pop-timer-notice">{notice}</p>}
  </>}
  <details className="pop-timer-history" open={markers.length>0||undefined}><summary>Marcadores salvos ({markers.length})</summary>
   {loading?<p>Carregando...</p>:loadError?<p role="alert" className="pop-timer-error">{loadError}</p>:markers.length===0?<p>Nenhum marcador salvo nesta revisão.</p>:<div className="pop-timer-list">{markers.map(m=><div className="pop-timer-marker" key={m.id}><strong>{m.name}</strong><span>Etapa: <b>{formatTimer(m.durationMs)}</b></span><span>Acumulado: {formatTimer(m.totalMs)}</span><small>{new Date(m.createdAt).toLocaleString('pt-BR')} · {m.author} · Sessão {m.sessionId.slice(0,6)}</small></div>)}</div>}
  </details>
 </section>
}
