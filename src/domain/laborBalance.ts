
import type {CapacityOperation} from './capacityStudy'
export const SKILL_LEVELS=[25,50,75,100] as const
export type SkillLevel=typeof SKILL_LEVELS[number]
export type SkillLevels=Record<string,SkillLevel>
export const isSkillLevel=(n:unknown):n is SkillLevel=>typeof n==='number'&&(SKILL_LEVELS as readonly number[]).includes(n)
export type BalanceWorker={id:string;name:string;minutes:number|null;efficiency:number|null;skills:string[];skillLevels?:SkillLevels;allSkills:boolean;active:boolean}
export type LaborAllocation={id:string;operationId:string;workerId:string;quantity:number}
export type LaborBalance={workers:BalanceWorker[];allocations:LaborAllocation[]}
export type BalanceContext={target:number;minutes:number;efficiency:number;machines:Record<string,number>;occupancyLimit?:number;occupancyMinimum?:number;nominalMachineTime?:boolean}
export const emptyLaborBalance=():LaborBalance=>({workers:[],allocations:[]})
export const skillKey=(s:string)=>s.trim().toLocaleLowerCase('pt-BR')
/** Missing ratings are not evaluated; never infer a percentage from a legacy checkbox. */
export function normalizeSkillLevels(raw:unknown,skills:string[],allSkills=false):SkillLevels{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return {}
 const allowed=new Set(skills.map(skillKey))
 return Object.fromEntries(Object.entries(raw).flatMap(([k,v])=>{const key=skillKey(k);return key&&key.length<=100&&isSkillLevel(v)&&(allSkills||allowed.has(key))?[[key,v] as const]:[]}))
}
export const operationSkill=(o:CapacityOperation)=>o.manual?'manual':skillKey(o.machine)
export const hasSkill=(w:BalanceWorker,o:CapacityOperation)=>w.allSkills||w.skills.includes(operationSkill(o))
export const workerMinutes=(w:BalanceWorker,c:BalanceContext)=>Math.max(0,(w.minutes??c.minutes)*(w.efficiency??c.efficiency)/100)
// Old saved reports without occupancyLimit retain their historical effective-time basis.
export const occupationLimit=(c:BalanceContext)=>c.occupancyMinimum===undefined?(c.occupancyLimit??100):100
export const occupationMinimum=(c:BalanceContext)=>c.occupancyMinimum===undefined?null:95
export const workerDayMinutes=(w:BalanceWorker,c:BalanceContext)=>c.occupancyLimit===undefined&&c.occupancyMinimum===undefined?workerMinutes(w,c):Math.max(0,w.minutes??c.minutes)
export const workerLimitMinutes=(w:BalanceWorker,c:BalanceContext)=>workerDayMinutes(w,c)*occupationLimit(c)/100
const machineDayMinutes=(c:BalanceContext)=>c.minutes*(c.nominalMachineTime?1:c.efficiency/100)
const validTime=(o:CapacityOperation)=>o.standardMin!==null&&Number.isFinite(o.standardMin)&&o.standardMin>0&&!!operationSkill(o)
const positive=(n:number)=>Number.isFinite(n)&&n>0
const round=(n:number)=>Math.round(n*1000000)/1000000
export function analyzeLabor(ops:CapacityOperation[],b:LaborBalance,c:BalanceContext){
 const workers=b.workers.map(w=>({...w,capacity:w.active?workerDayMinutes(w,c):0,limitMinutes:w.active?workerLimitMinutes(w,c):0,effectiveCapacity:w.active?workerMinutes(w,c):0,load:0,occupancy:0,tasks:[] as {name:string;quantity:number;minutes:number}[]}))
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
 const machineRows=[...machines].map(([key,r])=>{const count=c.machines[key]??null,capacity=count===null?null:count*machineDayMinutes(c);return {key,...r,count,capacity,over:capacity!==null&&r.load>capacity+1e-6}})
 const totalLoad=rows.reduce((s,o)=>s+(o.load??0),0),available=workers.reduce((s,w)=>s+w.effectiveCapacity,0),nominalAvailable=workers.reduce((s,w)=>s+w.capacity,0),limitAvailable=workers.reduce((s,w)=>s+w.limitMinutes,0)
 const invalid=rows.filter(o=>!validTime(o)).length
 const incomplete=operationRows.filter(o=>o.missing>1e-5).length
 const overloaded=workers.filter(w=>w.load>w.limitMinutes+1e-6).length
 const minimum=occupationMinimum(c)
 const belowMinimum=minimum===null?0:workers.filter(w=>w.active&&w.load<=w.limitMinutes+1e-6&&w.occupancy<minimum-1e-8).length
 const idealCount=minimum===null?0:workers.filter(w=>w.active&&w.occupancy>=minimum-1e-8&&w.load<=w.limitMinutes+1e-6).length
 const minimumLoad=minimum===null?null:nominalAvailable*minimum/100
 const minimumGap=minimumLoad===null?0:Math.max(0,minimumLoad-totalLoad)
 return {workers,rows:operationRows,machines:machineRows,issues,totalLoad,available,nominalAvailable,limitAvailable,occupancyLimit:occupationLimit(c),occupancyMinimum:minimum,belowMinimum,idealCount,minimumLoad,minimumGap,invalid,incomplete,overloaded,excess:operationRows.filter(o=>o.excess>1e-5).length,coverage:totalLoad>0?100*operationRows.reduce((s,o)=>s+(validTime(o)?Math.min(c.target,o.covered)*o.standardMin!:0),0)/totalLoad:0}
}
// Greedy suggestion: scarce skills first, then largest workload. Allocates whole pieces only;
// never exceeds worker time or pooled machine time when availability is known.
export type BalanceStrategy='equilibrar'|'concentrar'|'produtividade'
export const BALANCE_STRATEGIES:Record<BalanceStrategy,{label:string;description:string}>={equilibrar:{label:'Equilibrar equipe',description:'Aproxima os percentuais de ocupação, respeitando habilidades e jornadas.'},concentrar:{label:'Concentrar operações',description:'Procura atribuir cada operação inteira a uma pessoa, reduzindo divisões quando possível.'},produtividade:{label:'Priorizar produtividade',description:'Prioriza uma quantidade comum entre todas as operações para reduzir pendências no fluxo, até a meta diária.'}}
function greedyLabor(ops:CapacityOperation[],b:LaborBalance,c:BalanceContext,concentrate=false,initial:LaborAllocation[]=[]):LaborAllocation[]{
 const workers=b.workers.filter(w=>w.active&&workerMinutes(w,c)>0)
 const remaining=new Map(workers.map(w=>[w.id,workerLimitMinutes(w,c)]))
 const machineRemaining=new Map(Object.entries(c.machines).map(([k,n])=>[k,Math.max(0,n*machineDayMinutes(c))]))
 const ordered=ops.filter(validTime).sort((a,b)=>workers.filter(w=>hasSkill(w,a)).length-workers.filter(w=>hasSkill(w,b)).length||b.standardMin!-a.standardMin!)
 const out=initial.map(a=>({...a}))
 const quantities=new Map<string,number>()
 for(const a of initial){const o=ops.find(o=>o.id===a.operationId);if(!o||!validTime(o))continue;const time=a.quantity*o.standardMin!,key=operationSkill(o);remaining.set(a.workerId,(remaining.get(a.workerId)??0)-time);if(!o.manual&&machineRemaining.has(key))machineRemaining.set(key,machineRemaining.get(key)!-time);quantities.set(o.id,(quantities.get(o.id)??0)+a.quantity)}
 for(const o of ordered){let left=Math.max(0,Math.floor(c.target)-(quantities.get(o.id)??0));const t=o.standardMin!,key=operationSkill(o)
  const eligible=workers.filter(w=>hasSkill(w,o)).sort((a,b)=>{const ra=remaining.get(a.id)??0,rb=remaining.get(b.id)??0;if(concentrate){const fitsA=ra+1e-8>=left*t,fitsB=rb+1e-8>=left*t;if(fitsA!==fitsB)return fitsA?-1:1;if(fitsA&&fitsB)return ra-rb}return rb-ra})
  for(const w of eligible){const time=remaining.get(w.id)??0,machine=o.manual?Infinity:machineRemaining.get(key)??Infinity
   const quantity=Math.min(left,Math.floor((time+1e-8)/t),Math.floor((machine+1e-8)/t))
   if(quantity<=0)continue
   const existing=out.find(a=>a.operationId===o.id&&a.workerId===w.id)
   if(existing)existing.quantity+=quantity;else out.push({id:o.id+'::'+w.id,operationId:o.id,workerId:w.id,quantity})
   remaining.set(w.id,time-quantity*t)
   if(!o.manual&&machineRemaining.has(key))machineRemaining.set(key,machine-quantity*t)
   left-=quantity;if(left<=0)break
  }
 }
 return out
}

