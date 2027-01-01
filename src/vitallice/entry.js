import {auth,db,storage} from '../firebase/config'
import {collection,doc,getDocFromServer,onSnapshot,runTransaction,serverTimestamp} from 'firebase/firestore'
import {onAuthStateChanged,signInWithEmailAndPassword,signOut} from 'firebase/auth'
import {ref,uploadBytes,getDownloadURL} from 'firebase/storage'
import {makeOrderSnapshot,nextOrderNumber,positiveQuantity} from './industrial.mjs'
import {validCompanyCode} from '../domain/accessProfiles'

const gate=document.getElementById('v2-access'),form=document.getElementById('v2-login'),status=document.getElementById('v2-access-status'),app=document.getElementById('v2-app')
let session=null,starting=false,loaded=false
const allowed=new Set(['cfg','celula','colab','operacao','equip','fase','cli','forn','mat','prod','ped','op','mov','apont','pres'])
const unsubs=[]
function block(message){
 for(const stop of unsubs.splice(0))stop()
 document.querySelectorAll('dialog[open]').forEach(d=>d.close());app.hidden=true;gate.hidden=false;status.textContent=message
 form.querySelector('button').disabled=false;session=null
}
function current(s){if(session!==s||auth.currentUser?.uid!==s.uid)throw Error('Sessão encerrada. Entre novamente.')}
function validId(v){return typeof v==='string'&&v.length>0&&v.length<=150&&!/[\/\\\x00-\x1f]/.test(v)&&v!=='.'&&v!=='..'&&!/^__.*__$/.test(v)}
function adapter(s){
 const documentRef=(c,id)=>{current(s);if(!allowed.has(c)||!validId(id))throw Error('Registro inválido.');return doc(db,'vitalliceV2',s.company,c,id)}
 const envelope=(obj)=>{const payload=JSON.stringify(obj);if(new TextEncoder().encode(payload).length>600000)throw Error('Registro acima de 600 KB.');return {id:obj.id,upd:obj.upd,payload,updatedBy:s.uid,updatedAt:serverTimestamp()}}
 return {
  // A single transaction allocates every number and creates the order(s) with the
  // current server-side product snapshot. No partial order generation.
  async createOrders(drafts, observedMax, pedido=null){
   current(s);if(!drafts.length||drafts.length>100||drafts.some(x=>!positiveQuantity(x.qtd)||!validId(x.prod)))throw Error('Informe produtos e quantidades inteiras positivas (até 100 itens).')
   const seqRef=documentRef('cfg','sequencia-op');
   const ids=drafts.map(()=>crypto.randomUUID());
   return runTransaction(db,async tx=>{
    current(s);const seq=await tx.get(seqRef);
    const pedRef=pedido?documentRef('ped',pedido.id):null;
    const pedDoc=pedRef?await tx.get(pedRef):null;
    if(pedido&&(!pedDoc.exists()||pedDoc.data().upd!==pedido.upd))throw Error('Pedido alterado por outro usuário. Atualize a tela.')
    if(pedDoc&&JSON.parse(pedDoc.data().payload).opsGeradas)throw Error('As OPs deste pedido já foram geradas.')
    const products=await Promise.all(drafts.map(x=>tx.get(documentRef('prod',x.prod))));
    const stamp=new Date().toISOString();let n=Math.max(Number(observedMax)||0,seq.exists()?Number(JSON.parse(seq.data().payload).ultimo)||0:0);
    const records=drafts.map((x,i)=>{
     if(!products[i].exists())throw Error('Ficha técnica não encontrada.');
     n=nextOrderNumber(n,0);
     return {...x,id:ids[i],qtd:Number(x.qtd),num:n,upd:stamp,fichaSnapshot:makeOrderSnapshot(JSON.parse(products[i].data().payload)),fichaCongeladaEm:stamp};
    });
    const counter={id:'sequencia-op',ultimo:n,upd:stamp};
    tx.set(seqRef,envelope(counter));records.forEach(o=>tx.set(documentRef('op',o.id),envelope(o)));
    let updatedPedido=null;
    if(pedido){updatedPedido={...pedido,status:'Em produção',opsGeradas:records.map(o=>o.id),upd:stamp};tx.set(pedRef,envelope(updatedPedido))}
    return {records,pedido:updatedPedido,counter};
   });
  },
  async registerProduction(record,previousOrder,legacyEntries){
   current(s);const mode=record.selo?'selo':'manual', q=Number(record.pecas), defects=Number(record.defeitos)||0;
   if(!Number.isSafeInteger(q)||q<0||!Number.isSafeInteger(defects)||defects<0||q+defects<=0)throw Error('Informe quantidades inteiras não negativas.')
   const opRef=documentRef('op',record.op),apRef=documentRef('apont',record.id);
   return runTransaction(db,async tx=>{
    current(s);const [opDoc,apDoc]=await Promise.all([tx.get(opRef),tx.get(apRef)]);
    if(apDoc.exists())throw Error('Este lançamento já foi registrado.');
    if(!opDoc.exists()||opDoc.data().upd!==previousOrder?.upd)throw Error('OP atualizada por outro usuário. Aguarde a sincronização e tente novamente.');
    const op=JSON.parse(opDoc.data().payload);
    if(op.status==='Concluída')throw Error('OP já concluída.');
    const legacyModes=new Set(legacyEntries.map(a=>a.selo?'selo':'manual'));
    if(legacyModes.size>1||legacyModes.size&& !legacyModes.has(mode)||op.apontMode&&op.apontMode!==mode)throw Error('Não misture selos e apontamentos manuais nesta OP.');
    const previous=Math.max(Number(op.apontManual)||0,legacyEntries.filter(a=>!a.selo).reduce((n,a)=>n+(Number(a.pecas)||0),0));
    if(mode==='manual'&&previous+q>Number(op.qtd))throw Error('Quantidade acima do saldo da OP.');
    const updated={...op,apontMode:mode,apontManual:mode==='manual'?previous+q:previous,upd:new Date(Math.max(Date.now(),(Date.parse(op.upd)||0)+1)).toISOString()};
    tx.set(apRef,envelope(record));tx.set(opRef,envelope(updated));return updated;
   });
  },
  collection(c){current(s);if(!allowed.has(c))throw Error('Coleção inválida.')
   return {
    doc(id){const r=documentRef(c,id);return {
     async set(obj,expected){
      current(s);if(obj.id!==id||typeof obj.upd!=='string')throw Error('Registro inválido.')
      const payload=JSON.stringify(obj)
      if(new TextEncoder().encode(payload).length>600000)throw Error('Registro acima de 600 KB.')
      await runTransaction(db,async tx=>{
       current(s);const before=await tx.get(r);const old=before.data()
       if(before.exists()&&(old.upd!==expected||expected===null)||!before.exists()&&expected!==null)throw Error('Registro alterado por outro usuário. Atualize a tela e tente novamente.')
       tx.set(r,{id,upd:obj.upd,payload,updatedBy:s.uid,updatedAt:serverTimestamp()})
      })
     },
     async delete(expected){current(s);await runTransaction(db,async tx=>{const before=await tx.get(r);if(!before.exists())return;if(before.data().upd!==expected)throw Error('Registro foi alterado. Atualize a tela antes de excluir.');tx.delete(r)})}
    }},
    onSnapshot(next,error){const stop=onSnapshot(collection(db,'vitalliceV2',s.company,c),{includeMetadataChanges:true},snap=>{
      if(session!==s||snap.metadata.fromCache)return
      try{next({docs:snap.docs.map(d=>({id:d.id,data:()=>{const value=JSON.parse(d.data().payload);if(value.id!==d.id)throw Error('Registro inválido no Firebase');return value}}))})}catch(e){error(e)}
     },error);unsubs.push(stop);return stop}
   }
  }
 }
}
function download({filename,data}){
 const blob=data instanceof Blob?data:new Blob([data],{type:filename.endsWith('.html')?'text/html;charset=utf-8':'application/octet-stream'})
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000)
}
async function openCompany(user,company){
 if(starting||loaded)return
 starting=true;form.querySelector('button').disabled=true;status.textContent='Verificando autorização da empresa…'
 try{
  if(!validCompanyCode(company))throw Error('Informe o código da empresa.')
  const m=await getDocFromServer(doc(db,'empresas',company,'membros',user.uid))
  if(!m.exists()||m.data().ativo!==true||!Array.isArray(m.data().perfis)||!m.data().perfis.includes('admin'))throw Error('Nesta fase, somente administradores da empresa podem acessar.')
  const c=await getDocFromServer(doc(db,'empresas',company))
  if(!c.exists()||c.data().ativo===false)throw Error('Empresa inexistente ou inativa.')
  if(auth.currentUser?.uid!==user.uid)throw Error('Sessão encerrada.')
  // Verify server-side V2 rules before showing any of the company screens.
  await getDocFromServer(doc(db,'vitalliceV2',company,'cfg','geral'))
  const s={company,uid:user.uid};session=s
  window.pfV2={company,db:adapter(s),block,downloads:{save:async arg=>{current(s);download(arg)}},assets:{upload:async blob=>{
   current(s);if(!(blob instanceof Blob)||!['image/jpeg','image/png','image/webp'].includes(blob.type)||blob.size>5*1024*1024)throw Error('Foto inválida ou acima de 5 MB.')
   const id=crypto.randomUUID(),target=ref(storage,'vitalliceV2/'+company+'/images/'+id)
   await uploadBytes(target,blob,{contentType:blob.type});return {id,url:await getDownloadURL(target)}
  }}}
  document.getElementById('v2-company').textContent=(c.data().nomeFantasia||company)+' · versão de teste'
  localStorage.setItem('pf-v2-company-'+user.uid,company)
  // Also watch account membership so revocation closes the visible data.
  unsubs.push(onSnapshot(doc(db,'empresas',company,'membros',user.uid),snap=>{if(!snap.exists()||snap.data().ativo!==true||!snap.data().perfis?.includes('admin'))block('Acesso revogado.')},()=>block('Não foi possível confirmar o acesso.')))
  gate.hidden=true;app.hidden=false;loaded=true;await import('./erp.js')
 }catch(e){block('Não foi possível abrir: '+(e.code==='permission-denied'?'as regras da V2 ainda precisam ser publicadas ou o acesso foi negado.':e.message))}
 finally{starting=false;form.querySelector('button').disabled=false}
}
form.addEventListener('submit',async e=>{
 e.preventDefault();const data=new FormData(form),company=String(data.get('company')).trim().toLowerCase()
 if(loaded){location.reload();return}
 form.querySelector('button').disabled=true;status.textContent='Entrando…'
 try{const user=auth.currentUser??(await signInWithEmailAndPassword(auth,String(data.get('email')).trim(),String(data.get('password')))).user;form.elements.password.value='';markSigned(user);await openCompany(user,company)}
 catch{status.textContent='Não foi possível entrar. Confira e-mail e senha.'}finally{form.querySelector('button').disabled=false}
})
function markSigned(user){document.getElementById('v2-gate-exit').hidden=!user;form.elements.email.required=!user;form.elements.password.required=!user;form.elements.email.readOnly=!!user;form.elements.email.value=user?.email||'';form.elements.password.hidden=!!user;form.elements.password.parentElement.hidden=!!user}
onAuthStateChanged(auth,user=>{
 if(!user){if(loaded)block('Sessão encerrada. Recarregue para entrar.');else{markSigned(null);status.textContent='Use sua conta do Processo Fácil.'}return}
 markSigned(user);status.textContent='Sessão autenticada. Informe a empresa.'
 const saved=localStorage.getItem('pf-v2-company-'+user.uid)||localStorage.getItem('pf-company-'+user.uid)
 if(saved&&validCompanyCode(saved)&&!form.elements.company.value)form.elements.company.value=saved
})
document.getElementById('v2-exit').onclick=async()=>{block('Encerrando sessão…');await signOut(auth);location.reload()}

document.getElementById('v2-gate-exit').onclick=async()=>{await signOut(auth);location.reload()};
