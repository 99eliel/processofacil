import test from 'node:test'
import assert from 'node:assert/strict'
import {buildProductionOrderPrint} from './productionOrderPrint.ts'

test('impressão inclui quantidade, tempos e materiais sem ocultar dados e escapa texto',()=>{
 const order={numero:'OP-1',status:'liberada',prazo:'2026-12-21',observacao:'<script>alert(1)</script>',itens:[{id:'a',produtoCodigo:'CAM',produtoDescricao:'Camisa',revisao:2,quantidadeTotal:100,variantes:[{nome:'M',quantidade:100}]}],operacoes:[{itemId:'a',operacao:{ordem:1,nome:'Costura',maquina:'Reta',tempoPadraoMin:2}}],kit:[{codigoSnapshot:'T',descricaoSnapshot:'Tecido',quantidadeNecessaria:20,unidade:'m',corRegra:'produto'}]}
 const html=buildProductionOrderPrint(order,'Empresa')
 assert.match(html,/200,00 min/);assert.match(html,/Costura/);assert.match(html,/Tecido/);assert.match(html,/21\/12\/2026/);assert.doesNotMatch(html,/<script>/);assert.match(html,/&lt;script&gt;/)
})
test('rascunho informa que ainda não possui tempos congelados',()=>{
 const html=buildProductionOrderPrint({numero:'OP-2',status:'rascunho',itens:[{id:'x',produtoCodigo:'A',produtoDescricao:'Produto',quantidadeTotal:1,variantes:[]}],operacoes:[],kit:[]},'')
 assert.match(html,/processos e tempos serão copiados ao liberar/)
})
