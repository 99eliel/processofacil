import test from 'node:test'
import assert from 'node:assert/strict'
import { requireTimedOperations, orderTimes } from './orderTime.ts'

test('ordem exige tempos válidos e calcula a carga para cada item',()=>{
 assert.throws(()=>requireTimedOperations([{nome:'Costura',tempoPadraoMin:null}],'CAMISA'),/Costura/)
 assert.throws(()=>requireTimedOperations([], 'CAMISA'),/operações/)
 assert.doesNotThrow(()=>requireTimedOperations([{nome:'Costura',tempoPadraoMin:1.2}],'CAMISA'))
 const items=[{id:'a',quantidadeTotal:10},{id:'b',quantidadeTotal:5}]
 const tasks=[{itemId:'a',operacao:{ordem:1,tempoPadraoMin:1.2}},{itemId:'a',operacao:{ordem:2,tempoPadraoMin:0.8}},{itemId:'b',operacao:{ordem:1,tempoPadraoMin:null}}]
 const result=orderTimes(items,tasks)
 assert.equal(result[0].perPiece,2);assert.equal(result[0].total,20);assert.equal(result[1].total,null)
})
