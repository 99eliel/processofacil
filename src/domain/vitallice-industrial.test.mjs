import test from 'node:test';
import assert from 'node:assert/strict';
import {timeStudy,makeOrderSnapshot,productForOrder,positiveQuantity,nextOrderNumber,effectiveCapacity,operationRemaining} from '../vitallice/industrial.mjs';
test('zero tolerance does not discard mixed valid cycles',()=>assert.equal(timeStudy([10,12],0,0).standard,11/60));
test('boundaries inclusive and allowance independent',()=>{const r=timeStudy([40,60],.2,.1);assert.equal(r.accepted.length,2);assert.ok(Math.abs(r.standard-50/60*1.1)<1e-10)});
test('Portuguese decimal notation and invalid observations',()=>assert.deepEqual(timeStudy('10,5 11; -4 lixo Infinity',0,.2).samples,[10.5,11]));
test('never invent a time without a sample',()=>assert.equal(timeStudy([1,100],.01,.2).standard,0));
test('new order snapshot does not change with live product',()=>{const p={id:'p1',versao:'01',ops:[{seq:1,tp:5}]};const o={fichaSnapshot:makeOrderSnapshot(p)};p.ops[0].tp=7;assert.equal(productForOrder(o,p).ops[0].tp,5);assert.equal(productForOrder({},p).ops[0].tp,7)});
test('order quantity and sequence validation',()=>{assert.equal(positiveQuantity('50'),true);for(const q of [0,-1,2.5,'',NaN,Infinity])assert.equal(positiveQuantity(q),false);assert.equal(nextOrderNumber(9,12),13);assert.throws(()=>nextOrderNumber(999999,0))});
test('zero capacity remains zero, configured efficiency applied',()=>{assert.equal(effectiveCapacity(0,510,.8),0);assert.equal(effectiveCapacity(1,510,.8),408);assert.equal(effectiveCapacity(1,510,1.2),0)});
test('work remaining is per operation, excludes voided entries',()=>{const o={id:'o',qtd:50};const a=[{op:'o',seq:1,selo:'a',pecas:20},{op:'o',seq:2,selo:'b',pecas:5},{op:'o',seq:1,selo:'c',pecas:10,estornado:true}];assert.equal(operationRemaining(o,{seq:1},a),30);assert.equal(operationRemaining(o,{seq:2},a),45)});
import {validateRevision,elapsedMs,cycleStudy,isOpenOrder,machineLoad,plannedMaterials,parseTimingMatrix} from '../vitallice/industrial.mjs';
test('approve only complete positive unique operations',()=>{const p={id:'p',ref:'A',ops:[{seq:1,op:'X',tp:1}]};assert.doesNotThrow(()=>validateRevision(p));assert.throws(()=>validateRevision({...p,ops:[{seq:1,op:'X',tp:0}]}));assert.throws(()=>validateRevision({...p,ops:[...p.ops,...p.ops]}))});
test('stopwatch pauses and resumes using persisted timestamps',()=>{assert.equal(elapsedMs({elapsed:1500,startedAt:1000},3500),4000);assert.equal(elapsedMs({elapsed:1500,startedAt:0},3500),1500);assert.equal(cycleStudy([{seconds:60},{seconds:900,excluded:true}],0,.2).standard,1.2)});
test('machine capacity only uses released orders and operation remaining',()=>{const p={id:'p',ops:[{seq:1,maq:'RETA',tp:2}]};const orders=[{id:'o',prod:'p',status:'Costura',qtd:100},{id:'d',prod:'p',status:'Rascunho',qtd:500}];assert.equal(isOpenOrder(orders[1]),false);const [r]=machineLoad(orders,[p],[{op:'o',selo:'s',seq:1,pecas:20}],[{nome:'reta',qtd:2}],100,.8,1);assert.equal(r.minutes,160);assert.equal(r.capacity,160);assert.equal(r.ratio,1)});
test('material planning accounts for OP linked consumption only',()=>{const p={id:'p',mats:[{mat:'m',cons:2}]};const [r]=plannedMaterials([{id:'o',prod:'p',status:'Costura',qtd:10}],[p],[{op:'o',mat:'m',tipo:'S',qtd:4},{op:'other',mat:'m',tipo:'S',qtd:99}]);assert.deepEqual(r,{mat:'m',planned:20,used:4,remaining:16})});
test('VITALLICE matrix preserves standard minute and original readings',()=>{const h=Array(40).fill('');h[2]='REF';h[5]='OPERAÇÃO';h[39]='TEMPO PADRÃO C/ TOLERÂNCIA';const r=Array(40).fill(null);r[0]=1;r[2]='P';r[5]='COSTURAR';r[11]=25;r[12]=30;r[39]=.55;const x=parseTimingMatrix([h,r]);assert.equal(x.prod[0].ops[0].tp,.55);assert.deepEqual(x.prod[0].ops[0].obs,[25,30]);assert.throws(()=>parseTimingMatrix([r]))});
import {reservationOf,reservationTargets,reserveMaterial,stockMovement,orderCosts,qualifiedPlan} from '../vitallice/industrial.mjs';
test('reservation preserves physical inventory and denies double reservation',()=>{
 const m={id:'m',stockLedger:100,reservedLedger:0};
 const x=reserveMaterial(m,100,0,0,70);assert.equal(x.reservedLedger,70);assert.equal(x.stockLedger,100);
 assert.throws(()=>reserveMaterial(x,100,70,0,31),/insuficiente/);
 assert.equal(reserveMaterial(x,100,70,70,0).reservedLedger,0);
 assert.throws(()=>reserveMaterial(x,100,0,0,1),/Divergência/);
});
test('consumption uses own reservation without taking another order stock',()=>{
 const m={id:'m',stockLedger:100,reservedLedger:80};
 assert.throws(()=>stockMovement(m,100,80,0,'S',21),/reservada/);
 const r=stockMovement(m,100,80,50,'S',60);assert.equal(r.own,0);assert.equal(r.material.reservedLedger,30);assert.equal(r.material.stockLedger,40);
 const ret=stockMovement(r.material,40,30,0,'E',10);assert.equal(ret.material.stockLedger,50);assert.equal(ret.material.reservedLedger,30);
});
test('reserve remaining material from frozen snapshot after returns',()=>{
 const o={id:'o',status:'Costura',qtd:10,fichaSnapshot:{id:'p',mats:[{mat:'m',cons:2},{mat:'m',cons:1}]},reservations:[{mat:'m',qtd:5}]};
 assert.equal(reservationOf(o,'m'),5);
 assert.deepEqual(reservationTargets(o,[{op:'o',mat:'m',tipo:'S',qtd:10},{op:'o',mat:'m',tipo:'E',qtd:2}]),[{mat:'m',qtd:22}]);
 assert.throws(()=>reservationTargets({...o,fichaSnapshot:null},[]));
});
test('costs separate priced materials, returned materials, actual labor and earned seal time',()=>{
 const o={id:'o',laborActual:[{minutes:30,rate:1},{minutes:-30,rate:1}]};
 const c=orderCosts(o,[{op:'o',tipo:'S',qtd:10,custoUnit:5},{op:'o',tipo:'E',qtd:2,custoUnit:5},{op:'o',tipo:'S',qtd:1,custoUnit:null}],[{op:'o',selo:'x',pecas:10,tpOp:2}]);
 assert.equal(c.material,40);assert.equal(c.missingMaterials,1);assert.equal(c.labor,0);assert.equal(c.realMinutes,0);assert.equal(c.earnedMinutes,20);assert.equal(c.sealRequiresActual,true);
});
test('qualified assignment respects machine, cell, skill and individual effective capacity',()=>{
 const p={id:'p',ref:'P',ops:[{seq:1,op:'COSTURA',maq:'RETA',tp:2}]};
 const o={id:'o',prod:'p',qtd:100,status:'Costura',celula:'A'};
 const workers=[{id:'1',nome:'Ana',celula:'A',maquinas:['Reta'],skills:{COSTURA:3},minDia:100},{id:'2',nome:'Bia',celula:'B',maquinas:['Reta'],skills:{COSTURA:4}},{id:'3',nome:'Clara',celula:'A',maquinas:['OVERLOQUE'],skills:{COSTURA:4}},{id:'4',nome:'Dani',celula:'A',maquinas:['Reta'],skills:{COSTURA:2}},{id:'5',nome:'Eva',celula:'A',maquinas:['Reta'],skills:{COSTURA:4},minDia:0}];
 const r=qualifiedPlan([o],[p],[],workers,510,.8,1,x=>x);
 assert.equal(r.rows[0].allocations.length,1);assert.equal(r.rows[0].allocations[0].id,'1');assert.equal(r.rows[0].allocations[0].q,40);assert.equal(r.rows[0].remaining,60);assert.equal(r.workers.find(w=>w.id==='5').capacity,0);
});
