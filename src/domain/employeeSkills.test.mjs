
import test from 'node:test'
import assert from 'node:assert/strict'
import {employeeMachineOptions} from './employeeSkills.ts'
test('machine options prioritize actual technical sheets and preserve custom skills',()=>{
 const options=employeeMachineOptions(['RETA',' Overloque 5 fios ','RETA'],['máquina especial'])
 assert.equal(options.filter(x=>x.key==='reta').length,1)
 assert.ok(options[0].inSheet)
 assert.equal(options.find(x=>x.key==='reta').label,'RETA')
 assert.ok(options.some(x=>x.key==='máquina especial'))
 assert.ok(options.some(x=>x.key==='manual'))
 assert.ok(options.some(x=>x.key==='galoneira'))
 assert.ok(options.some(x=>x.key==='overloque 5 fios'&&x.inSheet))
})
