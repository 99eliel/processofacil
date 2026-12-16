
export type TimerSession = { id:string; elapsedMs:number; startedAt:number|null; markedMs:number; name:string }
export type PopCycleStudy={operator:string;operatorId:string;phase:string;machine:string;operation:string;samplesMs:number[];tolerancePct:number;dailyMinutes:number}
export type PopTimeMarker = { id:string; popId:string; groupId:string; version:number; sessionId:string; name:string; durationMs:number; totalMs:number; createdAt:string; uid:string; author:string; cycleStudy?:PopCycleStudy }
export function newTimer():TimerSession {return {id:crypto.randomUUID(),elapsedMs:0,startedAt:null,markedMs:0,name:''}}
export function elapsedTime(s:TimerSession,now:number) {return s.elapsedMs+(s.startedAt===null?0:Math.max(0,now-s.startedAt))}
export function pauseTimer(s:TimerSession,now:number):TimerSession {return {...s,elapsedMs:elapsedTime(s,now),startedAt:null}}
export function resumeTimer(s:TimerSession,now:number):TimerSession {return s.startedAt===null?{...s,startedAt:now}:s}
export function markerTimes(s:TimerSession) {
 if(s.startedAt!==null)throw new Error('Pause o cronômetro antes de salvar.')
 if(!s.name.trim())throw new Error('Informe o nome da tarefa.')
 if(s.elapsedMs<=s.markedMs)throw new Error('Cronometre uma nova etapa antes de salvar.')
 return {name:s.name.trim(),durationMs:s.elapsedMs-s.markedMs,totalMs:s.elapsedMs}
}
export function formatTimer(ms:number) {
 const cs=Math.floor(Math.max(0,ms)/10)
 const pad=(n:number)=>String(n).padStart(2,'0')
 return pad(Math.floor(cs/360000))+':'+pad(Math.floor(cs/6000)%60)+':'+pad(Math.floor(cs/100)%60)+'.'+pad(cs%100)
}
