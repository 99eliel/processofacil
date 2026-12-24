import test from 'node:test'
import assert from 'node:assert/strict'
import {parseChronometryImport} from './chronometryImport.ts'
const data=()=>({schema:'pf-chronometry-import-v1',source:'Teste sintético',dailyMinutes:530.4,products:[{code:'REF 1',name:'PRODUTO',operations:[{row:5,name:'COSTURAR',machine:'RETA',operator:'OPERADOR',phase:'COSTURA',samplesMs:[10000,10000,10000],tolerancePct:20,standardMin:0.2},{row:6,name:'REVISAR',machine:'MANUAL',operator:'OPERADOR',phase:'REVISÃO',samplesMs:[],tolerancePct:20,standardMin:null}]}]})
test('imports cycles and preserves missing times',()=>{const p=parseChronometryImport(JSON.stringify(data())).products[0];assert.equal(p.operations[0].standardMin,.2);assert.equal(p.operations[1].standardMin,null)})
test('rejects inconsistent times and duplicate references',()=>{const d=data();d.products[0].operations[0].standardMin=20;assert.throws(()=>parseChronometryImport(JSON.stringify(d)),/divergente/);const e=data();e.products.push(structuredClone(e.products[0]));assert.throws(()=>parseChronometryImport(JSON.stringify(e)),/duplicadas/)})
