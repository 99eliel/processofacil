
import test from 'node:test'
import assert from 'node:assert/strict'
import {parseComparison,comparisonTotals} from './spreadsheetComparison.ts'
test('comparação soma ocupações por nome, preserva frações e ignora slots vazios',()=>{const x=parseComparison(JSON.stringify({schema:'pf-spreadsheet-comparison-v1',title:'Exemplo',source:'Teste',minutes:510,people:5,efficiency:80,operators:['A','B'],operations:[{id:'1',name:'Primeira',machine:'Reta',standardMin:4,slots:[{worker:'A',percent:49.25},{worker:'',percent:25}]},{id:'2',name:'Segunda',machine:'',standardMin:6,slots:[{worker:'A',percent:48.75},{worker:'B',percent:50}]}]}));const r=comparisonTotals(x);assert.equal(r.total,10);assert.equal(r.reference,255);assert.equal(r.expected,204);assert.equal(r.loads[0].percent,98);assert.equal(r.loads[1].percent,50);assert.throws(()=>parseComparison(JSON.stringify({...x,operators:['B']})))})
