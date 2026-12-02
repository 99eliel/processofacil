
import type {CapacityOperation} from './capacityStudy'
export type BalanceWorker={id:string;name:string;minutes:number|null;efficiency:number|null;skills:string[];allSkills:boolean;active:boolean}
export type LaborAllocation={id:string;operationId:string;workerId:string;quantity:number}
export type LaborBalance={workers:BalanceWorker[];allocations:LaborAllocation[]}
export type BalanceContext={target:number;minutes:number;efficiency:number;machines:Record<string,number>}
export const emptyLaborBalance=():LaborBalance=>({workers:[],allocations:[]})
export const skillKey=(s:string)=>s.trim().toLocaleLowerCase('pt-BR')
export const operationSkill=(o:CapacityOperation)=>o.manual?'manual':skillKey(o.machine)
export const hasSkill=(w:BalanceWorker,o:CapacityOperation)=>w.allSkills||w.skills.includes(operationSkill(o))
export const workerMinutes=(w:BalanceWorker,c:BalanceContext)=>Math.max(0,(w.minutes??c.minutes)*(w.efficiency??c.efficiency)/100)
const validTime=(o:CapacityOperation)=>o.standardMin!==null&&Number.isFinite(o.standardMin)&&o.standardMin>0&&!!operationSkill(o)
const positive=(n:number)=>Number.isFinite(n)&&n>0
const round=(n:number)=>Math.round(n*1000000)/1000000
export function analyzeLabor(ops:CapacityOperation[],b:LaborBalance,c:BalanceContext){
 const workers=b.workers.map(w=>({...w,capacity:w.active?workerMinutes(w,c):0,load:0,occupancy:0,tasks:[] as {name:string;quantity:number;minutes:number}[]}))
 const rows=ops.map(o=>({...o,assigned:0,covered:0,load:validTime(o)?o.standardMin!*c.target:null,allocations:[] as (LaborAllocation&{name:string;minutes:number|null;occupancy:number|null;issue:string})[]}))
 const issues:string[]=[]
 const machines=new Map<string,{name:string;load:number}>()
 for(const a of b.allocations){
  const row=rows.find(o=>o.id===a.operationId),w=workers.find(w=>w.id===a.workerId)
  if(!row||!w||!positive(a.quantity)){issues.push('Atribuição inválida ou operação/colaborador removido.');continue}
  const minutes=validTime(row)?a.quantity*row.standardMin!:null
  const issue=!w.active?'Colaborador inativo':!hasSkill(w,row)?'Habilidade não cadastrada':minutes===null?'Tempo ou recurso não informado':w.capacity<=0?'Sem jornada disponível':''
  row.assigned+=a.quantity
  if(!issue)row.covered+=a.quantity
  if(minutes!==null){w.load+=minutes;w.tasks.push({name:row.name,quantity:a.quantity,minutes});if(!row.manual){const key=operationSkill(row),old=machines.get(key);machines.set(key,{name:row.machine,load:(old?.load??0)+minutes})}}
  row.allocations.push({...a,name:w.name,minutes,occupancy:minutes!==null&&w.capacity>0?minutes/w.capacity*100:null,issue})
  if(issue)issues.push(row.name+' / '+w.name+': '+issue)
 }
 for(const w of workers)w.occupancy=w.capacity>0?w.load/w.capacity*100:0
 const operationRows=rows.map(o=>({...o,missing:Math.max(0,round(c.target-o.covered)),excess:Math.max(0,round(o.assigned-c.target))}))
 const machineRows=[...machines].map(([key,r])=>{const count=c.machines[key]??null,capacity=count===null?null:count*c.minutes*c.efficiency/100;return {key,...r,count,capacity,over:capacity!==null&&r.load>capacity+1e-6}})
 const totalLoad=rows.reduce((s,o)=>s+(o.load??0),0),available=workers.reduce((s,w)=>s+w.capacity,0)
 const invalid=rows.filter(o=>!validTime(o)).length
 const incomplete=operationRows.filter(o=>o.missing>1e-5).length
 const overloaded=workers.filter(w=>w.load>w.capacity+1e-6).length
 return {workers,rows:operationRows,machines:machineRows,issues,totalLoad,available,invalid,incomplete,overloaded,excess:operationRows.filter(o=>o.excess>1e-5).length,coverage:totalLoad>0?100*operationRows.reduce((s,o)=>s+(validTime(o)?Math.min(c.target,o.covered)*o.standardMin!:0),0)/totalLoad:0}
}
// Greedy suggestion: scarce skills first, then largest workload. Allocates whole pieces only;
// never exceeds worker time or pooled machine time when availability is known.
export function suggestLabor(ops:CapacityOperation[],b:LaborBalance,c:BalanceContext):LaborAllocation[]{
 const workers=b.workers.filter(w=>w.active&&workerMinutes(w,c)>0)
 const remaining=new Map(workers.map(w=>[w.id,workerMinutes(w,c)]))
 const machineRemaining=new Map(Object.entries(c.machines).map(([k,n])=>[k,Math.max(0,n*c.minutes*c.efficiency/100)]))
 const ordered=ops.filter(validTime).sort((a,b)=>workers.filter(w=>hasSkill(w,a)).length-workers.filter(w=>hasSkill(w,b)).length||b.standardMin!-a.standardMin!)
 const out:LaborAllocation[]=[]
 for(const o of ordered){let left=Math.floor(c.target);const t=o.standardMin!,key=operationSkill(o)
  const eligible=workers.filter(w=>hasSkill(w,o)).sort((a,b)=>(remaining.get(b.id)??0)-(remaining.get(a.id)??0))
  for(const w of eligible){const time=remaining.get(w.id)??0,machine=o.manual?Infinity:machineRemaining.get(key)??Infinity
   const quantity=Math.min(left,Math.floor((time+1e-8)/t),Math.floor((machine+1e-8)/t))
   if(quantity<=0)continue
   out.push({id:o.id+'::'+w.id,operationId:o.id,workerId:w.id,quantity})
   remaining.set(w.id,time-quantity*t)
   if(!o.manual&&machineRemaining.has(key))machineRemaining.set(key,machine-quantity*t)
   left-=quantity;if(left<=0)break
  }
 }
 return out
}
export function demoWorkers(count:number):BalanceWorker[]{return Array.from({length:Math.min(100,Math.max(0,Math.floor(count)))},(_,i)=>({id:'demo-'+(i+1),name:'Operador '+(i+1),minutes:null,efficiency:null,skills:[],allSkills:true,active:true}))}

