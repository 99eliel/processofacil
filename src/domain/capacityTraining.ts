
import {calculateCapacity,studyTimes,type CapacityOperation} from './capacityStudy'
export type TrainingOperation={id:string;name:string;machine:string;standardMin:number;samples:number[];filterPct:number;allowancePct:number}
export type TrainingScenario={schema:'pf-capacity-training-v1';title:string;source:string;target:number;minutes:number;efficiency:number;days:number;people:number;machines:Record<string,number>;operations:TrainingOperation[]}
const valid=(n:unknown,min:number,max:number):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max
export const demoTraining:TrainingScenario={schema:'pf-capacity-training-v1',title:'Exemplo didático — peça simples',source:'Dados fictícios para aprender. Não é uma ficha real.',target:100,minutes:480,efficiency:100,days:21,people:2,machines:{reta:1,overloque:1},operations:[
{id:'1',name:'Costurar na reta',machine:'Reta',standardMin:5,samples:[],filterPct:25,allowancePct:25},
{id:'2',name:'Unir laterais',machine:'Overloque',standardMin:3,samples:[],filterPct:25,allowancePct:25},
{id:'3',name:'Revisar peça',machine:'Manual',standardMin:2,samples:[],filterPct:25,allowancePct:25}]}
export function parseTraining(raw:string):TrainingScenario{
 if(raw.length>1000000)throw Error('Arquivo muito grande.')
 const x=JSON.parse(raw) as TrainingScenario
 if(x?.schema!=='pf-capacity-training-v1'||typeof x.title!=='string'||typeof x.source!=='string'||!Array.isArray(x.operations)||!x.operations.length||x.operations.length>500||!valid(x.target,1,1000000)||!valid(x.minutes,1,1440)||!valid(x.efficiency,1,100)||!valid(x.days,1,31)||!valid(x.people,0,100000)||!x.machines||typeof x.machines!=='object'||Array.isArray(x.machines))throw Error('Arquivo de treinamento inválido.')
 if(x.operations.some(o=>!o||typeof o.id!=='string'||typeof o.name!=='string'||typeof o.machine!=='string'||!o.machine.trim()||!valid(o.standardMin,.000001,100000)||!valid(o.filterPct,0,100)||!valid(o.allowancePct,0,100)||!Array.isArray(o.samples)||o.samples.length>1000||o.samples.some(s=>!valid(s,.000001,10000000)))||new Set(x.operations.map(o=>o.id)).size!==x.operations.length||Object.values(x.machines).some(n=>!valid(n,0,100000)||!Number.isInteger(n)))throw Error('Tempos ou recursos inválidos no arquivo.')
 return x
}
export function trainingCapacity(s:TrainingScenario,opTimes:Record<string,number>={}){
 const ops:CapacityOperation[]=s.operations.map(o=>({id:o.id,name:o.name,machine:o.machine,manual:/^manual$/i.test(o.machine.trim()),standardMin:opTimes[o.id]??o.standardMin}))
 return calculateCapacity(ops,s)
}
export function trainingSamples(o:TrainingOperation,samples=o.samples,filter=o.filterPct,allowance=o.allowancePct){return studyTimes(samples.map((seconds,i)=>({id:String(i),seconds,source:'Treinamento'})),filter,allowance)}
