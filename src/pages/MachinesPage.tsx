
import {useState} from 'react'
import {collection,doc,runTransaction,serverTimestamp} from 'firebase/firestore'
import {Plus,Pencil,Save,X} from 'lucide-react'
import {db} from '../firebase/config'
import {useSystem} from '../system/SystemProvider'
import {useTenantCollection} from '../hooks/useTenantCollection'
import {machineCode,machineName,validMachineCode,machineDocumentId,type CatalogMachine} from '../domain/machineCatalog'
import '../capacity-study.css'
const empty=():CatalogMachine=>({id:'',nome:'',codigo:'',ativo:true})
export default function MachinesPage({notify}:{notify:(s:string)=>void}){
 const system=useSystem(),company=system.activeCompany?.id,editable=system.activeMembership.perfis.some(r=>['admin','pcp'].includes(r))
 const catalog=useTenantCollection<CatalogMachine>(company,'catalogoMaquinas','nome')
 const [form,setForm]=useState<CatalogMachine|null>(null),[query,setQuery]=useState(''),[filter,setFilter]=useState('ativos'),[busy,setBusy]=useState(false),[error,setError]=useState('')
 const patch=(p:Partial<CatalogMachine>)=>setForm(f=>f?{...f,...p}:f)
 const save=async()=>{if(!company||!editable||!form||busy)return
  const nome=machineName(form.nome),codigo=machineCode(form.codigo)
  if(!nome||nome.length>100||nome==='MANUAL'||!validMachineCode(codigo)){setError('Informe um nome de máquina válido (diferente de MANUAL) e um código único de até 80 caracteres.');return}
  setBusy(true);setError('')
  try{const id=form.id||machineDocumentId(codigo),ref=doc(db,'empresas',company,'catalogoMaquinas',id),uid=system.user.uid
   await runTransaction(db,async tx=>{const old=await tx.get(ref);if(form.id&&!old.exists())throw Error('Máquina não encontrada.');if(!form.id&&old.exists())throw Error('Já existe uma máquina com este código.');if(old.exists()&&old.data().codigo!==codigo)throw Error('O código de uma máquina cadastrada não pode ser alterado.');const fields={nome,codigo,ativo:form.ativo,alteradoEm:serverTimestamp(),alteradoPor:uid};if(old.exists())tx.update(ref,fields);else tx.set(ref,{...fields,criadoEm:serverTimestamp(),criadoPor:uid});tx.set(doc(collection(db,'empresas',company,'auditoria')),{entidade:'maquina',entidadeId:id,acao:old.exists()?'alterado':'criado',resumo:codigo+' · '+nome,uid,em:serverTimestamp()})})
   setForm(null);notify('Máquina salva no cadastro da empresa.')
  }catch(e){setError(e instanceof Error?e.message:String(e))}finally{setBusy(false)}
 }
 const visible=catalog.items.filter(m=>(filter==='todos'||(filter==='ativos'?m.ativo:!m.ativo))&&(m.codigo+' '+m.nome).toLocaleUpperCase('pt-BR').includes(query.trim().toLocaleUpperCase('pt-BR')))
 return <div className="capacity-page employees-page"><div className="pf-ft-only-intro"><div><span className="pf-ft-only-stage">CADASTRO DE PRODUÇÃO</span><h1>Máquinas</h1><p>Cadastre os equipamentos por nome e código para reutilizar nas fichas técnicas.</p></div></div>
 <section className="panel"><div className="panel-head"><div><span className="section-kicker">EMPRESA ATUAL</span><h2>{system.activeCompany?.nomeFantasia||'Empresa principal'}</h2></div>{editable&&<button className="primary-button" disabled={busy} onClick={()=>{setForm(empty());setError('')}}><Plus size={17}/> Nova máquina</button>}</div><div className="capacity-metrics"><div><small>Máquinas cadastradas</small><b>{catalog.items.length}</b></div><div><small>Ativas</small><b>{catalog.items.filter(m=>m.ativo).length}</b></div><div><small>Inativas</small><b>{catalog.items.filter(m=>!m.ativo).length}</b></div></div><p className="helper-text">O mesmo nome pode ter vários equipamentos com códigos diferentes. Desativar preserva os vínculos históricos.</p></section>
 {form&&<section className="panel"><div className="panel-head"><h3>{form.id?'Editar máquina':'Nova máquina'}</h3><button className="secondary-button" disabled={busy} onClick={()=>{setForm(null);setError('')}} aria-label="Cancelar"><X size={16}/></button></div><div className="capacity-fields"><label><span>Nome da máquina *</span><input autoFocus value={form.nome} maxLength={100} disabled={busy} onChange={e=>patch({nome:e.target.value.toLocaleUpperCase('pt-BR')})} placeholder="EX.: RETA"/></label><label><span>Código da máquina *</span><input value={form.codigo} maxLength={80} disabled={busy||!!form.id} onChange={e=>patch({codigo:e.target.value.toLocaleUpperCase('pt-BR')})} placeholder="EX.: RET-001"/></label><label><span>Situação</span><select disabled={busy} value={form.ativo?'ativo':'inativo'} onChange={e=>patch({ativo:e.target.value==='ativo'})}><option value="ativo">Ativa</option><option value="inativo">Inativa</option></select></label></div>{form.id&&<small className="helper-text">O código é fixo após o cadastro para preservar os vínculos com as fichas.</small>}<button className="primary-button" disabled={busy||!form.nome.trim()||!form.codigo.trim()} onClick={()=>void save()}><Save size={16}/> {busy?'Salvando...':'Salvar máquina'}</button></section>}
 {(error||catalog.error)&&<p className="form-error" role="alert">{error||catalog.error}</p>}
 <section className="panel"><h2>Máquinas cadastradas</h2><div className="capacity-fields"><label><span>Pesquisar nome ou código</span><input data-preserve-case value={query} onChange={e=>setQuery(e.target.value)} placeholder="Pesquisar..."/></label><label><span>Situação</span><select value={filter} onChange={e=>setFilter(e.target.value)}><option value="ativos">Ativas</option><option value="inativos">Inativas</option><option value="todos">Todas</option></select></label></div>{catalog.loading?<p>Carregando...</p>:<div className="capacity-table"><table><thead><tr><th>Código</th><th>Máquina</th><th>Situação</th>{editable&&<th>Ações</th>}</tr></thead><tbody>{visible.map(m=><tr key={m.id}><td><strong>{m.codigo}</strong></td><td>{m.nome}</td><td>{m.ativo?'Ativa':'Inativa'}</td>{editable&&<td><button className="secondary-button" disabled={busy} onClick={()=>{setForm({...m});setError('')}}><Pencil size={15}/> Editar</button></td>}</tr>)}</tbody></table>{!visible.length&&<p>Nenhuma máquina encontrada.</p>}</div>}</section></div>
}
