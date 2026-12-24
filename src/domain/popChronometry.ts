
import {studyTimes} from './capacityStudy.ts'
import type {PopCycleStudy,PopTimeMarker} from './popTimer'
export const MAX_CYCLES=20
export const DEFAULT_TOLERANCE=20
export function validCycleStudy(s:unknown):s is PopCycleStudy{
 if(!s||typeof s!=='object')return false
 const x=s as PopCycleStudy
 return [x.operator,x.operatorId,x.phase,x.machine,x.operation].every(v=>typeof v==='string'&&v.length<=500)&&!!x.operator.trim()&&!!x.operation.trim()&&Array.isArray(x.samplesMs)&&x.samplesMs.length>0&&x.samplesMs.length<=MAX_CYCLES&&x.samplesMs.every(v=>Number.isSafeInteger(v)&&v>0&&v<=86400000)&&Number.isFinite(x.tolerancePct)&&x.tolerancePct>=0&&x.tolerancePct<=100&&Number.isFinite(x.dailyMinutes)&&x.dailyMinutes>0&&x.dailyMinutes<=1440
}
export function cycleResults(samplesMs:number[],tolerancePct:number,dailyMinutes:number){
 const result=studyTimes(samplesMs.map((ms,i)=>({id:String(i),seconds:ms/1000,source:'POP'})),tolerancePct,tolerancePct)
 return {...result,hour:result.standardMin&&result.standardMin>0?60/result.standardMin:null,day:result.standardMin&&result.standardMin>0?dailyMinutes/result.standardMin:null}
}
/** Reuse the very same filter and allowance as the saved calculation. */
export function explainCycleStudy(study:PopCycleStudy,storedMinutes:number|null){
 const result=cycleResults(study.samplesMs,study.tolerancePct,study.dailyMinutes)
 const included=new Set(result.accepted.map(s=>s.id))
 return {...result,cycles:study.samplesMs.map((ms,i)=>({number:i+1,seconds:ms/1000,accepted:included.has(String(i))})),matchesStored:storedMinutes!==null&&result.standardMin!==null&&Math.abs(storedMinutes-result.standardMin)<1e-7}
}
/** A study is stored atomically; consumers import each cycle separately, never its total. */
export function expandCycleMarker(m:PopTimeMarker):PopTimeMarker[]{
 const {cycleStudy,...base}=m
 if(!cycleStudy)return [m]
 if(!validCycleStudy(cycleStudy))return []
 let total=0
 return cycleStudy.samplesMs.map((durationMs,i)=>{total+=durationMs;return {...base,id:m.id+'-cycle-'+(i+1),name:cycleStudy.operation+' · ciclo '+(i+1),durationMs,totalMs:total}})
}

export type ChronometryDraft={id:string;operator:string;operatorId:string;phase:string;samplesMs:number[];tolerancePct:number;dailyMinutes:number;elapsed:number;started:number|null;revision?:number}
export type SavedChronometryDraft={id:string;uid:string;popId:string;updatedAt:string;revision:number;data:ChronometryDraft}
export function pauseChronometryDraft(d:ChronometryDraft,now:number):ChronometryDraft{
 return {...d,elapsed:Math.round(d.elapsed+(d.started===null?0:Math.max(0,now-d.started))),started:null}
}
export function validChronometryDraft(d:unknown):d is ChronometryDraft{
 if(!d||typeof d!=='object')return false
 const x=d as ChronometryDraft
 return typeof x.id==='string'&&/^[a-zA-Z0-9-]{1,100}$/.test(x.id)&&[x.operator,x.operatorId,x.phase].every(v=>typeof v==='string'&&v.length<=500)&&Array.isArray(x.samplesMs)&&x.samplesMs.length<=MAX_CYCLES&&x.samplesMs.every(v=>Number.isSafeInteger(v)&&v>0&&v<=86400000)&&Number.isFinite(x.tolerancePct)&&x.tolerancePct>=0&&x.tolerancePct<=100&&Number.isFinite(x.dailyMinutes)&&x.dailyMinutes>0&&x.dailyMinutes<=1440&&Number.isSafeInteger(x.elapsed)&&x.elapsed>=0&&x.elapsed<=86400000&&x.started===null
}