/** Sets an absolute quantity for one person/operation, preserving all other tasks. */
export function setLaborQuantity(b:LaborBalance,operationId:string,workerId:string,quantity:number):LaborBalance{
 if(!Number.isSafeInteger(quantity)||quantity<0||!b.workers.some(w=>w.id===workerId))return b
 const existing=b.allocations.find(a=>a.operationId===operationId&&a.workerId===workerId)
 return {...b,allocations:[...b.allocations.filter(a=>a.operationId!==operationId||a.workerId!==workerId),...(quantity>0?[{id:existing?.id??operationId+'::'+workerId,operationId,workerId,quantity}]:[])]}
}

export type LaborCatalogWorker={id:string;nome:string;ativo:boolean;habilidadesCapacidade?:string[];todasHabilidadesCapacidade?:boolean}
export function workerFromCatalog(w:LaborCatalogWorker):BalanceWorker{
 return {id:w.id,name:w.nome,minutes:null,efficiency:null,skills:Array.isArray(w.habilidadesCapacidade)?[...new Set(w.habilidadesCapacidade.filter(s=>typeof s==='string').map(skillKey).filter(Boolean))]:[],allSkills:w.todasHabilidadesCapacidade===true,active:w.ativo===true}
}
export function automaticLaborResult(ops:CapacityOperation[],b:LaborBalance,c:BalanceContext){
 const allocations=suggestLabor(ops,b,c)
 const result=analyzeLabor(ops,{...b,allocations},c)
 const noSkill=ops.filter(validTime).filter(o=>!b.workers.some(w=>w.active&&workerMinutes(w,c)>0&&hasSkill(w,o)))
 const blockedMachines=ops.filter(validTime).filter(o=>!o.manual&&c.machines[operationSkill(o)]===0)
 const invalid=ops.filter(o=>!validTime(o))
 const reasons=[noSkill.length?noSkill.length+' operação(ões) sem funcionário habilitado: '+noSkill.map(o=>o.name).join(', '):'',blockedMachines.length?blockedMachines.length+' operação(ões) com máquina indisponível.':'',invalid.length?invalid.length+' operação(ões) sem tempo ou equipamento válido.':''].filter(Boolean)
 const message=allocations.length?'Distribuição aplicada: '+(ops.length-result.incomplete)+' de '+ops.length+' operações completas; '+result.incomplete+' pendente(s). '+(result.incomplete?'Confira habilidades, jornada e máquinas disponíveis.':'Confira o gráfico e salve o planejamento.'):'Nenhuma atribuição possível. Confira as habilidades, a jornada e as máquinas disponíveis. A distribuição anterior foi preservada.'
 return {allocations,result,noSkill,blockedMachines,invalid,message:[message,...reasons].join(' ')}
}
