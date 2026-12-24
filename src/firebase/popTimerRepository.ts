
import {collection,doc,getDoc,onSnapshot,query,where,runTransaction,serverTimestamp} from 'firebase/firestore'
import {db} from './config'
import {expandCycleMarker,validCycleStudy,validChronometryDraft,type ChronometryDraft,type SavedChronometryDraft} from '../domain/popChronometry'
import {applyMeasuredTime,type ProductChronometryTarget} from '../domain/productChronometry'
import {cycleResults} from '../domain/popChronometry'
import {operationTimeSummary} from '../domain/technicalEnhancements'
import type {TechnicalOperation} from '../domain/types'
import type {PopTimeMarker} from '../domain/popTimer'
export function subscribePopMarkers(company:string,popId:string,onData:(m:PopTimeMarker[])=>void,onError:(e:Error)=>void,includeCycles=false) {
 const q=query(collection(db,'empresas',company,'popTimeMarkers'),where('popId','==',popId))
 return onSnapshot(q,snap=>onData(snap.docs.map(d=>({...d.data(),id:d.id} as PopTimeMarker)).flatMap(m=>includeCycles?expandCycleMarker(m):m.cycleStudy?[]:[m]).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)||b.totalMs-a.totalMs)),onError)
}
export function subscribePopStudies(company:string,popId:string,onData:(m:PopTimeMarker[])=>void,onError:(e:Error)=>void){
 const q=query(collection(db,'empresas',company,'popTimeMarkers'),where('popId','==',popId))
 return onSnapshot(q,snap=>onData(snap.docs.map(d=>({...d.data(),id:d.id} as PopTimeMarker)).filter(m=>validCycleStudy(m.cycleStudy)).sort((a,b)=>b.createdAt.localeCompare(a.createdAt))),onError)
}
/** Read the exact study that supplied the sheet time, not the latest study on the POP. */
export async function getLinkedChronometryStudy(company:string,popId:string,studyId:string):Promise<PopTimeMarker|null>{
 const snap=await getDoc(doc(db,'empresas',company,'popTimeMarkers',studyId))
 if(!snap.exists())return null
 const data=snap.data()
 if(data.popId!==popId||!validCycleStudy(data.cycleStudy))return null
 return {...data,id:snap.id} as PopTimeMarker
}
function canonicalStudy(value:unknown){if(!validCycleStudy(value))return null;return [value.operation,value.machine,value.operator,value.operatorId,value.phase,value.samplesMs,value.tolerancePct,value.dailyMinutes]}
export async function savePopMarker(company:string,m:PopTimeMarker,draftRevision?:number,sheetTarget?:ProductChronometryTarget) {
 if(m.cycleStudy&&(!validCycleStudy(m.cycleStudy)||m.durationMs!==m.cycleStudy.samplesMs.reduce((a,v)=>a+v,0)||m.totalMs!==m.durationMs))throw Error('Estudo de cronometragem inválido.')
 const pop=doc(db,'empresas',company,'pops',m.popId), target=doc(db,'empresas',company,'popTimeMarkers',m.id)
 await runTransaction(db,async tx=>{
  const draftRef=m.cycleStudy?doc(db,'empresas',company,'popChronometryDrafts',m.id):null
  const [p,existing,draft]=await Promise.all([tx.get(pop),tx.get(target),draftRef?tx.get(draftRef):Promise.resolve(null)])
  if(!p.exists())throw new Error('Salve o rascunho do POP antes de gravar o marcador.')
  if(existing.exists()) {
   const old=existing.data()
   if(old.popId!==m.popId||old.uid!==m.uid||old.totalMs!==m.totalMs||old.name!==m.name||old.durationMs!==m.durationMs||JSON.stringify(canonicalStudy(old.cycleStudy))!==JSON.stringify(canonicalStudy(m.cycleStudy)))throw new Error('Já existe um marcador neste instante. Consulte o histórico.')
   return
  }
  if(draftRef&&((draft?.exists()?draft.data().revision:0)!==(draftRevision??0)||(draft?.exists()&&(draft.data().uid!==m.uid||draft.data().popId!==m.popId))))throw Error('O rascunho foi alterado em outra sessão. Reabra a versão salva antes de finalizar.')
  if(sheetTarget){
   if(!m.cycleStudy)throw Error('Somente estudos de ciclos completos atualizam a ficha.')
   const origin=p.data().origin
   if(!origin||origin.productCode!==sheetTarget.productCode||origin.sheetRevision!==sheetTarget.revision||origin.operationId!==sheetTarget.operationId)throw Error('O POP não pertence à operação selecionada.')
   const sheet=doc(db,'empresas',company,'produtos',sheetTarget.productCode,'revisoes',String(sheetTarget.revision).padStart(3,'0')),summary=doc(db,'empresas',company,'fichas',sheetTarget.productCode)
   const [s,q]=await Promise.all([tx.get(sheet),tx.get(summary)])
   if(!s.exists()||s.data().status!=='rascunho'||!q.exists()||q.data().revisaoRascunho!==sheetTarget.revision)throw Error('A Ficha Técnica não está mais em rascunho. Nenhum tempo foi alterado.')
   const minutes=cycleResults(m.cycleStudy.samplesMs,m.cycleStudy.tolerancePct,m.cycleStudy.dailyMinutes).standardMin
   if(minutes===null)throw Error('Nenhuma medição válida.')
   const ops=applyMeasuredTime((s.data().operacoes??[]) as TechnicalOperation[],sheetTarget,m.popId,m.id,minutes)
   tx.update(sheet,{operacoes:ops,dnaProduto:{...s.data().dnaProduto,tempoPadraoMin:operationTimeSummary(ops).total},alteradoEm:serverTimestamp(),alteradoPor:m.uid})
   tx.update(summary,{alteradoEm:serverTimestamp(),alteradoPor:m.uid})
  }
  tx.set(target,m)
  if(draftRef&&draft?.exists())tx.delete(draftRef)
 })
}

