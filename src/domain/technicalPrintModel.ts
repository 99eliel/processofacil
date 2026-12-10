import type { BomLine, TechnicalCuttingProcess } from './types.ts'

/** Títulos de impressão devem refletir a edição, sem reinterpretar valores salvos em chaves legadas. */
export function buildConsumptionPrintRows(data: TechnicalCuttingProcess): string[][] {
  return [
    ['MODELO', data.encaixe],
    ['GRADE ENCAIXADA', data.consumoTecido],
    ['COMPRIMENTO DO RISCO', data.comprimentoRisco],
    ['CONSUMO', data.alturaEnfesto],
    ['LARGURA DO TECIDO', data.numeroFolhas],
    ['APROVEITAMENTO', data.perdasPercentual],
  ].filter(([, value]) => typeof value === 'string' && value.trim().length > 0)
}

export function materialColorPrintValue(line: BomLine): string {
  if (line.corRegra === 'fixa') return line.corFixa?.trim() || 'Cor fixa não informada'
  if (line.corRegra === 'produto') return 'Segue produto'
  return 'Não se aplica'
}

export type PrintMaterialDetail = { label: string; value: string }

export function buildMaterialPrintDetails(line: BomLine): PrintMaterialDetail[] {
  const number = Number(line.perdaPercentual)
  const details: PrintMaterialDetail[] = [
    ...(line.perdaPercentual != null && Number.isFinite(number)
      ? [{ label: 'PERDA', value: number.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + '%' }] : []),
    { label: 'COR', value: materialColorPrintValue(line) },
    { label: 'OBSERVAÇÃO', value: line.observacao?.trim() || '' },
    { label: 'REF. FORNECEDOR', value: line.referenciaFornecedorSnapshot?.trim() || '' },
  ]
  return details.filter((item) => item.value.length > 0)
}


/** O cadastro aceita até quatro casas decimais; imprimir apenas duas pode arredondar consumo para zero. */
export function formatMaterialConsumption(value: number, unit: string): string {
  const amount = Number(value)
  const text = Number.isFinite(amount)
    ? amount.toLocaleString('pt-BR', { maximumFractionDigits: 4 })
    : '—'
  return (text + ' ' + (unit || '')).trim()
}

/** The original consumption map has legacy keys with different meanings from industrial cutting. */
export const EMPTY_CUT:TechnicalCuttingProcess={encaixe:'',consumoTecido:'',comprimentoRisco:'',alturaEnfesto:'',numeroFolhas:'',perdasPercentual:''}
export const CONSUMPTION_CUT_FIELDS=[
 {key:'modelo',label:'Modelo',legacy:'encaixe'},
 {key:'grade',label:'Grade encaixada',legacy:'consumoTecido'},
 {key:'encaixe',label:'Encaixe',industrial:'encaixe'},
 {key:'risco',label:'Comprimento do risco',legacy:'comprimentoRisco',industrial:'comprimentoRisco'},
 {key:'consumo',label:'Consumo de tecido',legacy:'alturaEnfesto',industrial:'consumoTecido'},
 {key:'largura',label:'Largura do tecido',legacy:'numeroFolhas'},
 {key:'altura',label:'Altura máxima do enfesto',industrial:'alturaEnfesto'},
 {key:'folhas',label:'Nº de folhas no enfesto',industrial:'numeroFolhas'},
 {key:'aproveitamento',label:'Aproveitamento',legacy:'perdasPercentual'},
 {key:'perdas',label:'Perdas (%)',industrial:'perdasPercentual'},
] as const satisfies readonly {key:string;label:string;legacy?:keyof TechnicalCuttingProcess;industrial?:keyof TechnicalCuttingProcess}[]
type Field=typeof CONSUMPTION_CUT_FIELDS[number]
export type ConsumptionCutKey=Field['key']
type CutSource={processoCorte:TechnicalCuttingProcess;corteIndustrial?:TechnicalCuttingProcess}
export const FIT_OPTIONS=['PAR','ÍMPAR','ESCADA'] as const
export function normalizeFit(s:string){const v=s.trim().toLocaleUpperCase('pt-BR');return v==='IMPAR'?'ÍMPAR':v}
const compareCut=(s:string)=>s.normalize('NFC').toLocaleUpperCase('pt-BR').replace(/\s+/g,'')
export function consumptionCutFields(r:CutSource){
 return CONSUMPTION_CUT_FIELDS.map((f:Field)=>{
  const a='legacy' in f?(r.processoCorte?.[f.legacy]??''):''
  const b='industrial' in f?(r.corteIndustrial?.[f.industrial]??''):''
  const raw=a.trim()?a:b
  const value=f.key==='encaixe'&&FIT_OPTIONS.some(v=>v===normalizeFit(raw))?normalizeFit(raw):raw
  const conflict=a.trim()&&b.trim()&&compareCut(a)!==compareCut(b)?b:''
  return {key:f.key,label:f.label,value,conflict}
 })
}
/** Only editing a field reconciles its legacy copies. Unrelated saves preserve old conflicting values. */
export function editConsumptionCut(r:CutSource,key:ConsumptionCutKey,value:string):CutSource{
 const f=CONSUMPTION_CUT_FIELDS.find(x=>x.key===key)
 if(!f)return r
 const legacy={...EMPTY_CUT,...r.processoCorte},industrial={...EMPTY_CUT,...r.corteIndustrial}
 if('legacy' in f)legacy[f.legacy]=value
 if('industrial' in f)industrial[f.industrial]=value
 return {processoCorte:legacy,corteIndustrial:industrial}
}
export function buildConsumptionCutPrintRows(r:CutSource):[string,string][]{
 return consumptionCutFields(r).filter(f=>f.value.trim()).map(f=>[f.label.toLocaleUpperCase('pt-BR'),f.conflict?f.value+' (valor anterior do corte: '+f.conflict+'; conferir)':f.value])
}
