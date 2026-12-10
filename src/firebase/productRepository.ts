import {
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  writeBatch,
  collection,
} from 'firebase/firestore'
import { db } from './config'
import {registrationName} from '../domain/registrationText'
import {requireProductName,checkExistingProductName,productNameRef,readNameReservation,reserveName} from './productNameReservation'
import { generateCode, type CodeStrategy } from '../domain/codeEngine'

export type ProductCodeInput = {
  manual?: string
  external?: string
  segmentValues?: Record<string, string>
}

export async function generateNextProductCode(
  empresaId: string,
  strategy: CodeStrategy,
  input: ProductCodeInput,
) {
  if (strategy.tipo === 'sequencial') {
    const counterRef = doc(db, 'empresas', empresaId, 'contadores', 'produtos')
    return runTransaction(db, async (transaction) => {
      const snap = await transaction.get(counterRef)
      const last = snap.exists() ? Number(snap.data().ultimo ?? 0) : 0
      const next = last + 1
      transaction.set(counterRef, {
        ultimo: next,
        alteradoEm: serverTimestamp(),
      }, { merge: true })
      return generateCode(strategy, { proximoSequencial: next })
    })
  }

  if (strategy.tipo === 'segmentado') {
    return generateCode(strategy, { valores: input.segmentValues ?? {} })
  }

  if (strategy.tipo === 'externo') {
    return generateCode(strategy, { codigoExterno: input.external ?? '' })
  }

  return generateCode(strategy, { codigoManual: input.manual ?? '' })
}

export async function createProduct(
  empresaId: string,
  uid: string,
  data: {
    codigo: string
    descricao: string
    classificacoes: Record<string, string>
  },
) {
  const descricao=requireProductName(data.descricao)
  const code=data.codigo.trim()
  await checkExistingProductName(empresaId,descricao)
  const productRef=doc(db,'empresas',empresaId,'produtos',code),nameRef=await productNameRef(empresaId,descricao)
  await runTransaction(db,async tx=>{
    const existing=await tx.get(productRef)
    if(existing.exists())throw Error('Já existe um produto com este código.')
    await readNameReservation(tx,nameRef,code)
    const now=serverTimestamp()
    reserveName(tx,nameRef,code,descricao)
    tx.set(productRef,{codigo:code,descricao,descricaoNormalizada:descricao,nomeReserva:nameRef.id,classificacoes:Object.fromEntries(Object.entries(data.classificacoes).map(([k,v])=>[k,registrationName(v)])),revisaoVigente:null,status:'ativo',ativo:true,excluido:false,criadoEm:now,criadoPor:uid,alteradoEm:now,alteradoPor:uid})
    tx.set(doc(collection(db,'empresas',empresaId,'auditoria')),{entidade:'produto',entidadeId:code,acao:'criado',resumo:code+' · '+descricao,uid,em:now})
  })
}


export async function updateProduct(
  empresaId: string,
  uid: string,
  codigo: string,
  data: {
    descricao: string
    classificacoes: Record<string, string>
  },
) {
  const descricao=requireProductName(data.descricao)
  await checkExistingProductName(empresaId,descricao,codigo)
  const productRef=doc(db,'empresas',empresaId,'produtos',codigo),nameRef=await productNameRef(empresaId,descricao)
  await runTransaction(db,async tx=>{
    const existing=await tx.get(productRef)
    if(!existing.exists())throw Error('Produto não encontrado.')
    await readNameReservation(tx,nameRef,codigo)
    const oldRef=typeof existing.data().nomeReserva==='string'&&/^[a-f0-9]{64}$/.test(existing.data().nomeReserva)?doc(db,'empresas',empresaId,'nomesProdutos',existing.data().nomeReserva):null
    const old=oldRef&&oldRef.id!==nameRef.id?await tx.get(oldRef):null
    if(oldRef&&old?.exists()&&old.data().produtoCodigo===codigo)tx.update(oldRef,{ativo:false})
    reserveName(tx,nameRef,codigo,descricao)
    const now=serverTimestamp()
    tx.update(productRef,{descricao,descricaoNormalizada:descricao,nomeReserva:nameRef.id,classificacoes:Object.fromEntries(Object.entries(data.classificacoes).map(([k,v])=>[k,registrationName(v)])),alteradoEm:now,alteradoPor:uid})
    tx.set(doc(collection(db,'empresas',empresaId,'auditoria')),{entidade:'produto',entidadeId:codigo,acao:'alterado',resumo:codigo+' · '+descricao,uid,em:now})
  })
}

export async function setProductActive(
  empresaId: string,
  uid: string,
  codigo: string,
  ativo: boolean,
) {
  const productRef = doc(db, 'empresas', empresaId, 'produtos', codigo)
  const batch = writeBatch(db)
  const now = serverTimestamp()

  batch.update(productRef, {
    ativo,
    status: ativo ? 'ativo' : 'inativo',
    alteradoEm: now,
    alteradoPor: uid,
  })

  const auditRef = doc(collection(db, 'empresas', empresaId, 'auditoria'))
  batch.set(auditRef, {
    entidade: 'produto',
    entidadeId: codigo,
    acao: ativo ? 'reativado' : 'inativado',
    resumo: codigo,
    uid,
    em: now,
  })

  await batch.commit()
}


export async function setProductDeleted(
  empresaId: string,
  uid: string,
  codigo: string,
  excluido: boolean,
) {
  const productRef = doc(db, 'empresas', empresaId, 'produtos', codigo)
  const existing = await getDoc(productRef)
  if (!existing.exists()) throw new Error('Produto não encontrado.')

  const batch = writeBatch(db)
  const now = serverTimestamp()
  batch.update(productRef, {
    excluido,
    excluidoEm: excluido ? now : null,
    excluidoPor: excluido ? uid : '',
    alteradoEm: now,
    alteradoPor: uid,
  })

  const auditRef = doc(collection(db, 'empresas', empresaId, 'auditoria'))
  batch.set(auditRef, {
    entidade: 'produto',
    entidadeId: codigo,
    acao: excluido ? 'excluido' : 'restaurado',
    resumo: codigo,
    uid,
    em: now,
  })

  await batch.commit()
}
