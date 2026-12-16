
import {collection,doc,onSnapshot,query,where,runTransaction} from 'firebase/firestore'
import {db} from './config'
import {expandCycleMarker,validCycleStudy} from '../domain/popChronometry'
import type {PopTimeMarker} from '../domain/popTimer'
export function subscribePopMarkers(company:string,popId:string,onData:(m:PopTimeMarker[])=>void,onError:(e:Error)=>void,includeCycles=false) {
 const q=query(collection(db,'empresas',company,'popTimeMarkers'),where('popId','==',popId))
 return onSnapshot(q,snap=>onData(snap.docs.map(d=>({...d.data(),id:d.id} as PopTimeMarker)).flatMap(m=>includeCycles?expandCycleMarker(m):m.cycleStudy?[]:[m]).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)||b.totalMs-a.totalMs)),onError)
}
export function subscribePopStudies(company:string,popId:string,onData:(m:PopTimeMarker[])=>void,onError:(e:Error)=>void){
 const q=query(collection(db,'empresas',company,'popTimeMarkers'),where('popId','==',popId))
 return onSnapshot(q,snap=>onData(snap.docs.map(d=>({...d.data(),id:d.id} as PopTimeMarker)).filter(m=>validCycleStudy(m.cycleStudy)).sort((a,b)=>b.createdAt.localeCompare(a.createdAt))),onError)
}
function canonicalStudy(value:unknown){if(!validCycleStudy(value))return null;return [value.operation,value.machine,value.operator,value.operatorId,value.phase,value.samplesMs,value.tolerancePct,value.dailyMinutes]}
export async function savePopMarker(company:string,m:PopTimeMarker) {
 if(m.cycleStudy&&(!validCycleStudy(m.cycleStudy)||m.durationMs!==m.cycleStudy.samplesMs.reduce((a,v)=>a+v,0)||m.totalMs!==m.durationMs))throw Error('Estudo de cronometragem inválido.')
 const pop=doc(db,'empresas',company,'pops',m.popId), target=doc(db,'empresas',company,'popTimeMarkers',m.id)
 await runTransaction(db,async tx=>{
  const [p,existing]=await Promise.all([tx.get(pop),tx.get(target)])
  if(!p.exists())throw new Error('Salve o rascunho do POP antes de gravar o marcador.')
  if(existing.exists()) {
   const old=existing.data()
   if(old.popId!==m.popId||old.uid!==m.uid||old.totalMs!==m.totalMs||old.name!==m.name||old.durationMs!==m.durationMs||JSON.stringify(canonicalStudy(old.cycleStudy))!==JSON.stringify(canonicalStudy(m.cycleStudy)))throw new Error('Já existe um marcador neste instante. Consulte o histórico.')
   return
  }
  tx.set(target,m)
 })
}
