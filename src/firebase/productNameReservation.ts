import {collection,doc,getDocsFromServer,type Transaction,type DocumentReference} from 'firebase/firestore'
import {db} from './config'
import {duplicateName,nameIdentity,registrationName} from '../domain/registrationText'
export async function productNameRef(company:string,name:string){
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(nameIdentity(name)))
 return doc(db,'empresas',company,'nomesProdutos',Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join(''))
}
export function requireProductName(name:string){
 const value=registrationName(name)
 if(!value)throw Error('Informe o nome da ficha técnica.')
 return value
}
/** Legacy records have no reservation. Check all existing products, including inactive/archived. */
export async function checkExistingProductName(company:string,name:string,exceptId?:string){
 const snap=await getDocsFromServer(collection(db,'empresas',company,'produtos'))
 const found=duplicateName(snap.docs.map(d=>({id:d.id,descricao:d.data().descricao})),name,exceptId)
 if(found)throw Error('Já existe uma ficha/produto com este nome ('+found.id+'). Abra a ficha existente ou escolha outro nome.')
}
export async function readNameReservation(tx:Transaction,ref:DocumentReference,code:string){
 const existing=await tx.get(ref)
 const owner=existing.data()?.produtoCodigo
 if(existing.exists()&&existing.data()?.ativo!==false&&owner!==code)throw Error('Já existe uma ficha/produto com este nome ('+String(owner)+'). Escolha outro nome.')
}
export function reserveName(tx:Transaction,ref:DocumentReference,code:string,name:string){
 tx.set(ref,{produtoCodigo:code,nome:registrationName(name),nomeNormalizado:nameIdentity(name),ativo:true})
}
