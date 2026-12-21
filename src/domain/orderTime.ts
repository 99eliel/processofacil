import type { ProductionOrderItemRecord, ProductionOperationTask, TechnicalOperation } from './types'
export function requireTimedOperations(ops: Pick<TechnicalOperation,'nome'|'tempoPadraoMin'>[], product: string) {
  if (!ops.length) throw Error(`O produto ${product} não possui operações na Ficha Técnica aprovada.`)
  const missing = ops.filter(o => typeof o.tempoPadraoMin !== 'number' || !Number.isFinite(o.tempoPadraoMin) || o.tempoPadraoMin <= 0)
  if (missing.length) throw Error(`O produto ${product} possui operação(ões) sem tempo padrão: ${missing.map(o => o.nome || 'Sem nome').join(', ')}. Complete e aprove a ficha antes de liberar a OP.`)
}
export function orderTimes(items: ProductionOrderItemRecord[], tasks: ProductionOperationTask[]) {
  return items.map(item => {
    const ops = tasks.filter(t => t.itemId === item.id).sort((a,b)=>a.operacao.ordem-b.operacao.ordem)
    const valid = ops.length > 0 && ops.every(t => typeof t.operacao.tempoPadraoMin === 'number' && Number.isFinite(t.operacao.tempoPadraoMin) && t.operacao.tempoPadraoMin > 0)
    const perPiece = valid ? ops.reduce((sum,t)=>sum+t.operacao.tempoPadraoMin!,0) : null
    return {item,ops,perPiece,total:perPiece === null ? null : perPiece*item.quantidadeTotal}
  })
}
