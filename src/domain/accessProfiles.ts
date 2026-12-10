
export const ACCESS_PROFILES={admin:'Administrador da empresa',engenharia:'Engenharia',pcp:'PCP / Planejamento',operador:'Operador',qualidade:'Qualidade',consulta:'Consulta'} as const
export type AccessProfile=keyof typeof ACCESS_PROFILES
export const validCompanyCode=(s:string)=>/^[a-z0-9][a-z0-9-]{0,62}$/.test(s)
export const validMemberUid=(s:string)=>s.length>0&&s.length<=128&&!s.includes('/')&&s!=='.'&&s!=='..'
export function normalizeProfiles(raw:unknown):AccessProfile[]{return Array.isArray(raw)?[...new Set(raw.filter((r):r is AccessProfile=>typeof r==='string'&&Object.prototype.hasOwnProperty.call(ACCESS_PROFILES,r)))]:[]}
