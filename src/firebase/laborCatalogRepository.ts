
import {collection,doc,runTransaction,serverTimestamp} from 'firebase/firestore'
import {db} from './config'
import {skillKey,normalizeSkillLevels,type BalanceWorker} from '../domain/laborBalance'

/** Registers the people independently of any product, keeping existing HR fields. */
export async function saveLaborCatalog(company:string,uid:string,workers:BalanceWorker[]){
 if(!company||!uid)throw Error('Empresa ou usuário não identificado.')
 if(!workers.length)throw Error('Adicione pelo menos um funcionário.')
 if(workers.length>200)throw Error('Salve no máximo 200 funcionários por vez.')
 const names=workers.map(w=>w.name.trim())
 if(workers.some((w,i)=>!names[i]||names[i].length>160||!w.id||w.id.includes('/'))||new Set(workers.map(w=>w.id)).size!==workers.length)throw Error('Confira os nomes e identificadores dos funcionários antes de salvar.')
 await runTransaction(db,async tx=>{
  const refs=workers.map(w=>doc(db,'empresas',company,'colaboradores',w.id))
  const snapshots=await Promise.all(refs.map(ref=>tx.get(ref)))
  workers.forEach((w,i)=>{
   const fields={nome:names[i],habilidadesCapacidade:[...new Set(w.skills.map(skillKey).filter(Boolean))],todasHabilidadesCapacidade:w.allSkills===true,niveisHabilidadeCapacidade:normalizeSkillLevels(w.skillLevels??snapshots[i].data()?.niveisHabilidadeCapacidade,w.skills,w.allSkills),alteradoEm:serverTimestamp(),alteradoPor:uid}
   // Availability in a single plan must not deactivate an employee globally.
   if(snapshots[i].exists())tx.update(refs[i],fields)
   else tx.set(refs[i],{...fields,ativo:true,equipeId:'',matricula:'',criadoEm:serverTimestamp(),criadoPor:uid})
  })
  tx.set(doc(collection(db,'empresas',company,'auditoria')),{entidade:'colaborador',entidadeId:'cadastro-capacidade',acao:'cadastro_atualizado',resumo:workers.length+' funcionário(s) do planejamento',uid,em:serverTimestamp()})
 })
 return workers.length
}
