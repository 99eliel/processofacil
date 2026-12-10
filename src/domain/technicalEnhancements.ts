
import type {TechnicalRevision,TechnicalOperation} from './types'
export function consolidateMachines(ops:TechnicalOperation[]){
 const map=new Map<string,{machine:string;tools:string[];count:number;minutes:number;missing:number}>()
 for(const op of ops){const name=op.maquina?.trim();if(!name||/^manual$/i.test(name))continue;const key=name.toLocaleLowerCase('pt-BR');const r=map.get(key)??{machine:name,tools:[],count:0,minutes:0,missing:0};r.count++;const tool=[op.ferramenta?.trim(),op.aparelhoCodigo?.trim()?`Cód. ${op.aparelhoCodigo.trim()}`:''].filter(Boolean).join(' — ');if(tool&&!r.tools.includes(tool))r.tools.push(tool);if(op.tempoPadraoMin==null||!Number.isFinite(op.tempoPadraoMin)||op.tempoPadraoMin<=0)r.missing++;else r.minutes+=op.tempoPadraoMin;map.set(key,r)}
 return [...map.values()]
}
export function operationTimeSummary(ops:ReadonlyArray<Pick<TechnicalOperation,'tempoPadraoMin'>>){
 const valid=ops.filter(o=>typeof o.tempoPadraoMin==='number'&&Number.isFinite(o.tempoPadraoMin)&&o.tempoPadraoMin>0)
 const sum=valid.reduce((a,o)=>a+o.tempoPadraoMin!,0)
 const partial=Number(sum.toFixed(10))
 const missing=ops.length-valid.length
 return {partial,missing,count:ops.length,total:ops.length>0&&missing===0?partial:null}
}
export function technicalTotal(r:TechnicalRevision){
 return operationTimeSummary(r.operacoes??[]).total
}
export function technicalSheetUrl(company:string,code:string,rev:number){return window.location.origin+window.location.pathname+'#/ficha?'+new URLSearchParams({empresa:company,produto:code,rev:String(rev)}).toString()}
export function dateBR(value:string|undefined){return value&&/^\d{4}-\d{2}-\d{2}$/.test(value)?value.split('-').reverse().join('/'):value||'—'}

/** Standard times are displayed in minutes, always with two decimal places. */
export function formatStandardMinutes(value:number|null|undefined){return typeof value==='number'&&Number.isFinite(value)?value.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2,useGrouping:false}):'—'}
