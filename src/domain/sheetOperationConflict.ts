import type { TechnicalOperation } from './types'

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical)
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).filter(([,v])=>v !== undefined).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,canonical(v)]))
  return value
}

/** Compare a normalized copy so legacy operations without aparelhoCodigo remain editable. */
export function operationSignature(operations: TechnicalOperation[] | undefined) {
  return JSON.stringify(canonical((operations ?? []).map(o => ({ ...o, aparelhoCodigo: o.aparelhoCodigo ?? '' }))))
}
export function assertOperationsUnchanged(base: string | undefined, current: TechnicalOperation[] | undefined) {
  if (base === undefined || base !== operationSignature(current)) throw new Error('As operações desta ficha foram alteradas em outra tela ou sessão. Reabra a ficha para conferir os tempos e vínculos antes de salvar.')
}
