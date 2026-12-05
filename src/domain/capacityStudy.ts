import type {LaborBalance} from './laborBalance'

export type Sample={id:string;seconds:number;source:string}
export type OperationStudy={samples:Sample[];filterPct:number;allowancePct:number;overrideMin:number|null;manual:boolean}
export type CapacityPlan={id:string;productCode:string;revision:number;target:number;targetMode?:'team';balanceTarget?:number;occupancyLimit?:number;occupancyMinimum?:number;minutes:number;efficiency:number;days:number;people:number|null;machines:Record<string,number>;studies:Record<string,OperationStudy>;balance?:LaborBalance;reportSnapshot?:CapacityReportSnapshot;updatedAt:string;author:string}
export type CapacityOperation={id:string;name:string;machine:string;standardMin:number|null;manual:boolean}
export type CapacityReportOperation=CapacityOperation&{code:string;originalMin:number|null;tool:string;deviceCode:string;setting:string;source:string}
export type CapacityReportSnapshot={productDescription:string;client:string;revisionStatus:string;operations:CapacityReportOperation[]}
export function emptyStudy():OperationStudy{return {samples:[],filterPct:25,allowancePct:25,overrideMin:null,manual:false}}
export function studyTimes(samples:Sample[],filterPct:number,allowancePct:number){
 const valid=samples.filter(s=>Number.isFinite(s.seconds)&&s.seconds>0)
 const avg=valid.length?valid.reduce((a,s)=>a+s.seconds,0)/valid.length:null
 const low=avg===null?null:avg*(1-filterPct/100),high=avg===null?null:avg*(1+filterPct/100)
 const accepted=valid.filter(s=>low!==null&&high!==null&&(filterPct===0?s.seconds===avg:s.seconds>low&&s.seconds<high))
 const filtered=accepted.length?accepted.reduce((a,s)=>a+s.seconds,0)/accepted.length:null
 return {avg,low,high,accepted,filtered,standardMin:filtered===null?null:filtered*(1+allowancePct/100)/60}
}
export function operationTime(study:OperationStudy,standard:number|null){
 if(study.overrideMin!==null)return study.overrideMin>0?study.overrideMin:null
 if(study.samples.length)return studyTimes(study.samples,study.filterPct,study.allowancePct).standardMin
 return standard!==null&&Number.isFinite(standard)&&standard>0?standard:null
}
export function teamProduction(ops:CapacityOperation[],plan:Pick<CapacityPlan,'minutes'|'efficiency'|'people'|'balance'>){
 const valid=ops.length>0&&ops.every(o=>o.standardMin!==null&&Number.isFinite(o.standardMin)&&o.standardMin>0)
 const total=valid?ops.reduce((a,o)=>a+o.standardMin!,0):null
 const nominal=plan.balance?.workers??[]
 const people=nominal.length?nominal.filter(w=>w.active).length:plan.people
 const gross=nominal.length?nominal.filter(w=>w.active).reduce((a,w)=>a+(w.minutes??plan.minutes),0):people===null?null:people*plan.minutes
 const effective=nominal.length?nominal.filter(w=>w.active).reduce((a,w)=>a+(w.minutes??plan.minutes)*(w.efficiency??plan.efficiency)/100,0):gross===null?null:gross*plan.efficiency/100
 const theoretical=total&&gross!==null?gross/total:null
 const capacity=total&&effective!==null?effective/total:null
 const target=capacity!==null&&Number.isFinite(capacity)?Math.max(0,Math.floor(capacity+1e-9)):null
 return {people,total,gross,effective,theoretical,capacity,target}
}
export function withTeamTarget<T extends Pick<CapacityPlan,'minutes'|'efficiency'|'people'|'balance'|'target'|'targetMode'|'balanceTarget'|'occupancyLimit'|'occupancyMinimum'>>(ops:CapacityOperation[],plan:T):T{
 const p=teamProduction(ops,plan);return {...plan,targetMode:'team',occupancyLimit:100,occupancyMinimum:95,people:p.people,target:p.target??0,balanceTarget:p.theoretical===null?0:Math.max(0,Math.floor(p.theoretical+1e-9))}
}
/** Use nominal quantities and nominal machine time for the reference distribution. Saved legacy plans retain their original basis. */
export function balanceContext<T extends Pick<CapacityPlan,'target'|'balanceTarget'|'minutes'|'efficiency'|'machines'>>(plan:T){return {...plan,target:plan.balanceTarget??plan.target,nominalMachineTime:plan.balanceTarget!==undefined}}
export function calculateCapacity(ops:CapacityOperation[],plan:Pick<CapacityPlan,'target'|'minutes'|'efficiency'|'days'|'people'|'machines'|'balance'>){
 const effective=plan.minutes*plan.efficiency/100
 const missing=ops.filter(o=>o.standardMin===null||!Number.isFinite(o.standardMin)||o.standardMin<=0||(!o.manual&&!o.machine.trim()))
 const total=ops.reduce((a,o)=>a+(o.standardMin??0),0)
 const groups=new Map<string,{name:string;time:number}>()
 for(const o of ops){if(o.manual||!o.machine.trim()||o.standardMin===null)continue;const name=o.machine.trim(),key=name.toLocaleLowerCase('pt-BR');const old=groups.get(key);groups.set(key,{name:old?.name??name,time:(old?.time??0)+o.standardMin})}
 const ready=ops.length>0&&missing.length===0&&effective>0
 const rows=[...groups].map(([key,g])=>{const load=g.time*plan.target,required=effective>0?load/effective:0,available=plan.machines[key]??null;return {key,...g,load,required,rounded:Math.ceil(required-1e-10),available,capacity:available===null||effective<=0?null:available*effective/g.time,occupancy:available===null||available<=0?null:load/(available*effective)*100}})
 const labor=effective>0?total*plan.target/effective:0
 const peopleCapacity=plan.balance?.workers.length?teamProduction(ops,plan).capacity:plan.people===null||total<=0||effective<=0?null:plan.people*effective/total
 const capacities=[peopleCapacity,...rows.map(r=>r.capacity)]
 const actual=ready&&capacities.every(v=>v!==null)?Math.min(...capacities.map(v=>v??0)):null
 return {ready,missing,total,effective,rows,labor,peopleRequired:Math.ceil(labor-1e-10),peopleCapacity,actual,monthly:actual===null?null:Math.floor(actual*plan.days)}
}
