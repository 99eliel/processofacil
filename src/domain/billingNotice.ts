// Aviso administrativo, não representa status técnico do Firebase.
// Remover a empresa da lista após confirmação da regularização.
const pendingCompanies = new Set<string>([])
export const hasBillingNotice = (companyId?: string) => !!companyId && pendingCompanies.has(companyId)
