
import test from 'node:test'
import assert from 'node:assert/strict'
import {studyTimes,calculateCapacity,operationTime,emptyStudy} from './capacityStudy.ts'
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
