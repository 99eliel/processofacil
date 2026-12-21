import type { ProductionOrderRecord } from './types'
import { orderTimes } from './orderTime.ts'
import { escapeReport as e } from './capacityReport.ts'
import { formatStandardMinutes as mins } from './technicalEnhancements.ts'

const status: Record<ProductionOrderRecord['status'],string> = {rascunho:'RASCUNHO',liberada:'LIBERADA',em_fluxo:'EM PRODUÇÃO',concluida:'CONCLUÍDA',cancelada:'CANCELADA',reprovada:'REPROVADA'}
const date=(s:string|undefined)=>s&&/^\d{4}-\d{2}-\d{2}$/.test(s)?s.split('-').reverse().join('/'):s||'Não informada'
const table=(head:string[], rows:string[][])=>'<table><thead><tr>'+head.map(h=>'<th>'+e(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(cell=>'<td>'+e(cell)+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
export function buildProductionOrderPrint(order:ProductionOrderRecord,company:string){
 const totals=orderTimes(order.itens,order.operacoes??[])
 const count=order.itens.length+(order.operacoes??[]).length+(order.kit??[]).length
 const items=totals.map(({item,ops,perPiece,total})=>{
  const product='<h2>'+e(item.produtoCodigo)+' · '+e(item.produtoDescricao)+'</h2><p><b>Quantidade:</b> '+e(item.quantidadeTotal)+' · <b>Revisão:</b> '+e(item.revisao??'—')+' · <b>Cor:</b> '+e(item.cor||'—')+' · <b>Variações:</b> '+e(item.variantes.map(v=>v.nome+': '+v.quantidade).join(' | '))+'</p>'
  if (!ops.length) return product+'<p class="notice">'+(order.status==='rascunho'?'Rascunho: processos e tempos serão copiados ao liberar a ordem.':'Nenhum processo registrado nesta ordem.')+'</p>'
  return product+table(['Processo','Máquina','Tempo / peça','Tempo para quantidade'],ops.map(t=>[t.operacao.nome,t.operacao.maquina||'—',mins(t.operacao.tempoPadraoMin)+' min',mins(typeof t.operacao.tempoPadraoMin==='number'?t.operacao.tempoPadraoMin*item.quantidadeTotal:null)+' min']))+'<p class="sum"><b>Total por peça:</b> '+e(mins(perPiece))+' min &nbsp; <b>Total do produto:</b> '+e(mins(total))+' min</p>'
 }).join('')
 const kit=(order.kit??[]).length?'<h2>Materiais necessários</h2>'+table(['Código','Material','Quantidade','Unidade','Cor'],order.kit.map(k=>[k.codigoSnapshot,k.descricaoSnapshot,Number.isFinite(k.quantidadeNecessaria)?k.quantidadeNecessaria.toLocaleString('pt-BR',{maximumFractionDigits:4}):'—',k.unidade,k.corFixa||k.corRegra||'—'])):''
 return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Ordem de produção</title><style>@page{size:A4 portrait;margin:9mm}*{box-sizing:border-box}body{font-family:Arial,sans-serif;color:#172431;margin:0;font-size:${count>24?'9px':'10px'};line-height:1.25}header{border-bottom:2px solid #173951;display:flex;justify-content:space-between;gap:12px;padding-bottom:5px}header h1{font-size:18px;margin:0}header p{margin:3px 0}h2{font-size:11px;margin:8px 0 3px;background:#eef2f4;padding:4px}p{margin:4px 0}table{width:100%;border-collapse:collapse;table-layout:auto}th,td{border:1px solid #b9c5cc;padding:3px 5px;text-align:left;overflow-wrap:anywhere}th{background:#edf2f4}thead{display:table-header-group}tr{break-inside:avoid}.sum{text-align:right}.notice{font-weight:bold;color:#704900}.obs{white-space:pre-wrap;overflow-wrap:anywhere}.status{font-weight:bold}footer{border-top:1px solid #aab6bb;margin-top:8px;padding-top:4px;color:#51606c}</style></head><body><header><div><h1>ORDEM DE PRODUÇÃO</h1><p>${e(company||'Empresa')}</p></div><div><strong>${e(order.numero)}</strong><p class="status">${e(status[order.status]??order.status)}</p><p>Necessidade: ${e(date(order.prazo))}</p></div></header>${order.observacao?'<p class="obs"><b>Observações:</b> '+e(order.observacao)+'</p>':''}${items}${kit}<footer>Tempos em minutos · Dados da ordem ${order.status==='rascunho'?'em rascunho':'registrados na liberação'}.</footer></body></html>`
}
