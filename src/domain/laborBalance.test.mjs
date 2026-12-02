
import test from 'node:test'
import assert from 'node:assert/strict'
import {analyzeLabor,suggestLabor,demoWorkers,setLaborQuantity,automaticLaborResult,workerFromCatalog} from './laborBalance.ts'
const ctx={target:100,minutes:480,efficiency:100,machines:{reta:2,overloque:1}}
const ops=[{id:'a',name:'Reta',machine:'Reta',standardMin:5,manual:false},{id:'b',name:'Unir',machine:'Overloque',standardMin:3,manual:false},{id:'c',name:'Revisar',machine:'Manual',standardMin:2,manual:true}]
test('divisão entre operadores respeita jornada e equipamentos',()=>{
 const b={workers:demoWorkers(3),allocations:[]}
 b.allocations=suggestLabor(ops,b,ctx)
 const r=analyzeLabor(ops,b,ctx)
 assert.equal(r.incomplete,0);assert.equal(r.overloaded,0);assert.equal(r.coverage,100)
 assert.equal(r.rows[0].allocations.length,2)
 assert.equal(r.totalLoad,1000)
})
test('máquina insuficiente e habilidade restrita deixam pendências',()=>{
 const b={workers:demoWorkers(3).map(w=>({...w,allSkills:false,skills:['reta']})),allocations:[]}
 b.allocations=suggestLabor(ops,b,{...ctx,machines:{reta:1,overloque:1}})
 const r=analyzeLabor(ops,b,ctx)
 assert.equal(r.rows[0].covered,96);assert.equal(r.incomplete,3)
})
test('manual sinaliza sobrecarga, excesso e incompatibilidade',()=>{
 const b={workers:[{...demoWorkers(1)[0],allSkills:false,skills:['reta']}],allocations:[{id:'1',operationId:'a',workerId:'demo-1',quantity:110},{id:'2',operationId:'c',workerId:'demo-1',quantity:100}]}
 const r=analyzeLabor(ops,b,ctx)
 assert.equal(r.overloaded,1);assert.equal(r.excess,1);assert.equal(r.issues.length,1);assert.equal(r.rows[2].covered,0)
})

test('slider sets absolute quantity without changing other operations or people',()=>{
 const b={workers:demoWorkers(2),allocations:[{id:'old',operationId:'a',workerId:'demo-1',quantity:10},{id:'b',operationId:'b',workerId:'demo-1',quantity:8},{id:'c',operationId:'a',workerId:'demo-2',quantity:20}]}
 const n=setLaborQuantity(b,'a','demo-1',30)
 assert.equal(n.allocations.find(a=>a.id==='old').quantity,30)
 assert.equal(n.allocations.find(a=>a.id==='b').quantity,8)
 assert.equal(n.allocations.find(a=>a.id==='c').quantity,20)
 assert.equal(setLaborQuantity(n,'a','demo-1',0).allocations.length,2)
 assert.equal(analyzeLabor(ops,n,ctx).rows[0].assigned,50)
 assert.equal(setLaborQuantity(n,'a','demo-1',-1),n)
})

test('automatic balance explains missing skills without pretending allocation succeeded',()=>{
 const b={workers:demoWorkers(3).map(w=>({...w,allSkills:false,skills:[]})),allocations:[]}
 const out=automaticLaborResult(ops,b,ctx)
 assert.equal(out.allocations.length,0);assert.equal(out.noSkill.length,3);assert.match(out.message,/Nenhuma atribuição possível/)
 const confirmed={...b,workers:b.workers.map(w=>({...w,skills:['reta','overloque','manual']}))}
 const next=automaticLaborResult(ops,confirmed,ctx)
 assert.ok(next.allocations.length>0);assert.equal(next.result.incomplete,0);assert.equal(next.result.overloaded,0)
})
test('saved worker restores skills without making assumptions about unregistered skills',()=>{
 const w=workerFromCatalog({id:'abc',nome:'Maria',ativo:true,habilidadesCapacidade:['Reta','reta','Manual']})
 assert.deepEqual(w.skills,['reta','manual']);assert.equal(w.allSkills,false);assert.equal(w.active,true)
 const old=workerFromCatalog({id:'old',nome:'Ana',ativo:true})
 assert.deepEqual(old.skills,[]);assert.equal(old.allSkills,false)
})
