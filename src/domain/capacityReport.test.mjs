
import test from 'node:test'
import assert from 'node:assert/strict'
import {buildCapacityReport,escapeReport} from './capacityReport.ts'
import {calculateCapacity,studyTimes,emptyStudy} from './capacityStudy.ts'
import {analyzeLabor} from './laborBalance.ts'
test('relatório inclui snapshot, tempos, recursos, distribuição e escapamento de texto',()=>{
 const operations=[{id:'a',name:'Costura <teste>',machine:'Reta',standardMin:5,manual:false,code:'10',originalMin:4,tool:'Calcador',deviceCode:'RB-01',setting:'',source:'Cronometragem'}]
 const snapshot={productDescription:'Camisa & gola',client:'Cliente',revisionStatus:'padrao',operations}
 const plan={id:'a-1',productCode:'a',revision:1,target:100,minutes:480,efficiency:100,days:21,people:1,machines:{reta:1},studies:{a:{...emptyStudy(),samples:[{id:'m',seconds:240,source:'Manual'}]}},updatedAt:'2026-12-02T20:00:00Z',author:'Teste',balance:{workers:[{id:'w',name:'Maria',minutes:null,efficiency:null,skills:['reta'],allSkills:false,active:true}],allocations:[{id:'x',operationId:'a',workerId:'w',quantity:100}]}}
 const calc=calculateCapacity(operations,plan),labor=analyzeLabor(operations,plan.balance,plan)
 const html=buildCapacityReport({company:'Empresa',plan,snapshot,legacy:false,calc,labor,studies:{a:studyTimes(plan.studies.a.samples,25,25)}})
 for(const term of ['Camisa &amp; gola','Costura &lt;teste&gt;','Maria','RB-01','Máquinas insuficientes','jornada excedida','Medições registradas','A4 landscape','table-header-group'])assert.ok(html.includes(term),term)
 assert.ok(!html.includes('Costura <teste>'))
 assert.equal(escapeReport('<script>&"'), '&lt;script&gt;&amp;&quot;')
 assert.match(buildCapacityReport({company:'Empresa',plan,snapshot,legacy:true,calc,labor,studies:{}}),/não congeladas no salvamento/)
})
