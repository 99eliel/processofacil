
import test from 'node:test'
import assert from 'node:assert/strict'
import {cycleResults,validCycleStudy,expandCycleMarker} from './popChronometry.ts'
test('reproduz linha 5 da planilha VITALLICE, tolerância 20%',()=>{const samples=[25,24,33,32,31,38,31,21,28,28,29,27,25,23,24,29,35,23,30,40].map(s=>s*1000),r=cycleResults(samples,20,530.4);assert.equal(r.avg,28.8);assert.equal(r.accepted.length,14);assert.ok(Math.abs(r.standardMin-0.5657142857142857)<1e-12);assert.ok(Math.abs(r.day-937.5757575757575)<1e-9)})
test('estudo preserva amostras e nunca importa total como ciclo',()=>{const s={operator:'TESTE',operatorId:'',phase:'COSTURA',machine:'RETA',operation:'COSTURAR',samplesMs:[20000,30000],tolerancePct:20,dailyMinutes:510};assert.equal(validCycleStudy(s),true);const r=expandCycleMarker({id:'study',cycleStudy:s});assert.deepEqual(r.map(m=>m.durationMs),[20000,30000]);assert.deepEqual(r.map(m=>m.totalMs),[20000,50000]);assert.equal(validCycleStudy({...s,samplesMs:Array(21).fill(1)}),false)})
