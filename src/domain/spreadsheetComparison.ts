
export type ComparisonSlot={worker:string;percent:number}
export type ComparisonOperation={id:string;name:string;machine:string;standardMin:number;slots:ComparisonSlot[]}
export type SpreadsheetComparison={schema:'pf-spreadsheet-comparison-v1';title:string;source:string;minutes:number;people:number;efficiency:number;operators:string[];operations:ComparisonOperation[]}
const finite=(n:unknown,min:number,max:number):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max
export function parseComparison(raw:string):SpreadsheetComparison{
 if(raw.length>500000)throw Error('Arquivo muito grande.')
 const x=JSON.parse(raw) as SpreadsheetComparison
 if(x?.schema!=='pf-spreadsheet-comparison-v1'||typeof x.title!=='string'||typeof x.source!=='string'||!finite(x.minutes,1,1440)||!finite(x.people,1,200)||!Number.isInteger(x.people)||!finite(x.efficiency,0,100)||!Array.isArray(x.operators)||!x.operators.length||x.operators.length>200||x.operators.some(n=>typeof n!=='string'||!n.trim()||n.length>160)||new Set(x.operators).size!==x.operators.length||!Array.isArray(x.operations)||!x.operations.length||x.operations.length>300)throw Error('Cenário de comparação inválido.')
 if(x.operations.some(o=>!o||typeof o.id!=='string'||!o.id||typeof o.name!=='string'||typeof o.machine!=='string'||!finite(o.standardMin,0.000001,100000)||!Array.isArray(o.slots)||o.slots.length>50||o.slots.some(s=>!s||typeof s.worker!=='string'||(s.worker!==''&&!x.operators.includes(s.worker))||!finite(s.percent,0,10000)))||new Set(x.operations.map(o=>o.id)).size!==x.operations.length)throw Error('Operações ou atribuições inválidas.')
 return x
}
export function comparisonTotals(x:SpreadsheetComparison){
 const total=x.operations.reduce((a,o)=>a+o.standardMin,0),reference=x.people*x.minutes/total,expected=reference*x.efficiency/100
 const loads=x.operators.map(name=>({name,percent:x.operations.reduce((sum,o)=>sum+o.slots.reduce((a,s)=>a+(s.worker===name?s.percent:0),0),0)}))
 return {total,reference,expected,loads}
}
