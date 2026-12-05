
import test from 'node:test'
import assert from 'node:assert/strict'
import {studyTimes,calculateCapacity,operationTime,emptyStudy,teamProduction,withTeamTarget,balanceContext} from './capacityStudy.ts'
test('CRONOMETRAGENS linha 6: limites estritos, 8 observações, tempo padrão em minutos',()=>{
 const s=studyTimes([33,21,24,21,24,22,23,22,18].map((seconds,i)=>({seconds,id:String(i),source:'manual'})),25,25)
 assert.equal(s.accepted.length,8)
 assert.ok(Math.abs(s.standardMin-0.45572916666666663)<1e-12)
})
test('carga agrupa máquinas, mão de obra inclui operação manual e capacidade usa gargalo',()=>{
 const ops=[{id:'1',name:'a',machine:'Reta',standardMin:2,manual:false},{id:'2',name:'b',machine:'reta',standardMin:1,manual:false},{id:'3',name:'c',machine:'',standardMin:1,manual:true}]
 const c=calculateCapacity(ops,{target:340,minutes:530,efficiency:85,days:21,people:4,machines:{reta:2}})
 assert.equal(c.rows.length,1);assert.equal(c.rows[0].rounded,3);assert.equal(c.peopleRequired,4)
 assert.ok(Math.abs(c.actual-901/3)<1e-9)
 assert.equal(calculateCapacity([...ops,{id:'4',name:'sem tempo',machine:'Reta',standardMin:null,manual:false}],{target:340,minutes:530,efficiency:85,days:21,people:4,machines:{reta:2}}).actual,null)
 assert.equal(operationTime(emptyStudy(),2),2)
})

test('meta pela equipe: exemplo do contratante e recálculo pela eficiência',()=>{const ops=[{id:'a',name:'A',machine:'Reta',manual:false,standardMin:10}],p={target:340,minutes:510,efficiency:80,days:21,people:5,machines:{reta:5}};const result=teamProduction(ops,p);assert.equal(result.theoretical,255);assert.equal(result.effective,2040);assert.equal(result.target,204);const next=withTeamTarget(ops,p);assert.equal(next.target,204);assert.equal(calculateCapacity(ops,next).rows[0].rounded,5);assert.equal(withTeamTarget(ops,{...p,people:6}).target,244);assert.equal(withTeamTarget(ops,{...p,efficiency:100}).target,255);assert.equal(teamProduction([{...ops[0],standardMin:null}],p).target,null);assert.equal(teamProduction(ops,{...p,people:null}).target,null)})
test('equipe nominal usa jornadas e eficiências individuais, excluindo inativos',()=>{const ops=[{id:'a',name:'A',machine:'Reta',manual:false,standardMin:10}],worker={id:'a',name:'A',active:true,skills:[],allSkills:true,minutes:null,efficiency:null},p={target:340,minutes:510,efficiency:80,days:21,people:5,machines:{reta:2},balance:{workers:[worker,{...worker,id:'b',minutes:300,efficiency:50},{...worker,id:'c',active:false}],allocations:[]}};const next=withTeamTarget(ops,p);assert.equal(next.people,2);assert.equal(next.target,55);assert.equal(teamProduction(ops,p).effective,558);assert.equal(calculateCapacity(ops,next).peopleCapacity,55.8)})

test('referência de balanceamento a 100% e meta efetiva são separadas',()=>{const ops=[{id:'a',name:'A',machine:'Reta',manual:false,standardMin:10}],p={target:0,minutes:510,efficiency:80,days:21,people:5,machines:{reta:5}};const next=withTeamTarget(ops,p);assert.equal(next.target,204);assert.equal(next.balanceTarget,255);assert.equal(balanceContext(next).target,255);assert.equal(balanceContext(next).nominalMachineTime,true);assert.equal(balanceContext(p).target,0)})
