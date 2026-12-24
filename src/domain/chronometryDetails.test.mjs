import test from 'node:test'
import assert from 'node:assert/strict'
import {explainCycleStudy} from './popChronometry.ts'
const study={operator:'OPERADOR',operatorId:'',phase:'COSTURA',machine:'RETA',operation:'COSTURAR',samplesMs:[10000,10000,10000,15000],tolerancePct:20,dailyMinutes:510}
test('shows every cycle in original order and exactly the filter used in the calculation',()=>{
 const result=explainCycleStudy(study,0.2)
 assert.deepEqual(result.cycles.map(c=>[c.number,c.seconds,c.accepted]),[[1,10,true],[2,10,true],[3,10,true],[4,15,false]])
 assert.equal(result.avg,11.25);assert.equal(result.filtered,10);assert.equal(result.standardMin,0.2);assert.equal(result.matchesStored,true)
})
test('does not claim a manual or changed sheet time was derived from a linked study',()=>{
 assert.equal(explainCycleStudy(study,0.21).matchesStored,false)
 assert.equal(explainCycleStudy(study,null).matchesStored,false)
})
test('preserves zero tolerance behavior and boundary exclusions',()=>{
 const zero=explainCycleStudy({...study,samplesMs:[10000,10000],tolerancePct:0},1/6)
 assert.equal(zero.cycles.every(c=>c.accepted),true)
 const boundary=explainCycleStudy({...study,samplesMs:[8000,10000,12000]},0.2)
 assert.deepEqual(boundary.cycles.map(c=>c.accepted),[false,true,false])
})
