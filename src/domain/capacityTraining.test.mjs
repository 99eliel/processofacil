
import test from 'node:test'
import assert from 'node:assert/strict'
import {calculateCapacity} from './capacityStudy.ts'
test('referência 14: carga agregada com 85% e meta inteira de 108',()=>{
 const values=[35.21093223905724,.4385416666666667,4.009027777777778,1.451388888888889,1.4666666666666668,1.4409722222222223]
 const ops=values.map((standardMin,i)=>({id:String(i),name:String(i),machine:String(i),manual:false,standardMin}))
 const c=calculateCapacity(ops,{target:108,minutes:510,efficiency:85,days:21,people:11,machines:{0:9,1:1,2:1,3:1,4:1,5:1}})
 assert.ok(Math.abs(c.total-44.017529461279466)<1e-10)
 assert.equal(c.peopleRequired,11);assert.equal(c.rows.reduce((a,r)=>a+r.rounded,0),14)
 assert.equal(Math.floor(c.actual),108)
})
