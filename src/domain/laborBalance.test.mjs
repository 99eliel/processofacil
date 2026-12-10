
import test from 'node:test'
import assert from 'node:assert/strict'
import {analyzeLabor,suggestLabor,demoWorkers,setLaborQuantity,automaticLaborResult,workerFromCatalog,optimizeLabor,normalizeSkillLevels,isSkillLevel} from './laborBalance.ts'
const ctx={target:100,minutes:480,efficiency:100,machines:{reta:2,overloque:1}}
const ops=[{id:'a',name:'Reta',machine:'Reta',standardMin:5,manual:false},{id:'b',name:'Unir',machine:'Overloque',standardMin:3,manual:false},{id:'c',name:'Revisar',machine:'Manual',standardMin:2,manual:true}]
test('divisão entre operadores respeita jornada e equipamentos',()=>{
 const b={workers:demoWorkers(3),allocations:[]}
 b.allocations=suggestLabor(ops,b,ctx)
 const r=analyzeLabor(ops,b,ctx)
 assert.equal(r.incomplete,0);assert.equal(r.overloaded,0);assert.equal(r.coverage,100)
 assert.ok(r.rows[0].allocations.length>=2)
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

test('polo de 340 peças: equilíbrio da carga sem perder cobertura ou exceder recursos',()=>{
 const polo=[['10','Fechar ombros','Overloque 5 fios',.25],['20','Aplicar gola','Galoneira',.65],['30','Fechar mangas','Overloque 5 fios',.4],['40','Pregar mangas','Overloque 5 fios',.5],['50','Fazer bainha','Galoneira',.7],['60','Aplicar botões','Botoneira',.35]].map(([id,name,machine,standardMin])=>({id,name,machine,standardMin,manual:false}))
 const c={target:340,minutes:510,efficiency:85,machines:{'overloque 5 fios':1,galoneira:2,botoneira:1}}
 const workers=demoWorkers(3).map((w,i)=>({...w,allSkills:false,skills:i===1?['galoneira']:['galoneira','overloque 5 fios','botoneira']}))
 const b={workers,allocations:[]};b.allocations=suggestLabor(polo,b,c)
 const r=analyzeLabor(polo,b,c)
 assert.equal(r.incomplete,0);assert.equal(r.excess,0);assert.equal(r.overloaded,0);assert.equal(r.issues.length,0)
 assert.ok(r.machines.every(m=>!m.over))
 assert.ok(b.allocations.every(a=>Number.isInteger(a.quantity)&&a.quantity>0))
 assert.ok(r.rows.every(o=>o.assigned===340))
 const occ=r.workers.map(w=>w.occupancy)
 assert.ok(Math.max(...occ)-Math.min(...occ)<1,JSON.stringify(occ))
 assert.ok(Math.abs(r.totalLoad-969)<1e-8)
})
test('equilibra percentuais e não minutos quando as jornadas são diferentes',()=>{
 const o=[{id:'a',name:'Manual',machine:'Manual',standardMin:1,manual:true}]
 const c={target:300,minutes:480,efficiency:100,machines:{}}
 const workers=demoWorkers(2).map((w,i)=>({...w,minutes:i?240:480}))
 const b={workers,allocations:[]};b.allocations=suggestLabor(o,b,c)
 const r=analyzeLabor(o,b,c)
 assert.equal(r.incomplete,0);assert.equal(r.workers[0].load,200);assert.equal(r.workers[1].load,100)
 assert.ok(Math.abs(r.workers[0].occupancy-r.workers[1].occupancy)<1e-8)
})

test('otimiza distribuição existente sem mudar meta, peças ou carga de máquina',()=>{
 const o=[['10','Fechar ombros','Overloque 5 fios',.25],['20','Aplicar gola','Galoneira',.65],['30','Fechar mangas','Overloque 5 fios',.4],['40','Pregar mangas','Overloque 5 fios',.5],['50','Fazer bainha','Galoneira',.7],['60','Aplicar botões','Botoneira',.35]].map(([id,name,machine,standardMin])=>({id,name,machine,standardMin,manual:false}))
 const c={target:340,minutes:510,efficiency:85,machines:{'overloque 5 fios':1,galoneira:2,botoneira:1}}
 const workers=demoWorkers(3).map((w,i)=>({...w,allSkills:false,skills:i===1?['galoneira']:['galoneira','overloque 5 fios','botoneira']}))
 const allocations=[['10',0,340],['20',1,300],['20',0,40],['30',2,340],['40',0,340],['50',1,340],['60',2,340]].map(([operationId,i,quantity],j)=>({id:String(j),operationId,workerId:workers[i].id,quantity}))
 const b={workers,allocations},before=analyzeLabor(o,b,c),out=optimizeLabor(o,b,c),after=analyzeLabor(o,{workers,allocations:out.allocations},c)
 assert.equal(out.changed,true);assert.equal(after.incomplete,0);assert.equal(after.issues.length,0);assert.equal(after.overloaded,0)
 assert.deepEqual(after.rows.map(r=>r.assigned),before.rows.map(r=>r.assigned))
 assert.ok(after.machines.every(m=>!m.over))
 assert.ok(Math.max(...after.workers.map(w=>w.occupancy))-Math.min(...after.workers.map(w=>w.occupancy))<1)
 assert.equal(optimizeLabor(o,{workers,allocations:[...allocations,{id:'bad',operationId:'10',workerId:workers[1].id,quantity:1}]},c).changed,false)
})
test('concentrar evita dividir operação quando existe capacidade individual',()=>{
 const o=[{id:'a',name:'Manual',machine:'Manual',standardMin:1,manual:true}]
 const c={target:300,minutes:480,efficiency:100,machines:{}}
 const b={workers:demoWorkers(2),allocations:[]}
 assert.equal(suggestLabor(o,b,c,'concentrar').length,1)
 assert.equal(suggestLabor(o,b,c,'equilibrar').length,2)
})
test('priorizar produtividade distribui trabalho por todas as etapas quando meta não cabe',()=>{
 const o=[{id:'a',name:'A',machine:'Manual',standardMin:1,manual:true},{id:'b',name:'B',machine:'Manual',standardMin:1,manual:true}]
 const c={target:100,minutes:100,efficiency:100,machines:{}},b={workers:demoWorkers(1),allocations:[]}
 const a=suggestLabor(o,b,c,'produtividade'),r=analyzeLabor(o,{...b,allocations:a},c)
 assert.deepEqual(r.rows.map(x=>x.assigned),[50,50]);assert.equal(r.overloaded,0)
})

test('ocupação nominal de 510 minutos e limite 95% independem da eficiência da meta',()=>{const o=[{id:'a',name:'Manual',machine:'Manual',standardMin:10,manual:true}],c={target:50,minutes:510,efficiency:80,machines:{},occupancyLimit:95},workers=demoWorkers(1),b={workers,allocations:[{id:'a',operationId:'a',workerId:workers[0].id,quantity:10}]};const r=analyzeLabor(o,b,c);assert.ok(Math.abs(r.workers[0].occupancy-100/510*100)<1e-10);assert.equal(r.workers[0].limitMinutes,484.5);assert.equal(r.available,408);const auto=suggestLabor(o,b,c);assert.equal(auto[0].quantity,48);assert.equal(analyzeLabor(o,{workers,allocations:auto},c).overloaded,0);assert.equal(analyzeLabor(o,{workers,allocations:[{...b.allocations[0],quantity:49}]},c).overloaded,1)})

test('95% é mínimo desejado e 100% é teto, sem gerar peças adicionais',()=>{const o=[{id:'a',name:'Manual',machine:'Manual',standardMin:10,manual:true}],c={target:51,minutes:510,efficiency:80,machines:{},occupancyLimit:100,occupancyMinimum:95},workers=demoWorkers(1);const b={workers,allocations:[]};const result=automaticLaborResult(o,b,c);assert.equal(result.allocations[0].quantity,51);assert.equal(result.result.workers[0].occupancy,100);assert.equal(result.result.overloaded,0);assert.equal(result.result.idealCount,1);const low=automaticLaborResult(o,b,{...c,target:40});assert.equal(low.allocations[0].quantity,40);assert.equal(low.result.belowMinimum,1);assert.equal(low.result.minimumGap,84.5);assert.match(low.message,/insuficiente/);const over=analyzeLabor(o,{workers,allocations:[{id:'x',operationId:'a',workerId:workers[0].id,quantity:52}]},c);assert.equal(over.overloaded,1);assert.equal(over.idealCount,0)})

test('balanceamento nominal a 100% não reduz duas vezes a capacidade das máquinas',()=>{const ops=[{id:'a',name:'A',machine:'Reta',standardMin:10,manual:false}],c={target:255,minutes:510,efficiency:80,machines:{reta:5},occupancyLimit:100,occupancyMinimum:95,nominalMachineTime:true},workers=demoWorkers(5),allocations=suggestLabor(ops,{workers,allocations:[]},c),r=analyzeLabor(ops,{workers,allocations},c);assert.equal(r.incomplete,0);assert.equal(r.idealCount,5);assert.equal(r.overloaded,0);assert.equal(r.machines[0].over,false)})

test('avaliações individuais por máquina são normalizadas e preservam cadastros antigos sem nota',()=>{const w=workerFromCatalog({id:'a',nome:'Ana',ativo:true,habilidadesCapacidade:['Reta','Galoneira','Botoneira'],niveisHabilidadeCapacidade:{' RETA ':100,galoneira:50,botoneira:75,manual:25,overloque:33}});assert.deepEqual(w.skillLevels,{reta:100,galoneira:50,botoneira:75});assert.deepEqual(workerFromCatalog({id:'b',nome:'B',ativo:true,habilidadesCapacidade:['Reta']}).skillLevels,{});assert.deepEqual(normalizeSkillLevels({manual:25},[],true),{manual:25});assert.equal(isSkillLevel(75),true);assert.equal(isSkillLevel(60),false);assert.equal(isSkillLevel('100'),false)})
