
import {doc,getDoc,runTransaction} from 'firebase/firestore'
import {db} from './config'
import type {CapacityPlan} from '../domain/capacityStudy'
const path=(company:string,code:string,revision:number)=>doc(db,'empresas',company,'capacityPlans',encodeURIComponent(code)+'-'+revision)
export async function loadCapacityPlan(company:string,code:string,revision:number){
 const snap=await getDoc(path(company,code,revision))
 return snap.exists()?snap.data() as CapacityPlan:null
}
export async function saveCapacityPlan(company:string,plan:CapacityPlan,author:string){
 const next={...plan,updatedAt:new Date().toISOString(),author}
 await runTransaction(db,async tx=>{
  const ref=path(company,plan.productCode,plan.revision),snap=await tx.get(ref)
  if(snap.exists()&&snap.data().updatedAt!==plan.updatedAt)throw new Error('O planejamento mudou em outra sessão. Reabra o produto antes de salvar.')
  tx.set(ref,next)
 })
 return next
}
