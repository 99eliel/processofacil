
import {useState} from 'react'
import {AlertTriangle,Database,Loader2,RefreshCw} from 'lucide-react'
import {useSystem} from './SystemProvider'
import AccessManagementPage from '../pages/AccessManagementPage'
import {ACCESS_PROFILES,type AccessProfile} from '../domain/accessProfiles'
export default function SystemGate({children}:{children:React.ReactNode}){
 const s=useSystem(),[code,setCode]=useState(''),[manage,setManage]=useState<'platform'|'company'|null>(null)
 const switchCompany=()=>{if(!code.trim())return;if(s.activeCompany&&!window.confirm('Trocar de empresa? Salve antes qualquer edição em andamento.'))return;setManage(null);void s.selectCompany(code)}
 const logout=()=>{if(s.activeCompany&&!window.confirm('Sair do sistema? Salve suas alterações antes.'))return;setManage(null);void s.signOutUser()}
 if(s.loading)return <div className="system-boot-screen"><div className="system-boot-card"><span className="boot-logo"><Database size={28}/></span><strong>Preparando o Processo Fácil</strong><Loader2 className="spin" size={22}/></div></div>
 if(s.secureMode&&!s.authenticated)return <div className="system-boot-screen"><div className="system-boot-card"><span className="boot-logo"><Database size={28}/></span><strong>Acesso ao Processo Fácil</strong><p>Entre com Google. Somente usuários autorizados pela empresa têm acesso.</p>{s.error&&<p className="form-error">{s.error}</p>}<button onClick={()=>void s.signInGoogle()}>Entrar com Google</button></div></div>
 if(s.secureMode&&s.authenticated){
  const isAdmin=s.activeMembership.perfis.includes('admin')&&!!s.activeCompany
  return <><div className="pf-session-bar"><div><b>{s.activeCompany?.nomeFantasia??'Selecione sua empresa'}</b><small>{s.user.displayName} · {s.activeCompany?s.activeMembership.perfis.map(r=>ACCESS_PROFILES[r as AccessProfile]??r).join(', '):'Sem empresa ativa'}</small></div><div className="pf-session-actions"><input data-preserve-case aria-label="Código da empresa" placeholder={s.companyCode} value={code} onChange={e=>setCode(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')switchCompany()}}/><button onClick={switchCompany}>Acessar empresa</button>{isAdmin&&<button onClick={()=>{if(window.confirm('Abrir gestão de acessos? Salve suas edições antes.'))setManage('company')}}>Usuários</button>}{s.platformAdmin&&<button onClick={()=>{if(!s.activeCompany||window.confirm('Abrir gestão de empresas? Salve suas edições antes.'))setManage('platform')}}>Empresas</button>}<button onClick={logout}>Sair</button></div></div>
  {manage&&(manage==='platform'?s.platformAdmin:isAdmin)?<AccessManagementPage key={manage+'-'+s.activeCompany?.id} platform={manage==='platform'} onClose={()=>setManage(null)}/>:s.error||!s.activeCompany?<div className="system-boot-screen"><div className="system-boot-card system-boot-error"><span className="boot-logo error"><AlertTriangle size={28}/></span><strong>Solicite acesso à empresa</strong><p>{s.error||'Informe o código da empresa acima.'}</p><p>Envie este UID ao administrador:</p><input readOnly value={s.user.uid} onFocus={e=>e.target.select()}/><button onClick={()=>void navigator.clipboard.writeText(s.user.uid)}>Copiar UID</button><button onClick={()=>void s.refreshSystem()}><RefreshCw size={16}/> Tentar novamente</button></div></div>:<div key={s.activeCompany.id}>{children}</div>}</>
 }
 if(s.error||!s.activeCompany)return <div className="system-boot-screen"><div className="system-boot-card system-boot-error"><strong>Não foi possível iniciar o ambiente</strong><p>{s.error}</p><button onClick={()=>void s.refreshSystem()}>Tentar novamente</button></div></div>
 return <>{children}</>
}
