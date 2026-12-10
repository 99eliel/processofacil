
import test from 'node:test'
import assert from 'node:assert/strict'
import {consolidateMachines,technicalTotal,operationTimeSummary,formatStandardMinutes} from './technicalEnhancements.ts'
test('MPU 18: máquina reta 8,45, interlock 3,56 e total 14,05 incluindo manual',()=>{
 const ops=[['Reta',1.15],['Manual',.24],['Reta',1.5],['Interlock',.5],['Reta',2.5],['Interlock',1.2],['Reta',1.5],['Interlock',.76],['Interlock',1.1],['Reta',1],['Reta',.8],['Manual',1],['Manual',.8]].map(([maquina,tempoPadraoMin])=>({maquina,tempoPadraoMin,ferramenta:''}))
 const m=consolidateMachines(ops)
 assert.equal(m.length,2)
 assert.ok(Math.abs(m[0].minutes-8.45)<1e-9)
 assert.ok(Math.abs(m[1].minutes-3.56)<1e-9)
 assert.ok(Math.abs(technicalTotal({operacoes:ops,dnaProduto:{tempoPadraoMin:null}})-14.05)<1e-9)
 assert.equal(technicalTotal({operacoes:[{tempoPadraoMin:null}],dnaProduto:{tempoPadraoMin:14.05}}),null)
})

test('consolida acessórios com códigos distintos e mantém operações antigas',()=>{
 const ops=[{maquina:'Reta',ferramenta:'Aparelho',aparelhoCodigo:'RB-2V 15',tempoPadraoMin:1},{maquina:'Reta',ferramenta:'Aparelho',aparelhoCodigo:'RB-2V 15',tempoPadraoMin:1},{maquina:'Reta',ferramenta:'Aparelho',aparelhoCodigo:'AB-03',tempoPadraoMin:1},{maquina:'Reta',ferramenta:'Calcador',tempoPadraoMin:1}];
 assert.deepEqual(consolidateMachines(ops)[0].tools,['Aparelho — Cód. RB-2V 15','Aparelho — Cód. AB-03','Calcador'])
})

test('DNA soma tempos automaticamente e distingue carga parcial de total válido',()=>{const ops=[{tempoPadraoMin:1.15},{tempoPadraoMin:5}];assert.deepEqual(operationTimeSummary(ops),{partial:6.15,missing:0,count:2,total:6.15});assert.equal(operationTimeSummary(ops.slice(0,1)).total,1.15);assert.deepEqual(operationTimeSummary([...ops,{tempoPadraoMin:null}]),{partial:6.15,missing:1,count:3,total:null});assert.equal(technicalTotal({operacoes:[],dnaProduto:{tempoPadraoMin:99}}),null);assert.equal(operationTimeSummary([{tempoPadraoMin:0},{tempoPadraoMin:-2},{tempoPadraoMin:Infinity}]).missing,3)})

test('tempo padrão sempre tem duas casas decimais sem mudar valores de cálculo',()=>{assert.equal(formatStandardMinutes(.2),'0,20');assert.equal(formatStandardMinutes(1.1),'1,10');assert.equal(formatStandardMinutes(13.2),'13,20');assert.equal(formatStandardMinutes(5),'5,00');assert.equal(formatStandardMinutes(1.234),'1,23');assert.equal(formatStandardMinutes(null),'—');assert.equal(operationTimeSummary([{tempoPadraoMin:1.234},{tempoPadraoMin:.2}]).total,1.434)})
