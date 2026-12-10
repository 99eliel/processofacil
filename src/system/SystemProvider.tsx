import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore'
import { db, auth } from '../firebase/config'
import { onAuthStateChanged, signInWithEmailAndPassword, sendPasswordResetEmail, signOut } from 'firebase/auth'
import { normalizeProfiles,validCompanyCode } from '../domain/accessProfiles'
import type {
  Company,
  CompanyMembership,
  CompanySettings,
  ModuleKey,
} from '../domain/types'

const defaultModules: Record<ModuleKey, boolean> = {
  materiais: true,
  produtos: true,
  fichas: true,
  workflow: true,
  ordens: true,
  qualidade: true,
}

export const defaultSettings: CompanySettings = {
  modulos: defaultModules,
  estrategiaCodigo: { tipo: 'manual' },
  unidades: [
    { id: 'un', simbolo: 'un', nome: 'Unidade', ativo: true },
    { id: 'pc', simbolo: 'pç', nome: 'Peça', ativo: true },
    { id: 'kg', simbolo: 'kg', nome: 'Quilograma', ativo: true },
    { id: 'g', simbolo: 'g', nome: 'Grama', ativo: true },
    { id: 'm', simbolo: 'm', nome: 'Metro', ativo: true },
    { id: 'cm', simbolo: 'cm', nome: 'Centímetro', ativo: true },
    { id: 'mm', simbolo: 'mm', nome: 'Milímetro', ativo: true },
    { id: 'l', simbolo: 'L', nome: 'Litro', ativo: true },
    { id: 'ml', simbolo: 'mL', nome: 'Mililitro', ativo: true },
    { id: 'm2', simbolo: 'm²', nome: 'Metro quadrado', ativo: true },
    { id: 'm3', simbolo: 'm³', nome: 'Metro cúbico', ativo: true },
    { id: 'cx', simbolo: 'caixa', nome: 'Caixa', ativo: true },
    { id: 'rolo', simbolo: 'rolo', nome: 'Rolo', ativo: true },
  ],
}

export type SystemUser = {
  uid: string
  displayName: string
  email: string | null
  isAnonymous: boolean
}

type SystemContextValue = {
  user: SystemUser
  loading: boolean
  error: string
  activeMembership: CompanyMembership
  activeCompany: Company | null
  settings: CompanySettings
  refreshActiveCompany: () => Promise<void>
  refreshSystem: () => Promise<void>
  secureMode: boolean
  authenticated: boolean
  signInEmail: (email:string,password:string) => Promise<void>
  resetPassword: (email:string)=>Promise<void>
  signOutUser: () => Promise<void>
  platformAdmin: boolean
  companyCode: string
  selectCompany: (code:string)=>Promise<void>
}

const SystemContext = createContext<SystemContextValue | null>(null)

const WORKSPACE_ID = 'principal'
// Authentication is mandatory from the pilot onward.
const SECURE_MODE = true
const SYSTEM_USER: SystemUser = {
  uid: 'operador-local',
  displayName: 'Operador principal',
  email: null,
  isAnonymous: true,
}

const SYSTEM_MEMBERSHIP: CompanyMembership = {
  empresaId: WORKSPACE_ID,
  nomeFantasia: 'Ambiente Principal',
  perfis: ['admin'],
  ativo: true,
}

async function ensureWorkspace() {
  const companyRef = doc(db, 'empresas', WORKSPACE_ID)
  const settingsRef = doc(db, 'empresas', WORKSPACE_ID, 'configuracoes', 'geral')
  const [companySnap, settingsSnap] = await Promise.all([
    getDoc(companyRef),
    getDoc(settingsRef),
  ])

  if (companySnap.exists() && settingsSnap.exists()) return

  const batch = writeBatch(db)
  const now = serverTimestamp()

  if (!companySnap.exists()) {
    batch.set(companyRef, {
      nome: 'Processo Fácil — Ambiente Principal',
      nomeFantasia: 'Ambiente Principal',
      documento: '',
      ownerUid: SYSTEM_USER.uid,
      ativo: true,
      modulos: defaultModules,
      filiais: [{ id: 'matriz', nome: 'Matriz', ativo: true }],
      modoAcesso: 'sem_auth_temporario',
      criadoEm: now,
      criadoPor: SYSTEM_USER.uid,
      alteradoEm: now,
      alteradoPor: SYSTEM_USER.uid,
    })
  }

  if (!settingsSnap.exists()) {
    batch.set(settingsRef, {
      ...defaultSettings,
      criadoEm: now,
      criadoPor: SYSTEM_USER.uid,
      alteradoEm: now,
      alteradoPor: SYSTEM_USER.uid,
    })
  }

  await batch.commit()
}

