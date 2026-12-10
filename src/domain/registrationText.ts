/** Preserve accents in display; ignore accents, whitespace and case for duplicate names. */
export const upperText=(s:string)=>s.toLocaleUpperCase('pt-BR')
export const registrationName=(s:string)=>upperText(s.normalize('NFC').trim().replace(/\s+/g,' '))
export const nameIdentity=(s:string)=>registrationName(s).normalize('NFD').replace(/\p{M}/gu,'')
export function duplicateName<T extends {id:string;descricao?:string}>(items:T[],name:string,exceptId?:string){
 const key=nameIdentity(name)
 return items.find(p=>p.id!==exceptId&&typeof p.descricao==='string'&&nameIdentity(p.descricao)===key)
}
export function shouldUppercaseInput(type:string,preserve:boolean,value:string){
 return !preserve&&['text','textarea'].includes(type)&&!/^\s*(?:https?:\/\/|ftp:\/\/|mailto:|data:|blob:|www\.)/i.test(value)&&!/^\s*[^\s@]+@[^\s@]+\.[^\s@]+\s*$/.test(value)
}
