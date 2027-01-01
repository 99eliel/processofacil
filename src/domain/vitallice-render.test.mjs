import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as industrial from '../vitallice/industrial.mjs';
test('V2 renders all routes and populated industrial dialogs with a synthetic fixture',()=>{
 const mock=()=>({style:{},addEventListener(){},querySelectorAll(){return []},querySelector(){return null},classList:{add(){},remove(){}},showModal(){this.open=true},close(){this.open=false}});
 const nodes=new Map(),document={getElementById(id){if(!nodes.has(id))nodes.set(id,mock());return nodes.get(id)},querySelectorAll(){return []},querySelector(){return null},activeElement:null};
 const location={hash:''},window={pfV2:{company:'fixture',uid:'u',db:{collection(){return {onSnapshot(){}}}}},addEventListener(){},scrollTo(){},scrollY:0};
 const sandbox={document,window,location,console,setTimeout:()=>0,clearTimeout(){},qrcode:()=>({addData(){},make(){},getModuleCount:()=>1,isDark:()=>false}),localStorage:{getItem(){return ''},setItem(){}},crypto:globalThis.crypto,...industrial};
 let source=fs.readFileSync(new URL('../vitallice/erp.js',import.meta.url),'utf8').replace(/^import .*;\s*$/gm,'');
 source=source.replace('/* ================= INICIALIZAÇÃO ================= */','globalThis.audit={S,R,A,UI,opDetail,reservationDialog,opKey};\n/* ================= INICIALIZAÇÃO ================= */');
 vm.createContext(sandbox);vm.runInContext(source,sandbox);
 const {S,R,UI,opDetail,reservationDialog,opKey}=sandbox.audit;
 const p={id:'p',ref:'TEST',desc:'Teste',versao:'01',ops:[{seq:1,op:'Costurar',maq:'RETA',tp:2,fase:'COSTURA'}],mats:[{mat:'m',cons:1}]};
 S.prod.set(p.id,p);S.mat.set('m',{id:'m',cod:'TEC',desc:'Tecido',custo:2,stockLedger:50,reservedLedger:10});
 S.mov.set('m1',{id:'m1',tipo:'E',mat:'m',qtd:50,data:'2027-01-01'});
 S.equip.set('e',{id:'e',nome:'RETA',qtd:1});
 S.colab.set('c',{id:'c',nome:'Ana',ativo:true,maquinas:['RETA'],skills:{[opKey('Costurar')]:3},minDia:300});
 const o={id:'o',num:10,prod:'p',status:'Costura',qtd:20,fichaSnapshot:industrial.makeOrderSnapshot(p),reservations:[{mat:'m',qtd:10}],costPlan:{materials:[{mat:'m',qtd:20,unit:2}],minutes:40,rate:.35},apontMode:'selo'};
 S.op.set(o.id,o);
 for(const [name,r] of Object.entries(R)){const html=r();assert.equal(typeof html,'string',name);assert.ok(!html.includes('Erro ao montar'),name)}
 assert.equal(Object.keys(R).length,20);
 assert.match(R.custos(),/Subtotal registrado/);assert.match(R.capacidade(),/Ana/);assert.match(R.estoque(),/Saldo físico/);
 opDetail(o.id);assert.match(document.getElementById('dlgF').innerHTML,/Materiais e reserva/);
 reservationDialog(o);assert.match(document.getElementById('dlgB').innerHTML,/Reservado nesta OP/);
});