export function suggestLabor(ops:CapacityOperation[],b:LaborBalance,c:BalanceContext,strategy:BalanceStrategy='equilibrar'):LaborAllocation[]{
 const workers=b.workers.filter(w=>w.active&&workerMinutes(w,c)>0)
 const base=greedyLabor(ops,b,c,strategy==='concentrar')
 if(strategy==='concentrar')return base
 if(strategy==='equilibrar')return improveLaborDistribution(ops,workers,c,base)
 // Seek a shared feasible quantity across every operation, then use remaining capacity
 // for pending work. Compare with the original greedy candidate; this is a heuristic.
 const valid=ops.filter(validTime)
 if(!valid.length||valid.length!==ops.length||!workers.length)return base
 const minCovered=(a:LaborAllocation[])=>{const counts=new Map<string,number>();for(const x of a)counts.set(x.operationId,(counts.get(x.operationId)??0)+x.quantity);return Math.min(...valid.map(o=>counts.get(o.id)??0))}
 const target=Math.max(0,Math.floor(c.target));if(minCovered(base)>=target)return base
 let lo=0,hi=target,common:LaborAllocation[]=[]
 for(let i=0;i<24&&lo<=hi;i++){const mid=Math.floor((lo+hi)/2);const candidate=greedyLabor(ops,b,{...c,target:mid});if(minCovered(candidate)>=mid){common=candidate;lo=mid+1}else hi=mid-1}
 const expanded=greedyLabor(ops,b,c,false,common)
 const score=(a:LaborAllocation[])=>{const r=analyzeLabor(ops,{...b,allocations:a},c);return [minCovered(a),-r.incomplete,r.coverage]}
 const better=(a:number[],b:number[])=>{for(let i=0;i<a.length;i++){if(Math.abs(a[i]-b[i])>1e-8)return a[i]>b[i]}return false}
 return better(score(expanded),score(base))?expanded:base
}