export function SystemProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activeCompany, setActiveCompany] = useState<Company | null>(null)
  const [settings, setSettings] = useState<CompanySettings>(defaultSettings)
  const [signedUser, setSignedUser] = useState<SystemUser | null>(null)
  const [membership, setMembership] = useState<CompanyMembership>(SYSTEM_MEMBERSHIP)
  const [platformAdmin,setPlatformAdmin]=useState(false)
  const [companyCode,setCompanyCode]=useState(WORKSPACE_ID)
  const sequence=useRef(0)
  const selectedCode=useRef(WORKSPACE_ID)

  const loadCompany = async (code:string,token:number) => {
    const [companySnap, settingsSnap] = await Promise.all([
      getDoc(doc(db,'empresas',code)),getDoc(doc(db,'empresas',code,'configuracoes','geral'))
    ])
    if(!companySnap.exists()||companySnap.data().ativo===false)throw Error('Empresa não encontrada ou inativa.')
    if(sequence.current!==token)return
    setActiveCompany({...companySnap.data(),id:companySnap.id} as Company)
    const raw=settingsSnap.exists()?settingsSnap.data() as Partial<CompanySettings>:{}
    setSettings({...defaultSettings,...raw,modulos:{...defaultModules,...(raw.modulos??{})},unidades:Array.isArray(raw.unidades)?raw.unidades:defaultSettings.unidades})
  }
  const boot=async(code=selectedCode.current,discover=false)=>{
    const token=++sequence.current
    setLoading(true);setError('');setActiveCompany(null);setSettings(defaultSettings)
    try{
      if(SECURE_MODE){
        const fb=auth.currentUser
        if(!fb){setPlatformAdmin(false);setSignedUser(null);return}
        const platform=await getDoc(doc(db,'administradoresPlataforma',fb.uid))
        if(sequence.current!==token)return
        setPlatformAdmin(platform.exists()&&platform.data().ativo===true)
        if(discover){
          const profile=await getDoc(doc(db,'usuarios',fb.uid))
          if(sequence.current!==token)return
          const preferred=profile.data()?.empresaPadrao
          if(typeof preferred==='string'&&validCompanyCode(preferred)){
            const current=await getDoc(doc(db,'empresas',code,'membros',fb.uid))
            if(sequence.current!==token)return
            if(!current.exists()||current.data().ativo!==true||!normalizeProfiles(current.data().perfis).length)code=preferred
          }
        }
        selectedCode.current=code;setCompanyCode(code)
        const member=await getDoc(doc(db,'empresas',code,'membros',fb.uid))
        if(sequence.current!==token)return
        const roles=normalizeProfiles(member.data()?.perfis)
        if(!member.exists()||member.data().ativo!==true||!roles.length)throw Error('Acesso não autorizado para esta empresa. Informe o código correto ou solicite autorização.')
        setMembership({empresaId:code,nomeFantasia:code,perfis:roles,ativo:true})
      }else{await ensureWorkspace();code=WORKSPACE_ID}
      await loadCompany(code,token)
      if(sequence.current===token&&SECURE_MODE&&auth.currentUser)try{localStorage.setItem('pf-company-'+auth.currentUser.uid,code)}catch{/* armazenamento opcional */}
    }catch(reason){if(sequence.current===token)setError(reason instanceof Error?reason.message:String(reason))}
    finally{if(sequence.current===token)setLoading(false)}
  }
  useEffect(()=>{
    if(!SECURE_MODE){void boot();return ()=>{sequence.current++}}
    const unsubscribe=onAuthStateChanged(auth,fb=>{
      sequence.current++;setActiveCompany(null);setPlatformAdmin(false);setMembership({...SYSTEM_MEMBERSHIP,perfis:[],ativo:false})
      setSignedUser(fb?{uid:fb.uid,displayName:fb.displayName||fb.email||'Usuário',email:fb.email,isAnonymous:false}:null)
      let code=WORKSPACE_ID
      if(fb)try{const stored=localStorage.getItem('pf-company-'+fb.uid);if(stored&&validCompanyCode(stored))code=stored}catch{/* opcional */}
      selectedCode.current=code;setCompanyCode(code);void boot(code,true)
    },reason=>{setError(reason.message);setLoading(false)})
    return ()=>{sequence.current++;unsubscribe()}
  },[])
  const selectCompany=async(code:string)=>{
    const next=code.trim().toLowerCase()
    if(!SECURE_MODE||!validCompanyCode(next)){setError('Informe um código de empresa válido.');return}
    selectedCode.current=next;setCompanyCode(next);await boot(next)
  }
  const refreshActiveCompany=async()=>{await loadCompany(selectedCode.current,sequence.current)}
  const refreshSystem=async()=>{await boot()}
  const signInEmail=async(email:string,password:string)=>{
    setError('')
    try{await signInWithEmailAndPassword(auth,email.trim(),password)}
    catch{setError('Não foi possível entrar. Confira o e-mail, a senha e a autorização de acesso.')}
  }
  const resetPassword=async(email:string)=>{
    auth.languageCode='pt-BR'
    await sendPasswordResetEmail(auth,email.trim())
  }
  const signOutUser=async()=>{await signOut(auth)}

  const value = useMemo<SystemContextValue>(() => ({
    user: SECURE_MODE && signedUser ? signedUser : SYSTEM_USER,
    loading,
    error,
    activeMembership: SECURE_MODE ? membership : SYSTEM_MEMBERSHIP,
    activeCompany,
    settings,
    refreshActiveCompany,
    refreshSystem,
    secureMode:SECURE_MODE,
    authenticated:SECURE_MODE?Boolean(signedUser):true,
    signInEmail,resetPassword,
    signOutUser,platformAdmin,companyCode,selectCompany,
  }), [loading,error,activeCompany,settings,signedUser,membership,platformAdmin,companyCode])

  return <SystemContext.Provider value={value}>{children}</SystemContext.Provider>
}

export function useSystem() {
  const context = useContext(SystemContext)
  if (!context) throw new Error('useSystem deve ser usado dentro de SystemProvider')
  return context
}
