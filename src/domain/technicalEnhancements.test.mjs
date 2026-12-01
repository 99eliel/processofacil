
import test from 'node:test'
import assert from 'node:assert/strict'
import {consolidateMachines,technicalTotal} from './technicalEnhancements.ts'
test('MPU 18: máquina reta 8,45, interlock 3,56 e total 14,05 incluindo manual',()=>{
 const ops=[['Reta',1.15],['Manual',.24],['Reta',1.5],['Interlock',.5],['Reta',2.5],['Interlock',1.2],['Reta',1.5],['Interlock',.76],['Interlock',1.1],['Reta',1],['Reta',.8],['Manual',1],['Manual',.8]].map(([maquina,tempoPadraoMin])=>({maquina,tempoPadraoMin,ferramenta:''}))
 const m=consolidateMachines(ops)
 assert.equal(m.length,2)
 assert.ok(Math.abs(m[0].minutes-8.45)<1e-9)
 assert.ok(Math.abs(m[1].minutes-3.56)<1e-9)
 assert.ok(Math.abs(technicalTotal({operacoes:ops,dnaProduto:{tempoPadraoMin:null}})-14.05)<1e-9)
 assert.equal(technicalTotal({operacoes:[{tempoPadraoMin:null}],dnaProduto:{tempoPadraoMin:14.05}}),null)
})