/** Optimize only the saved/manual distribution. Reject invalid or overloaded inputs;
 * do not silently discard tasks or change per-operation quantities. */
export function optimizeLabor(ops:CapacityOperation[],b:LaborBalance,c:BalanceContext){
 const before=analyzeLabor(ops,b,c)
 const unique=new Set(b.allocations.map(a=>JSON.stringify([a.operationId,a.workerId])))
 if(!b.allocations.length||before.invalid||before.issues.length||before.overloaded||before.excess||before.machines.some(m=>m.over)||unique.size!==b.allocations.length||b.allocations.some(a=>!Number.isSafeInteger(a.quantity)||a.quantity<=0))return {allocations:b.allocations,changed:false,message:'Não foi possível otimizar esta distribuição. Corrija atribuições inválidas, excesso, sobrecarga ou máquinas insuficientes; ou use Balancear automaticamente.'}
 const workers=b.workers.filter(w=>w.active&&workerMinutes(w,c)>0)
 const allocations=improveLaborDistribution(ops,workers,c,b.allocations)
 const after=analyzeLabor(ops,{...b,allocations},c)
 const objective=(r:ReturnType<typeof analyzeLabor>)=>r.workers.reduce((sum,w)=>sum+(w.capacity>0?w.load*w.load/w.capacity:0),0)
 const changed=objective(before)-objective(after)>1e-8
 if(!changed||after.issues.length||after.overloaded||after.excess||after.machines.some(m=>m.over)||before.rows.some((o,i)=>Math.abs(o.assigned-after.rows[i].assigned)>1e-6))return {allocations:b.allocations,changed:false,message:'Nenhuma redistribuição melhor encontrada dentro das habilidades e jornadas. O planejamento foi preservado.'}
 return {allocations,changed:true,message:'Balanceamento otimizado. As quantidades de cada operação foram preservadas e a ocupação da equipe ficou mais equilibrada. Confira e salve.'}
}

