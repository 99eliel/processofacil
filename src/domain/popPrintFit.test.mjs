import test from 'node:test'
import assert from 'node:assert/strict'
import {popPrintScale} from './popPrintFit.ts'
test('fits whole sheet without enlarging or clipping',()=>{
 assert.equal(popPrintScale(900,600,1000,700),1)
 const s=popPrintScale(1000,1400,1000,700)
 assert.ok(s>0&&s<.5)
 assert.ok(1400*s<=698)
 assert.ok(1000*s<=998)
 assert.equal(popPrintScale(0,0,0,0),1)
})
