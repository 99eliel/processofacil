
export type CatalogMachine={id:string;nome:string;codigo:string;ativo:boolean}
export const machineCode=(s:string)=>s.trim().toLocaleUpperCase('pt-BR')
export const machineName=(s:string)=>s.trim().replace(/\s+/g,' ').toLocaleUpperCase('pt-BR')
export const validMachineCode=(s:string)=>s.length>0&&s.length<=80&&!/[\/\\\x00-\x1f]/.test(s)&&s!=='.'&&s!=='..'
export const machineDocumentId=(code:string)=>encodeURIComponent(machineCode(code))
export function machineSelection(machine:CatalogMachine){return {maquina:machine.nome,maquinaId:machine.id,maquinaCodigo:machine.codigo}}
export const manualSelection={maquina:'MANUAL',maquinaId:'',maquinaCodigo:''}
