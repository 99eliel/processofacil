
import test from 'node:test'
import assert from 'node:assert/strict'
import {newTimer,resumeTimer,pauseTimer,elapsedTime,markerTimes,formatTimer} from './popTimer.ts'
test('pausa exclui intervalo parado e marcador registra etapa e acumulado',()=>{
 let s=resumeTimer(newTimer(),1000)
 s=pauseTimer(s,41000)
 assert.equal(elapsedTime(s,80000),40000)
 s={...s,name:'Posicionar'}
 assert.deepEqual(markerTimes(s),{name:'Posicionar',durationMs:40000,totalMs:40000})
 s={...s,markedMs:s.elapsedMs,name:'Costurar'}
 s=resumeTimer(s,80000)
 assert.throws(()=>markerTimes(s))
 s=pauseTimer(s,115000)
 assert.deepEqual(markerTimes(s),{name:'Costurar',durationMs:35000,totalMs:75000})
 assert.equal(formatTimer(75000),'00:01:15.00')
 assert.throws(()=>markerTimes({...s,markedMs:75000}))
 assert.throws(()=>markerTimes({...s,name:''}))
})
