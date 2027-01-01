// Pure V2 business rules. Existing stored times are not recalculated automatically.
export const clone = value => JSON.parse(JSON.stringify(value));
export function observations(value) {
  const parts = Array.isArray(value) ? value : String(value ?? '').trim().split(/[\s;]+/);
  return parts.map(x => Number(String(x).replace(',', '.'))).filter(x => Number.isFinite(x) && x > 0);
}
export function timeStudy(value, filter, allowance = filter) {
  const samples = observations(value);
  const validRate = x => Number.isFinite(x) && x >= 0 && x <= 1;
  if (!samples.length || !validRate(filter) || !validRate(allowance)) return {samples,accepted:[],rejected:samples,mean:0,standard:0};
  const mean = samples.reduce((a,b)=>a+b,0)/samples.length;
  // Zero disables rejection. Boundaries are inclusive.
  const accepted = samples.filter(x => filter === 0 || Math.abs(x-mean) <= mean*filter + 1e-9);
  const rejected = samples.filter(x => !accepted.includes(x));
  const standard = accepted.length ? accepted.reduce((a,b)=>a+b,0)/accepted.length/60*(1+allowance) : 0;
  return {samples,accepted,rejected,mean,standard};
}
export function makeOrderSnapshot(product) {
  if (!product?.id) throw Error('Ficha técnica não encontrada.');
  const {id,ref,desc,versao,status,upd,fotoUrl,fotoData,ops=[],mats=[],maquinas=[],agulhas=[],grade,tamBase,tecido,corte,qualidade} = product;
  return clone({id,ref,desc,versao,status,sourceUpdatedAt:upd,fotoUrl,fotoData,ops,mats,maquinas,agulhas,grade,tamBase,tecido,corte,qualidade});
}
export function productForOrder(order, liveProduct) { return order?.fichaSnapshot || liveProduct; }
export function positiveQuantity(q) {return Number.isSafeInteger(Number(q)) && Number(q)>0;}
export function nextOrderNumber(counter, observed) {
  const n = Math.max(0, Number(counter)||0, Number(observed)||0)+1;
  if(!Number.isSafeInteger(n)||n>999999) throw Error('Limite da numeração de OP atingido.');
  return n;
}
export function effectiveCapacity(people, minutes, efficiency) {
  const p=Number(people), m=Number(minutes), e=Number(efficiency);
  return Number.isFinite(p)&&Number.isFinite(m)&&Number.isFinite(e)&&p>0&&m>0&&e>0&&e<=1?p*m*e:0;
}
export function operationRemaining(order,operation,entries) {
  const quantity = Math.max(0,Number(order.qtd)||0);
  const done = entries.filter(a=>a.op===order.id&&!a.estornado&&(!a.selo||Number(a.seq)===Number(operation.seq))).reduce((s,a)=>s+Math.max(0,Number(a.pecas)||0),0);
  return Math.max(0,quantity-done);
}

// Revision content excludes mutable administrative/layout metadata.
export function revisionContent(p) {
  const copy=clone(p);
  for(const k of ['upd','approvedRevisionId','approvedAt','approvedBy','revisionNumber','layout','layoutLivre','modelo3d'])delete copy[k];
  return copy;
}
export function reviewFingerprint(p) {return JSON.stringify(revisionContent(p));}
export function validateRevision(p) {
  if(!p?.id||!String(p.ref||'').trim()||!p.ops?.length)throw Error('Ficha sem referência ou operações.');
  const seq=p.ops.map(o=>Number(o.seq));
  if(new Set(seq).size!==seq.length||seq.some(n=>!Number.isInteger(n)||n<1||n>9999)||p.ops.some(o=>!String(o.op||'').trim()||!Number.isFinite(Number(o.tp))||Number(o.tp)<=0))throw Error('Todas as operações precisam de sequência única e tempo padrão positivo.');
  if((p.mats||[]).some(m=>!m.mat||!Number.isFinite(Number(m.cons))||Number(m.cons)<0))throw Error('Revise o consumo de materiais.');
}
export function elapsedMs(session,now=Date.now()) {
  return Math.max(0,Number(session.elapsed)||0)+(session.startedAt?Math.max(0,now-Number(session.startedAt)):0);
}
export function cycleStudy(cycles,filter,allowance) {
  return timeStudy(cycles.filter(c=>!c.excluded).map(c=>c.seconds),filter,allowance);
}
export const isOpenOrder=o=>!!o&&!['Rascunho','Cancelada','Concluída'].includes(o.status);
export function machineLoad(orders,products,entries,equipment,minutes,efficiency,days=1) {
  const norm=s=>String(s||'').trim().toUpperCase();
  const map=new Map();
  for(const o of orders.filter(isOpenOrder)){
    const p=productForOrder(o,products.find(p=>p.id===o.prod));
    for(const op of p?.ops||[]){
      const key=norm(op.maq)||'SEM MÁQUINA DEFINIDA';
      const g=map.get(key)||{name:key,minutes:0,missingTimes:0};
      const q=operationRemaining(o,op,entries);
      if(q&&!(Number(op.tp)>0))g.missingTimes++;
      g.minutes+=q*Math.max(0,Number(op.tp)||0);
      map.set(key,g);
    }
  }
  return [...map.values()].map(g=>{
    const count=equipment.filter(e=>norm(e.nome)===g.name&&e.ativo!==false).reduce((n,e)=>n+Math.max(0,Number(e.qtd)||0),0);
    const capacity=effectiveCapacity(count,minutes,efficiency)*days;
    return {...g,count,capacity,ratio:capacity?g.minutes/capacity:null};
  }).sort((a,b)=>(b.ratio??Infinity)-(a.ratio??Infinity));
}
export function plannedMaterials(orders,products,moves){
  const map=new Map();
  for(const o of orders.filter(isOpenOrder)){
    const p=productForOrder(o,products.find(p=>p.id===o.prod)), quantities=new Map();
    for(const m of p?.mats||[])if(m.mat)quantities.set(m.mat,(quantities.get(m.mat)||0)+Math.max(0,Number(m.cons)||0)*Number(o.qtd));
    for(const [mat,planned] of quantities){
      const used=moves.filter(m=>m.op===o.id&&m.mat===mat&&!m.estornado).reduce((n,m)=>n+(m.tipo==='S'?1:-1)*(Number(m.qtd)||0),0);
      const row=map.get(mat)||{mat,planned:0,used:0,remaining:0};
      row.planned+=planned; row.used+=used; row.remaining+=Math.max(0,planned-used); map.set(mat,row);
    }
  }
  return [...map.values()];
}

