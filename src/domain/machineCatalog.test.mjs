
import test from 'node:test'
import assert from 'node:assert/strict'
import {machineCode,machineName,validMachineCode,machineDocumentId,machineSelection,manualSelection} from './machineCatalog.ts'
test('código normalizado e único por equipamento; nome pode se repetir',()=>{assert.equal(machineDocumentId(' ret-001 '),machineDocumentId('RET-001'));assert.notEqual(machineDocumentId('RET-001'),machineDocumentId('RET-002'));assert.equal(machineName(' overloque   5 fios '),'OVERLOQUE 5 FIOS');assert.equal(machineCode(' a-1 '),'A-1');assert.equal(validMachineCode('A/B'),false);assert.equal(validMachineCode('RET-001'),true);assert.deepEqual(machineSelection({id:'RET-001',nome:'RETA',codigo:'RET-001',ativo:true}),{maquina:'RETA',maquinaId:'RET-001',maquinaCodigo:'RET-001'});assert.equal(manualSelection.maquinaCodigo,'')})
