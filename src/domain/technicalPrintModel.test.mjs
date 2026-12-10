import test from 'node:test'
import assert from 'node:assert/strict'
import { buildConsumptionPrintRows, consumptionCutFields, editConsumptionCut, buildConsumptionCutPrintRows, buildMaterialPrintDetails, materialColorPrintValue, formatMaterialConsumption } from './technicalPrintModel.ts'

test('impressão reflete todos os nomes novos dos Dados de consumo preservando valores legados', () => {
  const rows=buildConsumptionPrintRows({
    encaixe:'Corpo Polo 01',consumoTecido:'P/M/G',comprimentoRisco:'6 m',
    alturaEnfesto:'1,55 m/peça',numeroFolhas:'1,60 m',perdasPercentual:'92%',
  })
  assert.deepEqual(rows,[
    ['MODELO','Corpo Polo 01'],['GRADE ENCAIXADA','P/M/G'],
    ['COMPRIMENTO DO RISCO','6 m'],['CONSUMO','1,55 m/peça'],
    ['LARGURA DO TECIDO','1,60 m'],['APROVEITAMENTO','92%'],
  ])
})
test('impressão de materiais não omite perda, cor, observação e referência',()=>{
  const line={id:'b',materialId:'m',codigoSnapshot:'MAT-1',descricaoSnapshot:'Malha',
    corRegra:'fixa',corFixa:'Azul marinho',consumo:0.32,unidade:'kg',
    perdaPercentual:5,observacao:'Varia de acordo com o lote',
    referenciaFornecedorSnapshot:'REF-42'}
  assert.deepEqual(buildMaterialPrintDetails(line),[
    {label:'PERDA',value:'5%'},{label:'COR',value:'Azul marinho'},
    {label:'OBSERVAÇÃO',value:'Varia de acordo com o lote'},
    {label:'REF. FORNECEDOR',value:'REF-42'},
  ])
  assert.equal(materialColorPrintValue({...line,corRegra:'produto'}),'Segue produto')
  assert.equal(materialColorPrintValue({...line,corRegra:'nao_aplica'}),'Não se aplica')
})
test('linhas antigas sem observação ou consumo novo permanecem imprimíveis',()=>{
  const rows=buildConsumptionPrintRows({
    encaixe:'',consumoTecido:'',comprimentoRisco:'',alturaEnfesto:'',
    numeroFolhas:'',perdasPercentual:'8%',
  })
  assert.deepEqual(rows,[['APROVEITAMENTO','8%']])
  const meta=buildMaterialPrintDetails({corRegra:'nao_aplica',perdaPercentual:0})
  assert.equal(meta.find(x=>x.label==='PERDA')?.value,'0%')
})

test('consumo pequeno não é arredondado para zero na impressão',()=>{
  assert.equal(formatMaterialConsumption(0.0001,'kg'),'0,0001 kg')
  assert.equal(formatMaterialConsumption(1.2555,'m'),'1,2555 m')
})

test('Consumo/Corte une somente campos equivalentes e preserva significados legados',()=>{
 const r={processoCorte:{encaixe:'MPU 03 CAM GC MC CR',consumoTecido:'P/M/G/GG',comprimentoRisco:'2,20 M',alturaEnfesto:'1,25 M',numeroFolhas:'1,60 M',perdasPercentual:'85%'},corteIndustrial:{encaixe:'IMPAR',consumoTecido:'1,25m',comprimentoRisco:'',alturaEnfesto:'12 CM',numeroFolhas:'50',perdasPercentual:'15%'}}
 const rows=buildConsumptionCutPrintRows(r)
 assert.equal(rows.length,10)
 assert.equal(rows.find(([k])=>k==='ENCAIXE')[1],'ÍMPAR')
 assert.equal(rows.find(([k])=>k==='CONSUMO DE TECIDO')[1],'1,25 M')
 assert.equal(rows.find(([k])=>k==='ALTURA MÁXIMA DO ENFESTO')[1],'12 CM')
 assert.equal(rows.find(([k])=>k==='APROVEITAMENTO')[1],'85%')
 assert.equal(rows.find(([k])=>k==='PERDAS (%)')[1],'15%')
 const conflict={...r,corteIndustrial:{...r.corteIndustrial,consumoTecido:'2 M'}}
 assert.equal(consumptionCutFields(conflict).find(f=>f.key==='consumo').conflict,'2 M')
 const edited=editConsumptionCut(conflict,'consumo','1,50 M')
 assert.equal(edited.processoCorte.alturaEnfesto,'1,50 M')
 assert.equal(edited.corteIndustrial.consumoTecido,'1,50 M')
 assert.equal(edited.corteIndustrial.alturaEnfesto,'12 CM')
 assert.equal(consumptionCutFields(edited).find(f=>f.key==='consumo').conflict,'')
 assert.equal(editConsumptionCut(edited,'consumo','').corteIndustrial.consumoTecido,'')
 assert.equal(consumptionCutFields({...r,processoCorte:{...r.processoCorte,alturaEnfesto:''}}).find(f=>f.key==='consumo').value,'1,25m')
})