/** Improve relative occupancy after covering the work. Every move preserves
 * the operation's total quantity and machine workload, and respects skills,
 * individual planning limit and whole pieces. Bounded local search;
 * not a proof of optimality or a time-slot scheduling algorithm. */
function improveLaborDistribution(ops:CapacityOperation[],workers:BalanceWorker[],c:BalanceContext,initial:LaborAllocation[]):LaborAllocation[]{
 if(workers.length<2||!initial.length)return initial
 const capacity=new Map(workers.map(w=>[w.id,workerDayMinutes(w,c)]))
 const limits=new Map(workers.map(w=>[w.id,workerLimitMinutes(w,c)]))
 const load=new Map(workers.map(w=>[w.id,0]))
 const operations=new Map(ops.filter(validTime).map(o=>[o.id,o]))
 const assigned=new Map<string,Map<string,LaborAllocation>>()
 for(const a of initial){const o=operations.get(a.operationId);if(!o)continue;const group=assigned.get(a.operationId)??new Map<string,LaborAllocation>();group.set(a.workerId,{...a});assigned.set(a.operationId,group);load.set(a.workerId,(load.get(a.workerId)??0)+a.quantity*o.standardMin!)}
 const eligible=new Map([...operations].map(([id,o])=>[id,workers.filter(w=>hasSkill(w,o))]))
 // Weighted squared occupancy (sum load² / capacity) decreases with each move.
 // The analytic best transfer is rounded to whole pieces and capped by free time.
 // Limit both candidate evaluations and moves to keep interactive plans responsive.
 let budget=300000
 const moves=Math.min(600,Math.max(20,workers.length*ops.length*2))
 for(let iteration=0;iteration<moves&&budget>0;iteration++){
  let best:{group:Map<string,LaborAllocation>;from:LaborAllocation;to:BalanceWorker;q:number;gain:number;t:number}|null=null
  for(const [opId,group] of assigned){
   if(budget<=0)break
   const t=operations.get(opId)!.standardMin!
   for(const from of group.values()){
    if(budget<=0)break
    const a=load.get(from.workerId)!,ca=capacity.get(from.workerId)!
    for(const to of eligible.get(opId)??[]){
     if(budget--<=0)break
     if(to.id===from.workerId)continue
     const b=load.get(to.id)!,cb=capacity.get(to.id)!
     const gap=a/ca-b/cb
     if(gap<=0)continue
     const max=Math.min(from.quantity,Math.floor((limits.get(to.id)!-b+1e-8)/t))
     if(max<1)continue
     const ideal=gap/(t*(1/ca+1/cb))
     for(const q of new Set([Math.min(max,Math.floor(ideal)),Math.min(max,Math.ceil(ideal))])){
      if(q<1)continue
      const x=q*t,gain=2*x*gap-x*x*(1/ca+1/cb)
      if(gain>1e-9&&(!best||gain>best.gain+1e-9))best={group,from,to,q,gain,t}
     }
    }
   }
  }
  if(!best)break
  const {group,from,to,q,t}=best
  const current=group.get(to.id)
  if(from.quantity===q)group.delete(from.workerId);else group.set(from.workerId,{...from,quantity:from.quantity-q})
  group.set(to.id,{id:current?.id??from.operationId+'::'+to.id,operationId:from.operationId,workerId:to.id,quantity:(current?.quantity??0)+q})
  load.set(from.workerId,load.get(from.workerId)!-q*t)
  load.set(to.id,load.get(to.id)!+q*t)
 }
 return [...assigned.values()].flatMap(g=>[...g.values()])
}
export function demoWorkers(count:number):BalanceWorker[]{return Array.from({length:Math.min(100,Math.max(0,Math.floor(count)))},(_,i)=>({id:'demo-'+(i+1),name:'Operador '+(i+1),minutes:null,efficiency:null,skills:[],allSkills:true,active:true}))}

