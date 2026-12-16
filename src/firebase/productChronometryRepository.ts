import {doc,runTransaction,serverTimestamp} from 'firebase/firestore'
import {db} from './config'
import {popFromOperation,type PopRecord} from '../domain/popModel'
import {operationTimeSummary} from '../domain/technicalEnhancements'
import {nextOperationCode} from '../domain/productChronometry'
import type {TechnicalOperation,TechnicalRevision} from '../domain/types'
import {machineSelection,manualSelection,type CatalogMachine} from '../domain/machineCatalog'
type NewOperation={name:string;description:string;machineId:string}
export async function prepareProductChronometry(company:string,uid:string,actor:string,sheet:TechnicalRevision,operationId:string,newOperation?:NewOperation){
 const product=doc(db,'empresas',company,'produtos',sheet.produtoCodigo),rev=doc(product,'revisoes',String(sheet.numero).padStart(3,'0')),summary=doc(db,'empresas',company,'fichas',sheet.produtoCodigo)
 const newId=crypto.randomUUID()
 return runTransaction(db,async tx=>{
  const [p,s,q]=await Promise.all([tx.get(product),tx.get(rev),tx.get(summary)])
  if(!p.exists()||p.data().excluido||p.data().status!=='ativo'||!s.exists()||s.data().status!=='rascunho'||!q.exists()||q.data().revisaoRascunho!==sheet.numero)throw Error('Abra a revisão em rascunho atual da Ficha Técnica.')
  const ops=(s.data().operacoes??[]) as TechnicalOperation[]
  let op=ops.find(o=>o.id===operationId)
  if(newOperation){
   const name=newOperation.name.trim().replace(/\s+/g,' ').toLocaleUpperCase('pt-BR')
   if(!name||name.length>150||!newOperation.machineId)throw Error('Informe o nome e a máquina da operação.')
   let machine=manualSelection
   if(newOperation.machineId!=='manual'){
    const m=await tx.get(doc(db,'empresas',company,'catalogoMaquinas',newOperation.machineId))
    if(!m.exists()||m.data().ativo!==true)throw Error('Máquina não está ativa no cadastro.')
    machine=machineSelection({...m.data(),id:m.id} as CatalogMachine)
   }
   op={id:newId,ordem:Math.max(0,...ops.map(o=>o.ordem||0))+1,codigo:nextOperationCode(ops),nome:name,descricao:newOperation.description.trim().toLocaleUpperCase('pt-BR'),...machine,regulagem:'',ferramenta:'',aparelhoCodigo:'',tempoPadraoMin:null,dificuldade:'medio',pontosCriticos:[],instrucoes:[],midias:[]}
  }
  if(!op||!op.nome.trim()||!op.maquina.trim())throw Error('Informe o nome e a máquina na Ficha Técnica antes de cronometrar.')
  const old=op.chronometryPopId?await tx.get(doc(db,'empresas',company,'pops',op.chronometryPopId)):null
  const existing=old?.exists()?old.data() as PopRecord:null
  if(existing&&existing.origin?.productCode===sheet.produtoCodigo&&existing.origin.sheetRevision===sheet.numero&&existing.origin.operationId===op.id&&existing.name===op.nome&&existing.machine===op.maquina)return {record:existing,operation:op}
  const record=popFromOperation(actor,{...sheet,operacoes:newOperation?[...ops,op]:ops},op)
  record.reason='Criado na cronometragem por produto'
  const operation={...op,chronometryPopId:record.id,chronometryStudyId:null}
  const next=newOperation?[...ops,operation]:ops.map(o=>o.id===operation.id?operation:o)
  tx.set(doc(db,'empresas',company,'pops',record.id),record)
  tx.update(rev,{operacoes:next,dnaProduto:{...s.data().dnaProduto,tempoPadraoMin:operationTimeSummary(next).total},alteradoEm:serverTimestamp(),alteradoPor:uid})
  tx.update(summary,{alteradoEm:serverTimestamp(),alteradoPor:uid})
  return {record,operation}
 })
}
