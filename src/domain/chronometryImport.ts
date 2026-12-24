import {cycleResults,validCycleStudy} from './popChronometry.ts'
import {registrationName,nameIdentity} from './registrationText.ts'
import type {PopCycleStudy} from './popTimer'
export type ImportOperation={row:number;name:string;operator:string;machine:string;phase:string;samplesMs:number[];tolerancePct:number;standardMin:number|null}
export type ImportProduct={code:string;name:string;operations:ImportOperation[]}
export type ChronometryImport={schema:'pf-chronometry-import-v1';source:string;dailyMinutes:number;products:ImportProduct[]}
const validText=(v:unknown,max=500):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=max
export function importedStudy(op:ImportOperation,dailyMinutes:number):PopCycleStudy{
 return {operation:op.name,machine:op.machine,operator:op.operator,operatorId:'',phase:op.phase,samplesMs:op.samplesMs,tolerancePct:op.tolerancePct,dailyMinutes}
}
export function parseChronometryImport(text:string):ChronometryImport{
 if(text.length>2000000)throw Error('Arquivo acima de 2 MB.')
 const x=JSON.parse(text) as ChronometryImport
 if(x?.schema!=='pf-chronometry-import-v1'||!validText(x.source,200)||!Number.isFinite(x.dailyMinutes)||x.dailyMinutes<=0||x.dailyMinutes>1440||!Array.isArray(x.products)||!x.products.length||x.products.length>200)throw Error('Arquivo de cronometragem inválido.')
 const codes=new Set<string>(),names=new Set<string>(),rows=new Set<number>()
 for(const p of x.products){
  if(!p||!validText(p.code,100)||/[\/\\\x00-\x1f]/.test(p.code)||['.','..'].includes(p.code)||/^__.*__$/.test(p.code)||!validText(p.name,200)||!Array.isArray(p.operations)||p.operations.length>150)throw Error('Produto inválido.')
  p.code=registrationName(p.code);p.name=registrationName(p.name)
  if(codes.has(p.code)||names.has(nameIdentity(p.name)))throw Error('Referências ou descrições duplicadas.')
  codes.add(p.code);names.add(nameIdentity(p.name))
  for(const o of p.operations){
   if(!o||!Number.isSafeInteger(o.row)||o.row<1||rows.has(o.row)||!validText(o.name)||!validText(o.machine)||!validText(o.operator)||!validText(o.phase)||!Array.isArray(o.samplesMs)||!Number.isFinite(o.tolerancePct)||o.tolerancePct<0||o.tolerancePct>100)throw Error('Operação inválida em '+p.code)
   rows.add(o.row)
   if(!o.samplesMs.length){if(o.standardMin!==null)throw Error('Tempo sem ciclos na linha '+o.row);continue}
   const s=importedStudy(o,x.dailyMinutes)
   if(!validCycleStudy(s))throw Error('Ciclos inválidos na linha '+o.row)
   const result=cycleResults(s.samplesMs,s.tolerancePct,s.dailyMinutes).standardMin
   if(result===null||typeof o.standardMin!=='number'||!Number.isFinite(o.standardMin)||Math.abs(result-o.standardMin)>0.000001)throw Error('Tempo padrão divergente na linha '+o.row)
  }
 }
 return x
}
