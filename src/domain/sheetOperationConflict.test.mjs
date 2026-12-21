import test from 'node:test'
import assert from 'node:assert/strict'
import { operationSignature, assertOperationsUnchanged } from './sheetOperationConflict.ts'

test('ficha desatualizada não apaga tempo ou vínculo de POP gravado em outra sessão', () => {
  const base = [{ id:'1', nome:'Costura', tempoPadraoMin:null }]
  const signature = operationSignature(base)
  assert.doesNotThrow(() => assertOperationsUnchanged(signature, [{...base[0], aparelhoCodigo:''}]))
  assert.throws(() => assertOperationsUnchanged(signature, [{...base[0], tempoPadraoMin:2}]), /alteradas/)
  assert.throws(() => assertOperationsUnchanged(signature, [{...base[0], pop:{id:'pop-1'}}]), /alteradas/)
  assert.throws(() => assertOperationsUnchanged(undefined, base), /alteradas/)
})
