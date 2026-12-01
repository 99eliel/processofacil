
import type {TechnicalRevision,TechnicalOperation} from './types'
export function consolidateMachines(ops:TechnicalOperation[]){
 const map=new Map<string,{machine:string;tools:string[];count:number;minutes:number;missing:number}>()
 for(const op of ops){const name=op.maquina?.trim();if(!name||/^manual$/i.test(name))continue;const key=name.toLocaleLowerCase('pt-BR');const r=map.get(key)??{machine:name,tools:[],count:0,minutes:0,missing:0};r.count++;if(op.ferramenta?.trim()&&!r.tools.includes(op.ferramenta.trim()))r.tools.push(op.ferramenta.trim());if(op.tempoPadraoMin==null||!Number.isFinite(op.tempoPadraoMin)||op.tempoPadraoMin<=0)r.missing++;else r.minutes+=op.tempoPadraoMin;map.set(key,r)}
 return [...map.values()]
}
export function technicalTotal(r:TechnicalRevision){
 const ops=r.operacoes??[]
 if(ops.length)return ops.every(o=>o.tempoPadraoMin!=null&&Number.isFinite(o.tempoPadraoMin)&&o.tempoPadraoMin>0)?ops.reduce((a,o)=>a+(o.tempoPadraoMin??0),0):null
 return r.dnaProduto.tempoPadraoMin
}
export function technicalSheetUrl(company:string,code:string,rev:number){return window.location.origin+window.location.pathname+'#/ficha?'+new URLSearchParams({empresa:company,produto:code,rev:String(rev)}).toString()}
export function dateBR(value:string|undefined){return value&&/^\d{4}-\d{2}-\d{2}$/.test(value)?value.split('-').reverse().join('/'):value||'—'}
