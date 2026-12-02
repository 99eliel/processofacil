
import {useState} from 'react'
import {collection,doc,runTransaction,serverTimestamp} from 'firebase/firestore'
import {Plus,Search,Pencil,Save,Users} from 'lucide-react'
import {db} from '../firebase/config'
import {useSystem} from '../system/SystemProvider'
import {useTenantCollection} from '../hooks/useTenantCollection'
import {skillKey,workerFromCatalog} from '../domain/laborBalance'
import type {Collaborator} from '../domain/planningEngine'
import '../capacity-study.css'

type Form={id:string;nome:string;matricula:string;ativo:boolean;skills:string[];allSkills:boolean}
const empty=():Form=>({id:'',nome:'',matricula:'',ativo:true,skills:[],allSkills:false})
export default function EmployeesPage({notify}:{notify:(s:string)=>void}){
 const system=useSystem(),company=system.activeCompany?.id
 const editable=system.activeMembership.perfis.some(r=>['admin','pcp'].includes(r))
 const catalog=useTenantCollection<Collaborator>(company,'colaboradores','nome')
 const [form,setForm]=useState<Form|null>(null),[search,setSearch]=useState(''),[filter,setFilter]=useState('ativos'),[skill,setSkill]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('')
 const patch=(p:Partial<Form>)=>setForm(f=>f?{...f,...p}:f)
 const open=(w?:Collaborator)=>{if(busy)return;setError('');setSkill('');if(!w){setForm(empty());return}const v=workerFromCatalog(w);setForm({id:w.id,nome:w.nome,matricula:w.matricula??'',ativo:w.ativo,skills:v.skills,allSkills:v.allSkills})}
 const known=[...new Set(['manual',...catalog.items.flatMap(w=>workerFromCatalog(w).skills),...(form?.skills??[])])].sort((a,b)=>a.localeCompare(b,'pt-BR'))
 const visible=catalog.items.filter(w=>(filter==='todos'||(filter==='ativos'?w.ativo:!w.ativo))&&[w.nome,w.matricula??'',...workerFromCatalog(w).skills].join(' ').toLocaleLowerCase('pt-BR').includes(search.trim().toLocaleLowerCase('pt-BR')))
 const addSkill=()=>{if(!form)return;const s=skillKey(skill);if(s&&s.length<=100){patch({skills:[...new Set([...form.skills,s])]});setSkill('')}}
 const save=async()=>{
  if(!company||!editable||!form||busy)return
  const nome=form.nome.trim(),matricula=form.matricula.trim()
  if(!nome||nome.length>160){setError('Informe um nome válido.');return}
  if(matricula&&catalog.items.some(w=>w.id!==form.id&&w.matricula?.trim()===matricula)){setError('Já existe um funcionário com esta matrícula.');return}
  setBusy(true);setError('')
  try{
   const id=form.id||crypto.randomUUID(),ref=doc(db,'empresas',company,'colaboradores',id),uid=system.user.uid
   await runTransaction(db,async tx=>{
    const snap=await tx.get(ref)
    if(form.id&&!snap.exists())throw Error('Funcionário não encontrado. Atualize a lista.')
    if(!form.id&&snap.exists())throw Error('Identificador já utilizado. Tente novamente.')
    const fields={nome,matricula,ativo:form.ativo,habilidadesCapacidade:form.skills,todasHabilidadesCapacidade:form.allSkills,alteradoEm:serverTimestamp(),alteradoPor:uid}
    tx.set(ref,snap.exists()?fields:{...fields,equipeId:'',criadoEm:serverTimestamp(),criadoPor:uid},{merge:true})
    tx.set(doc(collection(db,'empresas',company,'auditoria')),{entidade:'colaborador',entidadeId:id,acao:snap.exists()?'alterado':'criado',resumo:nome,uid,em:serverTimestamp()})
   })
   setForm(null);notify('Funcionário salvo no cadastro da empresa.')
  }catch(e){setError(e instanceof Error?e.message:String(e))}finally{setBusy(false)}
 }
 return <div className="capacity-page employees-page">
 <div className="pf-ft-only-intro"><div><span className="pf-ft-only-stage">CADASTRO DE PRODUÇÃO</span><h1>Funcionários</h1><p>Cadastre uma vez e reutilize em todos os planejamentos da empresa.</p></div></div>
 <section className="panel"><div className="panel-head"><div><span className="section-kicker">EMPRESA ATUAL</span><h2>{system.activeCompany?.nomeFantasia||'Empresa principal'}</h2></div>{editable&&<button className="primary-button" disabled={busy} onClick={()=>open()}><Plus size={17}/> Novo funcionário</button>}</div>
 <div className="capacity-metrics"><div><small>Funcionários cadastrados</small><b>{catalog.items.length}</b></div><div><small>Ativos</small><b>{catalog.items.filter(w=>w.ativo).length}</b></div><div><small>Inativos</small><b>{catalog.items.filter(w=>!w.ativo).length}</b></div></div>
 <details><summary>Como usar este cadastro</summary><p>Crie o funcionário, informe as máquinas que ele sabe operar e salve. No módulo Carga Máquina e Mão de Obra, selecione as pessoas disponíveis para a peça. Use os mesmos nomes de máquina da Ficha Técnica; Manual representa atividades sem máquina. Desativar um funcionário impede novas seleções, mas preserva os planejamentos já salvos.</p></details>
 {!editable&&<p className="helper-text">Apenas administrador e PCP podem editar o cadastro.</p>}</section>
 {(error||catalog.error)&&<p className="form-error" role="alert">{error||catalog.error}</p>}
 {form&&<section className="panel employee-form"><div className="panel-head"><h2>{form.id?'Editar funcionário':'Novo funcionário'}</h2><button className="secondary-button" disabled={busy} onClick={()=>setForm(null)}>Cancelar</button></div>
 <div className="capacity-fields"><label><span>Nome completo *</span><input value={form.nome} maxLength={160} disabled={busy} onChange={e=>patch({nome:e.target.value})} placeholder="Nome do funcionário"/></label><label><span>Matrícula (opcional)</span><input value={form.matricula} maxLength={80} disabled={busy} onChange={e=>patch({matricula:e.target.value})}/></label><label><span>Situação</span><select value={form.ativo?'ativo':'inativo'} disabled={busy} onChange={e=>patch({ativo:e.target.value==='ativo'})}><option value="ativo">Ativo</option><option value="inativo">Inativo</option></select></label></div>
 <h3>Máquinas e habilidades</h3><label className="capacity-check"><input type="checkbox" checked={form.allSkills} disabled={busy} onChange={e=>patch({allSkills:e.target.checked})}/> Habilitado em todas as máquinas e operações</label>
 {!form.allSkills&&<><div className="labor-skills">{known.map(s=><label className="capacity-check" key={s}><input type="checkbox" checked={form.skills.includes(s)} disabled={busy} onChange={e=>patch({skills:e.target.checked?[...form.skills,s]:form.skills.filter(x=>x!==s)})}/>{s}</label>)}</div><div className="capacity-actions"><label><span>Adicionar máquina ou habilidade (nome da Ficha Técnica)</span><input value={skill} maxLength={100} disabled={busy} placeholder="Ex.: Overloque 5 fios" onChange={e=>setSkill(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')addSkill()}}/></label><button className="secondary-button" disabled={busy||!skill.trim()} onClick={addSkill}>Adicionar habilidade</button></div></>}
 <p className="helper-text">Não informe CPF, endereço, dados de saúde ou outros dados sensíveis neste ambiente de testes.</p><div className="capacity-actions"><button className="primary-button" disabled={busy||!form.nome.trim()} onClick={()=>void save()}><Save size={16}/> {busy?'Salvando...':'Salvar funcionário'}</button></div></section>}
 <section className="panel"><div className="panel-head"><h2>Funcionários cadastrados</h2></div><div className="capacity-fields"><label><span>Buscar por nome, matrícula ou habilidade</span><div className="employee-search"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Pesquisar..."/></div></label><label><span>Situação</span><select value={filter} onChange={e=>setFilter(e.target.value)}><option value="ativos">Ativos</option><option value="inativos">Inativos</option><option value="todos">Todos</option></select></label></div>
 {catalog.loading?<p>Carregando cadastro...</p>:!visible.length?<p>Nenhum funcionário encontrado.</p>:<div className="employee-list">{visible.map(w=>{const v=workerFromCatalog(w);return <article key={w.id} className="employee-card"><Users size={21}/><div><strong>{w.nome}</strong><small>{w.matricula?'Matrícula: '+w.matricula+' · ':''}{w.ativo?'Ativo':'Inativo'}</small><p>{v.allSkills?'Todas as máquinas e operações':v.skills.length?v.skills.join(' · '):'Habilidades não cadastradas'}</p></div>{editable&&<button className="secondary-button" disabled={busy} onClick={()=>open(w)}><Pencil size={15}/> Editar</button>}</article>})}</div>}</section>
 </div>
}