// Import only the known VITALLICE matrix schema, preserving cached Excel times.
export function parseTimingMatrix(rows){
 const norm=x=>String(x??'').trim().toUpperCase().replace(/\s+/g,' ');
 const h=rows.findIndex(r=>norm(r[2])==='REF'&&norm(r[5])==='OPERAÇÃO'&&norm(r[39])==='TEMPO PADRÃO C/ TOLERÂNCIA');
 if(h<0)throw Error('Formato não reconhecido. Use a matriz CRONOMETRAGENS da VITALLICE.');
 const products=new Map(), colab=new Set(), equip=new Set(), fase=new Set();let skipped=0;
 for(const r of rows.slice(h+1)){
  const ref=norm(r[2]),op=norm(r[5]),tp=Number(r[39]),seq=Number(r[0]);
  if(!ref||!op)continue;
  if(!Number.isInteger(seq)||seq<1||!Number.isFinite(tp)||tp<=0){skipped++;continue}
  const p=products.get(ref)||{ref,desc:norm(r[4])||ref,ops:[]};
  if(p.ops.some(x=>x.seq===seq))throw Error('Sequência repetida em '+ref+'. Revise a planilha.');
  const oper=norm(r[6]),maq=norm(r[7]),f=norm(r[8]);
  if(oper)colab.add(oper);if(maq)equip.add(maq);if(f)fase.add(f);
  p.ops.push({seq,op,oper,maq,fase:f,tp,obs:observations(r.slice(11,31)),origemTempo:'Planilha VITALLICE'});
  products.set(ref,p);
 }
 return {prod:[...products.values()],colab:[...colab],equip:[...equip],fase:[...fase],skipped};
}