export function subscribeChronometryDrafts(company:string,popId:string,uid:string,onData:(d:SavedChronometryDraft[])=>void,onError:(e:Error)=>void){
 const q=query(collection(db,'empresas',company,'popChronometryDrafts'),where('uid','==',uid),where('popId','==',popId))
 return onSnapshot(q,snap=>onData(snap.docs.map(d=>({...d.data(),id:d.id} as SavedChronometryDraft)).filter(d=>validChronometryDraft(d.data)&&d.data.id===d.id&&Number.isSafeInteger(d.revision)&&d.revision>0).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt))),onError)
}
export async function saveChronometryDraft(company:string,popId:string,uid:string,d:ChronometryDraft){
 if(!validChronometryDraft(d))throw Error('Rascunho inválido. Confira as medições e o tempo do ciclo atual.')
 const ref=doc(db,'empresas',company,'popChronometryDrafts',d.id),pop=doc(db,'empresas',company,'pops',popId),final=doc(db,'empresas',company,'popTimeMarkers',d.id)
 const expected=d.revision??0,revision=expected+1
 const {revision:ignored,...data}=d
 await runTransaction(db,async tx=>{
  const [p,old,finished]=await Promise.all([tx.get(pop),tx.get(ref),tx.get(final)])
  if(!p.exists())throw Error('Salve o POP antes de guardar o estudo.')
  if(finished.exists())throw Error('Este estudo já foi finalizado. Inicie um novo.')
  if((old.exists()?old.data().revision:0)!==expected||(old.exists()&&(old.data().uid!==uid||old.data().popId!==popId)))throw Error('O rascunho foi alterado em outra sessão. Reabra a versão salva.')
  tx.set(ref,{id:d.id,uid,popId,revision,updatedAt:new Date().toISOString(),data})
 })
 return {...d,revision}
}
export async function discardChronometryDraft(company:string,popId:string,uid:string,id:string,revision:number){
 const ref=doc(db,'empresas',company,'popChronometryDrafts',id)
 await runTransaction(db,async tx=>{const old=await tx.get(ref);if(!old.exists())return;if(old.data().uid!==uid||old.data().popId!==popId||old.data().revision!==revision)throw Error('O rascunho mudou. Atualize a lista antes de descartá-lo.');tx.delete(ref)})
}
