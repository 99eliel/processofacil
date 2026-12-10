
import {doc,collection,runTransaction,serverTimestamp} from 'firebase/firestore'
import {db} from './config'
import {operationTimeSummary} from '../domain/technicalEnhancements'
import {requireProductName,checkExistingProductName,productNameRef,readNameReservation,reserveName} from './productNameReservation'
import type {TechnicalRevision,Material} from '../domain/types'
type ImportPackage={schema:string;source:string;revision:Omit<TechnicalRevision,'id'|'numero'|'status'>;materials:Omit<Material,'id'>[]}
export function parseTechnicalImport(text:string):ImportPackage{
 if(text.length>700000)throw new Error('Arquivo de importação acima de 700 KB.')
 const x=JSON.parse(text) as ImportPackage,r=x?.revision
 if(x?.schema!=='pf-ficha-import-v1'||!r||typeof r.produtoCodigo!=='string'||!r.produtoCodigo.trim()||r.produtoCodigo.includes('/')||r.produtoCodigo==='.'||r.produtoCodigo==='..'||r.produtoCodigo.length>100||typeof r.produtoDescricao!=='string'||!r.produtoDescricao.trim())throw new Error('Arquivo de Ficha Técnica inválido.')
 if(!Array.isArray(x.materials)||!Array.isArray(r.operacoes)||!Array.isArray(r.bom)||!Array.isArray(r.imagens)||!Array.isArray(r.tamanhos)||!Array.isArray(r.medidas)||!Array.isArray(r.agulhasLinhas)||!Array.isArray(r.checklist)||!Array.isArray(r.anexos)||!r.dadosTecido||!r.processoCorte||!r.dnaProduto||!r.controleQualidade||!Array.isArray(r.controleQualidade.pontosCriticos)||!Array.isArray(r.controleQualidade.defeitosNaoAceitos)||!r.blocos)throw new Error('Estrutura da ficha incompleta.')
 if(x.materials.some(m=>typeof m.codigo!=='string'||!/^IMPORT-[A-Za-z0-9_-]+$/.test(m.codigo)||typeof m.descricao!=='string'||!m.descricao.trim())||new Set(x.materials.map(m=>m.codigo)).size!==x.materials.length||r.bom.some(l=>!x.materials.some(m=>m.codigo===l.materialId)))throw new Error('Materiais inválidos na importação.')
 if(r.imagens.length>6||r.imagens.some(i=>typeof i.url!=='string'||!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(i.url)))throw new Error('Use até seis imagens incorporadas JPG, PNG ou WEBP.')
 if(r.operacoes.some(o=>!o.id||typeof o.nome!=='string'||typeof o.maquina!=='string'||(o.tempoPadraoMin!==null&&(!Number.isFinite(o.tempoPadraoMin)||o.tempoPadraoMin<0))))throw new Error('Operações inválidas.')
 return x
}
export async function importTechnicalDraft(company:string,uid:string,p:ImportPackage){
 const r=p.revision,code=r.produtoCodigo.trim(),base=doc(db,'empresas',company,'produtos',code),rev=doc(base,'revisoes','001'),sum=doc(db,'empresas',company,'fichas',code)
 const name=requireProductName(r.produtoDescricao)
 await checkExistingProductName(company,name)
 const nameRef=await productNameRef(company,name)
 const mats=p.materials.map(m=>({m,ref:doc(db,'empresas',company,'materiais',m.codigo)}))
 const audit=doc(collection(db,'empresas',company,'auditoria'))
 // Only known fields enter the new draft; no imported approval or status is trusted.
 const next:TechnicalRevision={id:'001',numero:1,status:'rascunho',produtoCodigo:code,produtoDescricao:name,construcao:r.construcao??'',cliente:r.cliente??'',colecao:r.colecao??'',familia:r.familia??'',modelo:r.modelo??'',responsavelTecnico:r.responsavelTecnico??'',modelagemCodigo:r.modelagemCodigo??'',modelista:r.modelista??'',dataCriacaoDocumento:r.dataCriacaoDocumento??'',dataPilotagem:r.dataPilotagem??'',statusOrigem:r.statusOrigem??'',tamanhoBase:r.tamanhoBase??'',historicoDesenvolvimento:r.historicoDesenvolvimento??[],corteIndustrial:r.corteIndustrial,dadosTecido:r.dadosTecido,processoCorte:r.processoCorte,agulhasLinhas:r.agulhasLinhas,controleQualidade:r.controleQualidade,anexos:[],dnaProduto:{...r.dnaProduto,tempoPadraoMin:operationTimeSummary(r.operacoes).total},blocos:r.blocos,bom:r.bom,tamanhos:r.tamanhos,medidas:r.medidas,checklist:r.checklist,operacoes:r.operacoes.map(o=>({...o,aparelhoCodigo:typeof o.aparelhoCodigo==='string'?o.aparelhoCodigo:'',pop:null,midias:[]})),imagens:r.imagens.map(i=>({url:i.url,legenda:i.legenda,ordem:i.ordem,tipo:i.tipo??'outro',anotacoes:i.anotacoes??[]}))}
 await runTransaction(db,async tx=>{
 const [a,b,c,...ms]=await Promise.all([tx.get(base),tx.get(rev),tx.get(sum),...mats.map(m=>tx.get(m.ref))])
 if(a.exists()||b.exists()||c.exists())throw new Error('Já existe produto ou ficha com esta referência. Nada foi substituído.')
 await readNameReservation(tx,nameRef,code)
 if(ms.some(m=>m.exists()))throw new Error('Já existem códigos de materiais reservados para esta importação. Nada foi substituído.')
 const now=serverTimestamp()
 reserveName(tx,nameRef,code,name)
 tx.set(base,{codigo:code,descricao:next.produtoDescricao,descricaoNormalizada:next.produtoDescricao,nomeReserva:nameRef.id,classificacoes:{familia:next.familia,modelo:next.modelo},revisaoVigente:null,ultimaRevisao:1,status:'ativo',ativo:true,excluido:false,criadoEm:now,criadoPor:uid,alteradoEm:now,alteradoPor:uid})
 tx.set(rev,{...next,criadoEm:now,criadoPor:uid,alteradoEm:now,alteradoPor:uid,origemImportacao:p.source})
 tx.set(sum,{produtoCodigo:code,produtoDescricao:next.produtoDescricao,revisaoVigente:null,revisaoRascunho:1,status:'rascunho',alteradoEm:now,alteradoPor:uid})
 mats.forEach(({m,ref})=>tx.set(ref,{codigo:m.codigo,descricao:m.descricao,buscaNormalizada:m.descricao.toLocaleUpperCase('pt-BR'),categoria:m.categoria??'Aviamentos',unidade:m.unidade??'un',fornecedores:[],ativo:true,criadoEm:now,criadoPor:uid,alteradoEm:now,alteradoPor:uid}))
 tx.set(audit,{entidade:'produto',entidadeId:code,acao:'importado',resumo:code+' · Ficha REV 01 importada',uid,em:now})
 })
 return next
}
