import {collection,doc,getDocsFromServer,runTransaction,serverTimestamp} from 'firebase/firestore'
import {db} from './config'
import {productNameRef,readNameReservation,reserveName} from './productNameReservation'
import {duplicateName} from '../domain/registrationText'
import {importedStudy,type ChronometryImport} from '../domain/chronometryImport'
import {popFromOperation} from '../domain/popModel'
import {operationTimeSummary} from '../domain/technicalEnhancements'
import type {TechnicalOperation,TechnicalRevision} from '../domain/types'
import type {PopTimeMarker} from '../domain/popTimer'
async function hash(text:string){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),v=>v.toString(16).padStart(2,'0')).join('')}
export async function importChronometries(company:string,uid:string,actor:string,data:ChronometryImport,onProgress:(done:number,total:number)=>void){
 const existing=await getDocsFromServer(collection(db,'empresas',company,'produtos'))
 const list=existing.docs.map(d=>({id:d.id,descricao:d.data().descricao}))
 let imported=0,skipped=0
 const errors:string[]=[]
 for(const p of data.products){
  try{
   const fingerprint=await hash(JSON.stringify([data.source,data.dailyMinutes,p]))
   const base=doc(db,'empresas',company,'produtos',p.code),rev=doc(base,'revisoes','001'),sum=doc(db,'empresas',company,'fichas',p.code),nameRef=await productNameRef(company,p.name)
   const duplicate=duplicateName(list,p.name,p.code)
   if(duplicate){skipped++;continue}
   const ops:TechnicalOperation[]=p.operations.map((o,i)=>({id:'imp-'+fingerprint.slice(0,16)+'-'+o.row,ordem:i+1,codigo:String(i+1).padStart(3,'0'),nome:o.name,descricao:'',maquina:o.machine,regulagem:'',ferramenta:'',aparelhoCodigo:'',tempoPadraoMin:o.standardMin,dificuldade:'',pontosCriticos:[],instrucoes:[],midias:[],chronometryPopId:'imp-'+fingerprint.slice(0,16)+'-'+o.row+'-1',chronometryStudyId:null}))
   const sheet:TechnicalRevision={id:'001',numero:1,status:'rascunho',produtoCodigo:p.code,produtoDescricao:p.name,construcao:'',cliente:'',colecao:'',familia:'',modelo:'',responsavelTecnico:'',dadosTecido:{tecidoPrincipal:'',composicao:'',gramatura:'',largura:'',rendimento:'',fornecedor:'',cor:'',encolhimentoMaximo:'',solidezCor:''},processoCorte:{encaixe:'',consumoTecido:'',comprimentoRisco:'',alturaEnfesto:'',numeroFolhas:'',perdasPercentual:''},agulhasLinhas:[],controleQualidade:{pontosCriticos:[],defeitosNaoAceitos:[]},anexos:[],dnaProduto:{tempoPadraoMin:operationTimeSummary(ops).total,maquinaPrincipal:'',nivelDificuldade:'',principaisErros:[]},blocos:{bom:true,medidas:false,checklist:false},bom:[],tamanhos:[],medidas:[],checklist:[],operacoes:ops,imagens:[]}
   const state=await runTransaction(db,async tx=>{
    const [a,b,c]=await Promise.all([tx.get(base),tx.get(rev),tx.get(sum)])
    if(a.exists()||b.exists()||c.exists()){
     if(a.data()?.cronometryImportFingerprint!==fingerprint||b.data()?.status!=='rascunho'||c.data()?.revisaoRascunho!==1)return 'skip'
     if(b.data()?.cronometryImportComplete===true)return 'skip'
     return 'resume'
    }
    await readNameReservation(tx,nameRef,p.code)
    const now=serverTimestamp()
    reserveName(tx,nameRef,p.code,p.name)
    tx.set(base,{codigo:p.code,descricao:p.name,descricaoNormalizada:p.name,nomeReserva:nameRef.id,classificacoes:{},revisaoVigente:null,ultimaRevisao:1,status:'ativo',ativo:true,excluido:false,cronometryImportFingerprint:fingerprint,criadoEm:now,criadoPor:uid,alteradoEm:now,alteradoPor:uid})
    tx.set(rev,{...sheet,origemImportacao:data.source,cronometryImportComplete:false,criadoEm:now,criadoPor:uid,alteradoEm:now,alteradoPor:uid})
    tx.set(sum,{produtoCodigo:p.code,produtoDescricao:p.name,revisaoVigente:null,revisaoRascunho:1,status:'rascunho',alteradoEm:now,alteradoPor:uid})
    for(const op of ops){
     const record=popFromOperation(actor,sheet,op)
     record.id=op.chronometryPopId!;record.groupId=record.id.slice(0,-2);record.reason='Importação de cronometragem: '+data.source
     tx.set(doc(db,'empresas',company,'pops',record.id),record)
    }
    tx.set(doc(collection(db,'empresas',company,'auditoria')),{entidade:'produto',entidadeId:p.code,acao:'importado',resumo:p.code+' · Cronometragem importada',uid,em:now})
    return 'created'
   })
   if(state==='skip'){skipped++;continue}
   const measured=p.operations.map((o,i)=>({o,op:ops[i]})).filter(({o})=>o.samplesMs.length)
   // The existing Firestore rules require the POP to exist before a marker is written.
   // In each chunk, marker creation and the technical sheet links are atomic.
   for(let i=0;i<Math.max(1,measured.length);i+=8){
    const chunk=measured.slice(i,i+8),last=i+8>=measured.length
    await runTransaction(db,async tx=>{
     const current=await tx.get(rev)
     const actual=current.data()?.operacoes as TechnicalOperation[]|undefined
     if(!actual||current.data()?.status!=='rascunho'||actual.length!==ops.length||actual.some((o,j)=>o.id!==ops[j].id||o.nome!==ops[j].nome||o.maquina!==ops[j].maquina||o.tempoPadraoMin!==ops[j].tempoPadraoMin||o.chronometryPopId!==ops[j].chronometryPopId||!!o.chronometryStudyId&&o.chronometryStudyId!==o.id+'-study'))throw Error('Ficha alterada durante importação; não foi sobrescrita.')
     const next=actual.map(o=>({...o}))
     for(const {o,op} of chunk){
      const target=next.find(x=>x.id===op.id)!
      if(target.chronometryStudyId)continue
      const id=op.id+'-study',total=o.samplesMs.reduce((a,v)=>a+v,0),popId=op.chronometryPopId!
      const marker:PopTimeMarker={id,popId,groupId:popId.slice(0,-2),version:1,sessionId:id,name:o.name.slice(0,120),durationMs:total,totalMs:total,createdAt:new Date().toISOString(),uid,author:actor,cycleStudy:importedStudy(o,data.dailyMinutes)}
      tx.set(doc(db,'empresas',company,'popTimeMarkers',id),marker)
      target.chronometryStudyId=id
     }
     tx.update(rev,{operacoes:next,cronometryImportComplete:last,alteradoEm:serverTimestamp(),alteradoPor:uid})
    })
   }
   imported++
  }catch(e){errors.push(p.code+': '+(e instanceof Error?e.message:String(e)))}
  finally{onProgress(imported+skipped+errors.length,data.products.length)}
 }
 return {imported,skipped,errors}
}
