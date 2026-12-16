import test from 'node:test'
import assert from 'node:assert/strict'
import {nextOperationCode,applyMeasuredTime} from './productChronometry.ts'
test('código sequencial não repete operações existentes',()=>{assert.equal(nextOperationCode([{codigo:'10'},{codigo:'30'},{codigo:'ABC'}]),'40');assert.equal(nextOperationCode([]),'10')})
test('aplica tempo somente à operação selecionada e rejeita concorrência',()=>{const ops=[{id:'1',nome:'A',maquina:'RETA',tempoPadraoMin:null,chronometryPopId:'p'},{id:'2',nome:'B',tempoPadraoMin:5}],target={productCode:'REF',revision:1,operationId:'1',name:'A',machine:'RETA',previousTime:null};const next=applyMeasuredTime(ops,target,'p','study',1.234);assert.equal(next[0].tempoPadraoMin,1.234);assert.equal(next[0].chronometryStudyId,'study');assert.equal(next[1],ops[1]);assert.throws(()=>applyMeasuredTime(next,target,'p','study2',2));assert.throws(()=>applyMeasuredTime(ops,target,'other','study',2))})
