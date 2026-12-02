
const skillKey=(s:string)=>s.trim().toLocaleLowerCase('pt-BR')

/** Suggested sewing equipment, not a physical inventory or automatic qualification. */
export const DEFAULT_EMPLOYEE_MACHINES=['Reta','Overloque','Overloque 3 fios','Overloque 4 fios','Overloque 5 fios','Interlock','Interloque','Galoneira','Caseadeira','Botoneira','Travete','Fechadeira','Refiladeira','Zigue-zague','Pespontadeira','Máquina de corte','Manual'] as const
export function employeeMachineOptions(actual:string[],saved:string[]){
 const options=new Map<string,{key:string;label:string;inSheet:boolean}>()
 for(const label of DEFAULT_EMPLOYEE_MACHINES)options.set(skillKey(label),{key:skillKey(label),label,inSheet:false})
 for(const raw of saved){const label=raw.trim(),key=skillKey(label);if(key&&!options.has(key))options.set(key,{key,label,inSheet:false})}
 for(const raw of actual){const label=raw.trim(),key=skillKey(label);if(key)options.set(key,{key,label,inSheet:true})}
 return [...options.values()].sort((a,b)=>Number(b.inSheet)-Number(a.inSheet)||a.label.localeCompare(b.label,'pt-BR'))
}
