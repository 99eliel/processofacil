
import {studyTimes} from './capacityStudy'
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
/** A study is stored atomically; consumers import each cycle separately, never its total. */
export function expandCycleMarker(m:PopTimeMarker):PopTimeMarker[]{
 if(!m.cycleStudy)return [m]
 if(!validCycleStudy(m.cycleStudy))return []
 let total=0
 return m.cycleStudy.samplesMs.map((durationMs,i)=>{total+=durationMs;const {cycleStudy,...base}=m;return {...base,id:m.id+'-cycle-'+(i+1),name:cycleStudy.operation+' · ciclo '+(i+1),durationMs,totalMs:total}})
}
