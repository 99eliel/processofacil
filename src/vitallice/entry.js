import {auth,db,storage} from '../firebase/config'
import {collection,doc,getDocFromServer,onSnapshot,runTransaction,serverTimestamp} from 'firebase/firestore'
import {onAuthStateChanged,signInWithEmailAndPassword,signOut} from 'firebase/auth'
import {ref,uploadBytes,getDownloadURL} from 'firebase/storage'
import {makeOrderSnapshot,nextOrderNumber,positiveQuantity,validateRevision,isOpenOrder,reservationOf,reservationTargets,reserveMaterial,stockMovement} from './industrial.mjs'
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
 const audit=(tx,action,c,id,stamp=new Date().toISOString())=>{
  const a={id:'audit-'+crypto.randomUUID(),kind:'audit',action,collection:c,target:id,by:s.uid,upd:stamp};
  tx.set(documentRef('cfg',a.id),envelope(a));
 };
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
     return {...x,id:ids[i],qtd:Number(x.qtd),num:n,upd:stamp,status:"Rascunho",hist:[{f:"Rascunho",em:stamp,por:s.uid}],fichaSnapshot:makeOrderSnapshot(JSON.parse(products[i].data().payload)),fichaCongeladaEm:null};
    });
    const counter={id:'sequencia-op',ultimo:n,upd:stamp};
    tx.set(seqRef,envelope(counter));records.forEach(o=>{tx.set(documentRef('op',o.id),envelope(o));audit(tx,'criar rascunho','op',o.id,stamp)});
    let updatedPedido=null;
    if(pedido){updatedPedido={...pedido,status:'Em produção',opsGeradas:records.map(o=>o.id),upd:stamp};tx.set(pedRef,envelope(updatedPedido))}
    return {records,pedido:updatedPedido,counter};
   });
  },
  async approveProduct(product){
   const r=documentRef('prod',product.id), revId='revision-'+crypto.randomUUID(), revRef=documentRef('cfg',revId);
   return runTransaction(db,async tx=>{
    current(s);const d=await tx.get(r);if(!d.exists()||d.data().upd!==product.upd)throw Error('Ficha alterada. Atualize antes de aprovar.');
    const p=JSON.parse(d.data().payload);validateRevision(p);p.ops=p.ops.map(o=>({...o,operationId:o.operationId||crypto.randomUUID()}));
    const stamp=new Date().toISOString(),n=(Number(p.revisionNumber)||0)+1;
    const updated={...p,approvedRevisionId:revId,revisionNumber:n,approvedAt:stamp,approvedBy:s.uid,upd:stamp};
    const revision={id:revId,kind:'revision',productId:p.id,number:n,approvedBy:s.uid,approvedAt:stamp,upd:stamp,snapshot:makeOrderSnapshot({...p,versao:String(n)})};
    tx.set(revRef,envelope(revision));tx.set(r,envelope(updated));audit(tx,'aprovar revisão','prod',p.id,stamp);return {product:updated,revision};
   });
  },
  async releaseOrder(order){
   const r=documentRef('op',order.id);
   return runTransaction(db,async tx=>{
    current(s);const d=await tx.get(r);if(!d.exists()||d.data().upd!==order.upd)throw Error('OP alterada. Atualize a tela.');
    const o=JSON.parse(d.data().payload);if(o.status!=='Rascunho')throw Error('Somente rascunhos podem ser liberados.');
    const pd=await tx.get(documentRef('prod',o.prod));if(!pd.exists())throw Error('Ficha não encontrada.');
    const p=JSON.parse(pd.data().payload);if(!p.approvedRevisionId)throw Error('Aprove uma revisão da ficha antes de liberar a OP.');
    const rd=await tx.get(documentRef('cfg',p.approvedRevisionId));if(!rd.exists())throw Error('Revisão aprovada não encontrada.');
    const rev=JSON.parse(rd.data().payload);if(rev.productId!==p.id)throw Error('Revisão incompatível.');
    validateRevision(rev.snapshot);
    const ids=[...new Set((rev.snapshot.mats||[]).map(m=>m.mat))];if(ids.length>100)throw Error('Ficha com mais de 100 materiais; subdivida a OP.');
    const [settings,...materials]=await Promise.all([tx.get(documentRef('cfg','geral')),...ids.map(id=>tx.get(documentRef('mat',id)))]);
    const costRows=(rev.snapshot.mats||[]).map(m=>{const md=materials[ids.indexOf(m.mat)],v=md?.exists()?JSON.parse(md.data().payload).custo:null;return {mat:m.mat,qtd:Number(m.cons)*Number(o.qtd),unit:v!=null&&Number.isFinite(Number(v))&&Number(v)>=0?Number(v):null}});
    const rate=settings.exists()?(JSON.parse(settings.data().payload).custoMin??.35):.35;
    const costPlan={materials:costRows,minutes:rev.snapshot.ops.reduce((n,x)=>n+Number(x.tp),0)*Number(o.qtd),rate:rate!=null&&Number.isFinite(Number(rate))&&Number(rate)>=0?Number(rate):null};
    const stamp=new Date().toISOString(),updated={...o,costPlan,status:'Estoque de M.P.',fichaSnapshot:rev.snapshot,revisionId:rev.id,fichaCongeladaEm:stamp,upd:stamp,hist:[...(o.hist||[]),{f:'Estoque de M.P.',em:stamp,por:s.uid}]};
    tx.set(r,envelope(updated));audit(tx,'liberar OP','op',o.id,stamp);return updated;
   });
  },
  async confirmFinished(order,q,observed,reason){
   const r=documentRef('op',order.id);
   return runTransaction(db,async tx=>{
    current(s);const d=await tx.get(r);if(!d.exists()||d.data().upd!==order.upd)throw Error('OP atualizada.');
    const o=JSON.parse(d.data().payload);if(!isOpenOrder(o)||!o.selosCostura||o.apontMode!=='selo')throw Error('Confirmação exclusiva para OP aberta com selos de costura.');
    const previous=Math.max(Number(o.finalPieces)||0,Number(observed)||0);
    if(!positiveQuantity(q)||previous+q>Number(o.qtd))throw Error('Quantidade acima do saldo final.');
    const stamp=new Date().toISOString(),updated={...o,finalPieces:previous+q,upd:stamp,finalHistory:[...(o.finalHistory||[]),{q,reason,at:stamp,by:s.uid}]};
    tx.set(r,envelope(updated));audit(tx,'confirmar peças acabadas','op',o.id,stamp);return updated;
   });
  },
  async setReservations(order,mode,observations,moves,reason=''){
   const or=documentRef('op',order.id);
   return runTransaction(db,async tx=>{
    current(s);const od=await tx.get(or);if(!od.exists()||od.data().upd!==order.upd)throw Error('OP alterada. Sincronize os dados.');
    const o=JSON.parse(od.data().payload);if(mode==='reserve'&&!isOpenOrder(o))throw Error('OP não está aberta.');
    if(!['reserve','release'].includes(mode))throw Error('Ação inválida.');
    const targets=mode==='reserve'?reservationTargets(o,moves):[],ids=[...new Set([...targets.map(x=>x.mat),...(o.reservations||[]).map(x=>x.mat)])];
    if(ids.length>100)throw Error('Limite de 100 materiais por reserva.');
    const docs=await Promise.all(ids.map(id=>tx.get(documentRef('mat',id))));
    const stamp=new Date(Math.max(Date.now(),(Date.parse(o.upd)||0)+1)).toISOString();
    const materials=docs.map((d,i)=>{const id=ids[i],obs=observations.find(x=>x.id===id);if(!d.exists()||!obs||d.data().upd!==obs.upd)throw Error('Material alterado ou não encontrado. Sincronize.');
      return {...reserveMaterial(JSON.parse(d.data().payload),obs.physical,obs.reserved,reservationOf(o,id),targets.find(x=>x.mat===id)?.qtd||0),upd:stamp}});
    const updated={...o,reservations:targets.filter(x=>x.qtd>1e-7),reservationUpdatedAt:stamp,upd:stamp};
    for(const m of materials)tx.set(documentRef('mat',m.id),envelope(m));
    tx.set(or,envelope(updated));audit(tx,mode==='reserve'?'reservar material':'liberar reserva','op',o.id,stamp);
    return {order:updated,materials};
   });
  },
  async registerMovement(record,material,balance,newCost,observedReserved,observedOrder=null,original=null){
   current(s);const mr=documentRef('mat',record.mat),rr=documentRef('mov',record.id),or=record.op?documentRef('op',record.op):null,orig=original?documentRef('mov',original.id):null;
   return runTransaction(db,async tx=>{
    current(s);const [md,rd,od,src]=await Promise.all([tx.get(mr),tx.get(rr),or?tx.get(or):Promise.resolve(null),orig?tx.get(orig):Promise.resolve(null)]);
    if(!md.exists()||md.data().upd!==material?.upd||rd.exists())throw Error('Material atualizado. Sincronize o estoque.');
    const mat=JSON.parse(md.data().payload),o=od?.exists()?JSON.parse(od.data().payload):null;
    if(or&&(!isOpenOrder(o)||o.upd!==observedOrder?.upd))throw Error('OP não está aberta ou foi alterada. Sincronize.');
    const q=Number(record.qtd),own=reservationOf(o,mat.id);
    let returnSource=null;
    if(orig){
     if(!src.exists()||src.data().upd!==original.upd)throw Error('Saída original alterada.');
     const x=JSON.parse(src.data().payload);
     if(x.tipo!=='S'||x.mat!==mat.id||x.op!==record.op||record.tipo!=='E'||q>Number(x.qtd)-Number(x.returnedQty||0)+1e-7||!Number.isFinite(Number(x.custoUnit))||x.custoUnit==null)throw Error('Devolução incompatível com a saída original.');
     returnSource=x;
    }else if(or&&record.tipo==='E')throw Error('Vincule a devolução à saída original.');
    const result=stockMovement(mat,balance,observedReserved,own,record.tipo,q);
    const stamp=new Date(Math.max(Date.now(),(Date.parse(mat.upd)||0)+1,(Date.parse(o?.upd)||0)+1)).toISOString(),updated={...result.material,upd:stamp};
    if(record.tipo==='E'&&!returnSource&&Number(newCost)<0)throw Error('Custo unitário não pode ser negativo.');
    if(record.tipo==='E'&&!returnSource&&Number(newCost)>0)updated.custo=Number(newCost);
    const unit=returnSource?Number(returnSource.custoUnit):updated.custo==null?null:Number(updated.custo);
    const move={...record,custoUnit:Number.isFinite(unit)&&unit>=0?unit:null,upd:stamp};
    if(returnSource)tx.set(orig,envelope({...returnSource,returnedQty:Number(returnSource.returnedQty||0)+q,upd:stamp}));
    tx.set(mr,envelope(updated));tx.set(rr,envelope(move));audit(tx,'movimentar estoque','mov',move.id,stamp);
    const order=o?{...o,reservations:[...(o.reservations||[]).filter(x=>x.mat!==mat.id),...(result.own>1e-7?[{mat:mat.id,qtd:result.own}]:[])],upd:stamp}:null;
    if(order)tx.set(or,envelope(order));
    return {material:updated,movement:move,order,original:returnSource?{...returnSource,returnedQty:Number(returnSource.returnedQty||0)+q,upd:stamp}:null};
   });
  },
  async logActualLabor(order,minutes,reason,reverseIndex=null){
    const or=documentRef('op',order.id);
    return runTransaction(db,async tx=>{
      current(s);const [od,settings]=await Promise.all([tx.get(or),tx.get(documentRef('cfg','geral'))]);
      if(!od.exists()||od.data().upd!==order.upd)throw Error('OP alterada.');
      const o=JSON.parse(od.data().payload);
      if(!isOpenOrder(o)||o.apontMode!=='selo'||!String(reason).trim())throw Error('Informe observação para OP aberta com selos.');
      let delta=minutes,original=null;
      if(reverseIndex!=null){original=(o.laborActual||[])[reverseIndex];if(!original||original.minutes<=0||(o.laborActual||[]).some(x=>x.reverseIndex===reverseIndex))throw Error('Lançamento já corrigido ou inválido.');delta=-original.minutes;}
      else if(!Number.isFinite(minutes)||minutes<=0)throw Error('Informe minutos reais positivos.');
      const rate=original?original.rate:Number(settings.exists()?(JSON.parse(settings.data().payload).custoMin??.35):.35);if(!Number.isFinite(rate)||rate<0)throw Error('Configure o custo do minuto.');
      const stamp=new Date(Math.max(Date.now(),(Date.parse(o.upd)||0)+1)).toISOString();
      const next={...o,laborActual:[...(o.laborActual||[]),{minutes:delta,rate,reason,by:s.uid,at:stamp,...(reverseIndex!=null?{reverseIndex}:{})}],upd:stamp};tx.set(or,envelope(next));audit(tx,reverseIndex!=null?'estornar mão de obra real':'registrar mão de obra real','op',o.id,stamp);return next;
    });
  },
  async correctFinished(order,q,reason){
    const or=documentRef('op',order.id);
    return runTransaction(db,async tx=>{
      current(s);const od=await tx.get(or);if(!od.exists()||od.data().upd!==order.upd)throw Error('OP alterada.');
      const o=JSON.parse(od.data().payload);if(!isOpenOrder(o)||!positiveQuantity(q)||q>Number(o.finalPieces||0)||!String(reason).trim())throw Error('Quantidade ou motivo inválido; reabra a OP se concluída.');
      const stamp=new Date(Math.max(Date.now(),(Date.parse(o.upd)||0)+1)).toISOString();
      const next={...o,finalPieces:Number(o.finalPieces)-q,finalHistory:[...(o.finalHistory||[]),{q:-q,reason,at:stamp,by:s.uid}],upd:stamp};tx.set(or,envelope(next));audit(tx,'corrigir acabamento','op',o.id,stamp);return next;
    });
  },
  async reverseProduction(record,order,reason){
   const ar=documentRef('apont',record.id),or=order?documentRef('op',order.id):null;
   return runTransaction(db,async tx=>{
    current(s);const ad=await tx.get(ar),od=or?await tx.get(or):null;
    if(!ad.exists()||ad.data().upd!==record.upd)throw Error('Apontamento alterado.');
    const a=JSON.parse(ad.data().payload);if(a.estornado)throw Error('Apontamento já estornado.');
    if(or&&(!od.exists()||od.data().upd!==order.upd))throw Error('OP alterada.');
    const o=od?JSON.parse(od.data().payload):null;
    if(o&&!isOpenOrder(o))throw Error('Reabra a OP antes de estornar.');
    const stamp=new Date().toISOString(),updated={...a,estornado:true,motivoEstorno:reason,estornadoEm:stamp,estornadoPor:s.uid,upd:stamp};
    tx.set(ar,envelope(updated));
    const op=o?{...o,apontManual:a.selo?o.apontManual||0:Math.max(0,Number(o.apontManual||0)-Number(a.pecas||0)),upd:stamp}:null;
    if(op)tx.set(or,envelope(op));audit(tx,'estornar','apont',a.id,stamp);return {record:updated,order:op};
   });
  },
  async registerProduction(record,previousOrder,legacyEntries){
   current(s);const mode=record.selo?'selo':'manual', q=Number(record.pecas), defects=Number(record.defeitos)||0;
   if(!Number.isSafeInteger(q)||q<0||!Number.isSafeInteger(defects)||defects<0||q+defects<=0)throw Error('Informe quantidades inteiras não negativas.');if(mode==='manual'&&(!Number.isFinite(Number(record.minutos))||Number(record.minutos)<=0))throw Error('Informe minutos reais positivos para o apontamento manual.')
   const opRef=documentRef('op',record.op),apRef=documentRef('apont',record.id);
   return runTransaction(db,async tx=>{
    current(s);const [opDoc,apDoc,settings]=await Promise.all([tx.get(opRef),tx.get(apRef),tx.get(documentRef('cfg','geral'))]);
    if(apDoc.exists()){const prior=JSON.parse(apDoc.data().payload);if(!record.selo||!prior.estornado)throw Error('Este lançamento já foi registrado.');record={...record,estornos:[...(prior.estornos||[]),{...prior,estornos:undefined}]};}
    if(!opDoc.exists()||opDoc.data().upd!==previousOrder?.upd)throw Error('OP atualizada por outro usuário. Aguarde a sincronização e tente novamente.');
    const op=JSON.parse(opDoc.data().payload);
    if(!isOpenOrder(op))throw Error('OP precisa estar liberada e aberta.');
    const legacyModes=new Set(legacyEntries.map(a=>a.selo?'selo':'manual'));
    if(legacyModes.size>1||legacyModes.size&& !legacyModes.has(mode)||op.apontMode&&op.apontMode!==mode)throw Error('Não misture selos e apontamentos manuais nesta OP.');
    const previous=Math.max(Number(op.apontManual)||0,legacyEntries.filter(a=>!a.selo).reduce((n,a)=>n+(Number(a.pecas)||0),0));
    if(mode==='manual'&&previous+q>Number(op.qtd))throw Error('Quantidade acima do saldo da OP.');
    const updated={...op,apontMode:mode,apontManual:mode==='manual'?previous+q:previous,upd:new Date(Math.max(Date.now(),(Date.parse(op.upd)||0)+1)).toISOString()};
    if(mode==='manual'){const rate=Number(settings.exists()?(JSON.parse(settings.data().payload).custoMin??.35):.35);if(!Number.isFinite(rate)||rate<0)throw Error('Configure o custo do minuto.');record={...record,custoMinuto:rate}}
    tx.set(apRef,envelope(record));tx.set(opRef,envelope(updated));audit(tx,'apontar','apont',record.id);return {order:updated,record};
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
       if(c==='op'&&before.exists()){const prior=JSON.parse(old.payload);if(['Cancelada','Concluída'].includes(obj.status)&&(prior.reservations||[]).some(x=>Number(x.qtd)>1e-7))throw Error('Libere as reservas de estoque antes de encerrar a OP.');if(JSON.stringify(prior.reservations||[])!==JSON.stringify(obj.reservations||[]))throw Error('Use a função de reserva para alterar o estoque.')}
       if(c==='mat'&&before.exists()){const prior=JSON.parse(old.payload);if(Number(obj.reservedLedger||0)!==Number(prior.reservedLedger||0)||obj.stockLedger!==prior.stockLedger)throw Error('Use movimentações de estoque para corrigir o saldo.')}
       if(before.exists()&&['revision','audit'].includes(JSON.parse(old.payload).kind))throw Error('Registro histórico protegido.');
       if(before.exists()&&(old.upd!==expected||expected===null)||!before.exists()&&expected!==null)throw Error('Registro alterado por outro usuário. Atualize a tela e tente novamente.')
       tx.set(r,{id,upd:obj.upd,payload,updatedBy:s.uid,updatedAt:serverTimestamp()});if(obj.kind!=='audit')audit(tx,before.exists()?'editar':'criar',c,id,obj.upd)
      })
     },
     async delete(expected){current(s);await runTransaction(db,async tx=>{const before=await tx.get(r);if(!before.exists())return;if(['revision','audit'].includes(JSON.parse(before.data().payload).kind))throw Error('Registro histórico protegido.');if(before.data().upd!==expected)throw Error('Registro foi alterado. Atualize a tela antes de excluir.');tx.delete(r);audit(tx,'excluir',c,id)})}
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
  window.pfV2={company,uid:user.uid,db:adapter(s),block,downloads:{save:async arg=>{current(s);download(arg)}},assets:{uploadModel:async file=>{
   current(s);if(!(file instanceof Blob)||file.size>50*1024*1024||file.size<12)throw Error('Modelo inválido ou acima de 50 MB.');
   const bytes=new Uint8Array(await file.slice(0,12).arrayBuffer());if(String.fromCharCode(...bytes.slice(0,4))!=='glTF')throw Error('Arquivo GLB inválido.');
   const id=crypto.randomUUID(),path='vitalliceV2/'+company+'/models/'+id+'.glb',target=ref(storage,path);
   await uploadBytes(target,file,{contentType:'model/gltf-binary'});return {id,path};
  },modelUrl:async path=>{current(s);if(!path.startsWith('vitalliceV2/'+company+'/models/'))throw Error('Modelo fora desta empresa.');return getDownloadURL(ref(storage,path))},upload:async blob=>{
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