// Reservations are quantities in the material's registered unit, independent of cost.
const EPS=1e-7;
const finiteNonnegative=(x,label)=>{const n=Number(x);if(!Number.isFinite(n)||n<0)throw Error(label+' inválido.');return n};
export const reservationOf=(o,mat)=>Number((o?.reservations||[]).find(r=>r.mat===mat)?.qtd)||0;
export function reservationTargets(o,moves){
 if(!o?.fichaSnapshot)throw Error('OP antiga sem ficha preservada: não é possível reservar automaticamente.');
 return plannedMaterials([o],[],moves).map(r=>({mat:r.mat,qtd:r.remaining}));
}
export function reserveMaterial(material,physical,observedReserved,own,target){
 physical=finiteNonnegative(physical,'Saldo observado');observedReserved=finiteNonnegative(observedReserved,'Reserva observada');
 const stock=finiteNonnegative(material.stockLedger??physical,'Saldo'),reserved=finiteNonnegative(material.reservedLedger??0,'Reserva total');
 if(Math.abs(stock-physical)>EPS||Math.abs(reserved-observedReserved)>EPS||own>reserved+EPS)throw Error('Divergência no estoque/reservas. Sincronize ou concilie o histórico.');
 own=finiteNonnegative(own,'Reserva da OP');target=finiteNonnegative(target,'Reserva solicitada');
 const next=reserved-own+target;if(next>stock+EPS)throw Error('Saldo livre insuficiente para '+(material.cod||material.desc||material.id)+'.');
 return {...material,stockLedger:stock,reservedLedger:Math.max(0,next)};
}
export function stockMovement(material,physical,observedReserved,own,kind,q){
 const m=reserveMaterial(material,physical,observedReserved,own,own);
 q=finiteNonnegative(q,'Quantidade');if(q<=0||!['E','S'].includes(kind))throw Error('Movimentação inválida.');
 const used=kind==='S'?Math.min(own,q):0;
 const stock=m.stockLedger+(kind==='E'?q:-q),reserved=m.reservedLedger-used;
 if(stock< -EPS||stock<reserved-EPS)throw Error('Saldo livre insuficiente; parte do estoque está reservada para outras OPs.');
 return {material:{...m,stockLedger:Math.max(0,stock),reservedLedger:Math.max(0,reserved)},own:Math.max(0,own-used)};
}
export function orderCosts(order,moves,entries){
 const m=moves.filter(x=>x.op===order.id&&!x.estornado);
 const a=entries.filter(x=>x.op===order.id&&!x.estornado);
 const priced=x=>x.custoUnit!==null&&x.custoUnit!==undefined&&Number.isFinite(Number(x.custoUnit))&&Number(x.custoUnit)>=0;
 const material=m.reduce((n,x)=>n+(priced(x)?Number(x.qtd)*Number(x.custoUnit)*(x.tipo==='S'?1:-1):0),0);
 const missingMaterials=m.filter(x=>!priced(x)).length;
 const manual=a.filter(x=>!x.selo);
 const realMinutes=manual.reduce((n,x)=>n+Math.max(0,Number(x.minutos)||0),0)+(order.laborActual||[]).reduce((n,x)=>n+(Number(x.minutes)||0),0);
 const hasRate=x=>x.custoMinuto!=null&&Number.isFinite(Number(x.custoMinuto))&&Number(x.custoMinuto)>=0;
 const labor=manual.reduce((n,x)=>n+(hasRate(x)?Number(x.minutos||0)*Number(x.custoMinuto):0),0)+(order.laborActual||[]).reduce((n,x)=>n+Number(x.minutes)*Number(x.rate),0);
 const missingLabor=manual.filter(x=>!hasRate(x)).length;
 const earnedMinutes=a.filter(x=>x.selo).reduce((n,x)=>n+Number(x.pecas||0)*Number(x.tpOp||0),0);
 return {material,missingMaterials,labor,missingLabor,realMinutes,earnedMinutes,sealRequiresActual:a.some(x=>x.selo)&&!(order.laborActual||[]).reduce((n,x)=>n+Number(x.minutes||0),0),total:material+labor,planned:order.costPlan??null};
}
// Greedy finite-capacity suggestion, not a time-sequenced machine schedule.
export function qualifiedPlan(orders,products,entries,workers,minutes,efficiency,days,keyFor){
 const norm=s=>String(s||'').trim().toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ');
 const pool=workers.filter(w=>w.ativo!==false).map(w=>({id:w.id,name:String(w.nome||w.id),worker:w,capacity:effectiveCapacity(1,w.minDia==null||w.minDia===''?minutes:Number(w.minDia),efficiency)*days,assigned:0}));
 const rows=[];
 const tasks=orders.filter(isOpenOrder).sort((a,b)=>String(a.entrega||'9999').localeCompare(String(b.entrega||'9999'))||Number(a.num)-Number(b.num));
 for(const o of tasks){
  const p=productForOrder(o,products.find(p=>p.id===o.prod));
  for(const op of p?.ops||[]){
   let remaining=operationRemaining(o,op,entries);if(!remaining)continue;
   const tp=Number(op.tp),key=keyFor(op.op),candidates=pool.filter(w=>w.capacity>0&&(!o.celula||w.worker.celula===o.celula)&&Number(w.worker.skills?.[key])>=3&&(op.maq&&(['MANUAL','MESA'].includes(norm(op.maq))||(w.worker.maquinas||[]).some(m=>norm(m)===norm(op.maq)))));
   const allocations=[];
   if(tp>0&&Number.isFinite(tp))while(remaining>0){
    const avail=candidates.filter(w=>w.capacity-w.assigned+EPS>=tp).sort((a,b)=>a.assigned/a.capacity-b.assigned/b.capacity||a.name.localeCompare(b.name));
    if(!avail.length)break;
    const w=avail[0],q=Math.min(remaining,Math.floor((w.capacity-w.assigned+EPS)/tp));if(q<=0)break;
    w.assigned+=q*tp;remaining-=q;allocations.push({id:w.id,name:w.name,q,minutes:q*tp});
   }
   rows.push({order:o.id,num:o.num,product:p?.ref||'',seq:op.seq,operation:op.op,maq:op.maq,q:operationRemaining(o,op,entries),allocations,remaining,reason:remaining?!(tp>0)?'Sem tempo padrão':!op.maq?'Máquina não informada':!candidates.length?'Sem profissional disponível e qualificado':'Capacidade insuficiente':''});
  }
 }
 return {workers:pool.map(({worker,...p})=>p),rows};
}
