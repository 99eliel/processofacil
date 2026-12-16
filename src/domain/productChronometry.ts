import type {TechnicalOperation} from './types'
export type ProductChronometryTarget={productCode:string;revision:number;operationId:string;name:string;machine:string;previousTime:number|null}
export function nextOperationCode(ops:TechnicalOperation[]){const used=new Set(ops.map(o=>o.codigo.trim().toUpperCase()));let n=Math.max(0,...ops.map(o=>/^\d+$/.test(o.codigo.trim())?Number(o.codigo):0));if(!Number.isSafeInteger(n)||n>100000000)n=0;n=(Math.floor(n/10)+1)*10;while(used.has(String(n)))n+=10;return String(n)}
export function applyMeasuredTime(ops:TechnicalOperation[],target:ProductChronometryTarget,popId:string,studyId:string,minutes:number){
 if(!Number.isFinite(minutes)||minutes<=0)throw Error('Tempo padrão inválido.')
 const op=ops.find(o=>o.id===target.operationId)
 if(!op||op.chronometryPopId!==popId||op.nome!==target.name||op.maquina!==target.machine||(op.tempoPadraoMin??null)!==target.previousTime)throw Error('A operação ou seu tempo mudou em outra sessão. Reabra a operação antes de finalizar.')
 return ops.map(o=>o.id===op.id?{...o,tempoPadraoMin:minutes,chronometryStudyId:studyId}:o)
}