/** Sets an absolute quantity for one person/operation, preserving all other tasks. */
export function setLaborQuantity(b:LaborBalance,operationId:string,workerId:string,quantity:number):LaborBalance{
 if(!Number.isSafeInteger(quantity)||quantity<0||!b.workers.some(w=>w.id===workerId))return b
 const existing=b.allocations.find(a=>a.operationId===operationId&&a.workerId===workerId)
 return {...b,allocations:[...b.allocations.filter(a=>a.operationId!==operationId||a.workerId!==workerId),...(quantity>0?[{id:existing?.id??operationId+'::'+workerId,operationId,workerId,quantity}]:[])]}
}

export type LaborCatalogWorker={id:string;nome:string;ativo:boolean;habilidadesCapacidade?:string[];niveisHabilidadeCapacidade?:SkillLevels;todasHabilidadesCapacidade?:boolean}
export function workerFromCatalog(w:LaborCatalogWorker):BalanceWorker{
 const skills=Array.isArray(w.habilidadesCapacidade)?[...new Set(w.habilidadesCapacidade.filter(s=>typeof s==='string').map(skillKey).filter(Boolean))]:[]
 const allSkills=w.todasHabilidadesCapacidade===true
 return {id:w.id,name:w.nome,minutes:null,efficiency:null,skills,skillLevels:normalizeSkillLevels(w.niveisHabilidadeCapacidade,skills,allSkills),allSkills,active:w.ativo===true}
}
export function automaticLaborResult(ops:CapacityOperation[],b:LaborBalance,c:BalanceContext,strategy:BalanceStrategy='equilibrar'){
 const allocations=suggestLabor(ops,b,c,strategy)
 const result=analyzeLabor(ops,{...b,allocations},c)
 const noSkill=ops.filter(validTime).filter(o=>!b.workers.some(w=>w.active&&workerMinutes(w,c)>0&&hasSkill(w,o)))
 const blockedMachines=ops.filter(validTime).filter(o=>!o.manual&&c.machines[operationSkill(o)]===0)
 const invalid=ops.filter(o=>!validTime(o))
 const reasons=[noSkill.length?noSkill.length+' operação(ões) sem funcionário habilitado: '+noSkill.map(o=>o.name).join(', '):'',blockedMachines.length?blockedMachines.length+' operação(ões) com máquina indisponível.':'',invalid.length?invalid.length+' operação(ões) sem tempo ou equipamento válido.':''].filter(Boolean)
 const message=allocations.length?'Distribuição aplicada: '+(ops.length-result.incomplete)+' de '+ops.length+' operações completas; '+result.incomplete+' pendente(s). '+(result.incomplete?'Confira habilidades, limite de ocupação e máquinas disponíveis.':BALANCE_STRATEGIES[strategy].label+': distribuição concluída. Confira o gráfico e salve o planejamento.'):'Nenhuma atribuição possível. Confira as habilidades, a jornada e as máquinas disponíveis. A distribuição anterior foi preservada.'
 return {allocations,result,noSkill,blockedMachines,invalid,message:[message,...reasons,result.belowMinimum?result.belowMinimum+' funcionário(s) abaixo de 95%. '+(result.minimumGap>1e-6?'A carga da meta é insuficiente para preencher 95% de toda a equipe. Não foram acrescentadas peças além da meta.':'Revise a distribuição, as habilidades e os recursos para aproximar a faixa ideal.'):''].filter(Boolean).join(' ')}
}
