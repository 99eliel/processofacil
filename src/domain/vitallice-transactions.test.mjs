import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as industrial from '../vitallice/industrial.mjs';

// Simulate the document reads/writes of the actual adapter. Does not emulate
// Firebase security rules or concurrent retry behavior.
function fixture(records){
 const source=fs.readFileSync(new URL('../vitallice/entry.js',import.meta.url),'utf8');
 const code=source.slice(source.indexOf('function adapter(s)'),source.indexOf('function download('));
 const db=new Map(),stamp='2027-01-01T12:00:00.000Z';
 const allowed=new Set(['cfg','mat','op','mov','apont','prod','ped']);
 const key=(c,id)=>'vitalliceV2/co/'+c+'/'+id;
 const put=(c,obj)=>db.set(key(c,obj.id),{id:obj.id,upd:obj.upd||stamp,payload:JSON.stringify({...obj,upd:obj.upd||stamp})});
 for(const [c,items] of Object.entries(records))for(const obj of items)put(c,obj);
 const get=(c,id)=>JSON.parse(db.get(key(c,id)).payload);
 const ctx={...industrial,db,allowed,current:()=>{},validId:id=>typeof id==='string'&&!!id,doc:(_db,...parts)=>parts.join('/'),crypto:globalThis.crypto,TextEncoder,serverTimestamp:()=>stamp,
  async runTransaction(_db,fn){
   const writes=new Map();
   const value=await fn({async get(path){assert.equal(writes.size,0,'read after write');const x=db.get(path);return {exists:()=>!!x,data:()=>x}},set(path,obj){writes.set(path,obj)},delete(path){writes.set(path,null)}});
   for(const [path,obj] of writes)if(obj===null)db.delete(path);else db.set(path,obj);
   return value;
  }};
 const adapter=vm.runInNewContext(code+'\nadapter({company:"co",uid:"u"})',ctx);
 return {adapter,get,put};
}
const op=(id,q)=>({id,qtd:q,num:id,status:'Costura',fichaSnapshot:{id:'p',mats:[{mat:'m',cons:1}],ops:[]}});
test('reservation transaction, conflicting allocation, protected stock, partial consumption and return',async()=>{
 const {adapter,get}=fixture({mat:[{id:'m',custo:5,stockLedger:100}],op:[op('a',70),op('b',40)]});
 const obs=(physical,reserved)=>[{id:'m',upd:get('mat','m').upd,physical,reserved}];
 await adapter.setReservations(get('op','a'),'reserve',obs(100,0),[]);
 assert.equal(get('mat','m').reservedLedger,70);
 await assert.rejects(adapter.setReservations(get('op','b'),'reserve',obs(100,70),[]),/insuficiente/);
 assert.equal(get('mat','m').reservedLedger,70);
 const initial=get('op','a');
 await adapter.registerMovement({id:'s1',mat:'m',op:'a',tipo:'S',qtd:60},get('mat','m'),100,0,70,initial);
 assert.equal(get('mat','m').stockLedger,40);assert.equal(get('mat','m').reservedLedger,10);assert.equal(get('op','a').reservations[0].qtd,10);
 await assert.rejects(adapter.registerMovement({id:'s2',mat:'m',tipo:'S',qtd:31},get('mat','m'),40,0,10),/reservada/);
 const src=get('mov','s1');
 await adapter.registerMovement({id:'e1',mat:'m',op:'a',tipo:'E',qtd:10,returnOf:'s1'},get('mat','m'),40,0,10,get('op','a'),src);
 assert.equal(get('mat','m').stockLedger,50);assert.equal(get('mov','s1').returnedQty,10);assert.equal(get('mov','e1').custoUnit,5);
 await assert.rejects(adapter.registerMovement({id:'e2',mat:'m',op:'a',tipo:'E',qtd:51},get('mat','m'),50,0,10,get('op','a'),get('mov','s1')),/incompatível/);
 await adapter.setReservations(get('op','a'),'release',obs(50,10),[]);
 assert.equal(get('mat','m').reservedLedger,0);assert.equal(get('op','a').reservations.length,0);
});
test('failed reservation of one material leaves all materials unchanged',async()=>{
 const o={...op('a',10),fichaSnapshot:{id:'p',mats:[{mat:'m',cons:1},{mat:'n',cons:1}]}};
 const {adapter,get}=fixture({mat:[{id:'m',stockLedger:40},{id:'n',stockLedger:5}],op:[o]});
 const obs=['m','n'].map(id=>({id,upd:get('mat',id).upd,physical:get('mat',id).stockLedger,reserved:0}));
 await assert.rejects(adapter.setReservations(get('op','a'),'reserve',obs,[]),/insuficiente/);
 assert.equal(get('mat','m').reservedLedger,undefined);assert.equal(get('op','a').reservations,undefined);
});
test('OP release freezes approved material prices and minute rate',async()=>{
 const p={id:'p',ref:'REF',ops:[{seq:1,op:'A',tp:2}],mats:[{mat:'m',cons:3}]};
 const {adapter,get}=fixture({cfg:[{id:'geral',custoMin:.5},{id:'revision-p',kind:'revision',productId:'p',snapshot:p}],prod:[{...p,approvedRevisionId:'revision-p'}],op:[{id:'a',prod:'p',num:1,status:'Rascunho',qtd:10}],mat:[{id:'m',custo:4}]});
 await adapter.releaseOrder(get('op','a'));
 const r=get('op','a');assert.equal(r.costPlan.materials[0].qtd,30);assert.equal(r.costPlan.materials[0].unit,4);assert.equal(r.costPlan.minutes,20);assert.equal(r.costPlan.rate,.5);
});
test('actual labor correction and finishing correction append history',async()=>{
 const {adapter,get}=fixture({op:[{...op('a',70),apontMode:'selo',finalPieces:30}],cfg:[{id:'geral',custoMin:.7}]});
 await adapter.logActualLabor(get('op','a'),30,'turno');
 await adapter.logActualLabor(get('op','a'),0,'duplicado',0);
 assert.equal(get('op','a').laborActual[1].minutes,-30);assert.equal(get('op','a').laborActual[1].rate,.7);
 await assert.rejects(adapter.logActualLabor(get('op','a'),0,'duplicado',0),/corrigido/);
 await adapter.correctFinished(get('op','a'),10,'contagem');
 assert.equal(get('op','a').finalPieces,20);assert.equal(get('op','a').finalHistory[0].q,-10);
});
