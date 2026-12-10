
import {useEffect,useRef,useState} from 'react'
import {collection,doc,runTransaction,serverTimestamp} from 'firebase/firestore'
import {Plus,Search,Pencil,Save,Users,X} from 'lucide-react'
import {db} from '../firebase/config'
import {useSystem} from '../system/SystemProvider'
import {useTenantCollection} from '../hooks/useTenantCollection'
import {skillKey,workerFromCatalog,SKILL_LEVELS,isSkillLevel,normalizeSkillLevels,type SkillLevels} from '../domain/laborBalance'
import type {Collaborator} from '../domain/planningEngine'
import type {TechnicalSheetSummary,Product} from '../domain/types'
import {getTechnicalRevision} from '../firebase/technicalSheetRepository'
import type {CatalogMachine} from '../domain/machineCatalog'
import {employeeMachineOptions} from '../domain/employeeSkills'
import '../capacity-study.css'

type Form={id:string;nome:string;matricula:string;ativo:boolean;skills:string[];levels:SkillLevels;allSkills:boolean}
const empty=():Form=>({id:'',nome:'',matricula:'',ativo:true,skills:[],levels:{},allSkills:false})
export default function EmployeesPage({notify}:{notify:(s:string)=>void}){
 const system=useSystem(),company=system.activeCompany?.id
 const editable=system.activeMembership.perfis.some(r=>['admin','pcp'].includes(r))
 const catalog=useTenantCollection<Collaborator>(company,'colaboradores','nome')
 const machineCatalog=useTenantCollection<CatalogMachine>(company,'catalogoMaquinas','nome')
 const sheets=useTenantCollection<TechnicalSheetSummary>(company,'fichas','produtoDescricao')
 const products=useTenantCollection<Product>(company,'produtos','descricao')
 const [form,setForm]=useState<Form|null>(null),[search,setSearch]=useState(''),[filter,setFilter]=useState('ativos'),[skill,setSkill]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('')
 const dialog=useRef<HTMLDialogElement>(null)
 const [sheetMachines,setSheetMachines]=useState<string[]>([]),[machinesLoading,setMachinesLoading]=useState(false),[machineError,setMachineError]=useState(''),[machineSearch,setMachineSearch]=useState('')
 const isOpen=form!==null
 const revisionKey=JSON.stringify(sheets.items.filter(s=>products.items.some(p=>p.codigo===s.produtoCodigo&&!p.excluido&&p.status==='ativo')).flatMap(s=>[...new Set([s.revisaoVigente,s.revisaoRascunho].filter((n):n is number=>typeof n==='number'&&n>0))].map(n=>[s.produtoCodigo,n])))
 useEffect(()=>{if(isOpen&&dialog.current&&!dialog.current.open)dialog.current.showModal()},[isOpen])
 useEffect(()=>{if(!isOpen||!company)return;let live=true;setMachinesLoading(true);setMachineError('');setSheetMachines([]);const refs=JSON.parse(revisionKey) as [string,number][];void(async()=>{const names:string[]=[];let failed=0;for(let i=0;i<refs.length;i+=8){if(!live)return;const results=await Promise.allSettled(refs.slice(i,i+8).map(([code,rev])=>getTechnicalRevision(company,code,rev)));for(const r of results){if(r.status==='fulfilled'&&r.value){for(const o of r.value.operacoes??[]){if(o.maquina?.trim())names.push(o.maquina)}}else failed++}}if(live){setSheetMachines(names);setMachineError(failed?'Algumas fichas não puderam ser consultadas. As opções padrão continuam disponíveis.':'');setMachinesLoading(false)}})();return()=>{live=false}},[isOpen,company,revisionKey])
 const close=()=>{if(!busy)setForm(null)}
 const patch=(p:Partial<Form>)=>setForm(f=>f?{...f,...p}:f)
 const open=(w?:Collaborator)=>{if(busy)return;setError('');setSkill('');setMachineSearch('');if(!w){setForm(empty());return}const v=workerFromCatalog(w);setForm({id:w.id,nome:w.nome,matricula:w.matricula??'',ativo:w.ativo,skills:v.skills,levels:v.skillLevels??{},allSkills:v.allSkills})}
 const registeredMachines=machineCatalog.items.filter(m=>m.ativo)
 const known=employeeMachineOptions([...sheetMachines,...registeredMachines.map(m=>m.nome)],[...catalog.items.flatMap(w=>workerFromCatalog(w).skills),...(form?.skills??[]),...Object.keys(form?.levels??{})])
 const filteredMachines=known.filter(m=>m.key.includes(skillKey(machineSearch)))
 const visible=catalog.items.filter(w=>(filter==='todos'||(filter==='ativos'?w.ativo:!w.ativo))&&[w.nome,w.matricula??'',...workerFromCatalog(w).skills].join(' ').toLocaleLowerCase('pt-BR').includes(search.trim().toLocaleLowerCase('pt-BR')))
 const setLevel=(key:string,value:string)=>setForm(f=>{if(!f)return f;const levels={...f.levels},n=Number(value);if(value&&isSkillLevel(n)){levels[key]=n;return {...f,levels,skills:[...new Set([...f.skills,key])]}}delete levels[key];return {...f,levels}})
 const toggleSkill=(key:string,checked:boolean)=>setForm(f=>{if(!f)return f;const levels={...f.levels};if(!checked)delete levels[key];return {...f,levels,skills:checked?[...new Set([...f.skills,key])]:f.skills.filter(s=>s!==key)}})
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
    const fields={nome,matricula,ativo:form.ativo,habilidadesCapacidade:form.skills,niveisHabilidadeCapacidade:normalizeSkillLevels(form.levels,form.skills,form.allSkills),todasHabilidadesCapacidade:form.allSkills,alteradoEm:serverTimestamp(),alteradoPor:uid}
    if(snap.exists())tx.update(ref,fields)
    else tx.set(ref,{...fields,equipeId:'',criadoEm:serverTimestamp(),criadoPor:uid})
    tx.set(doc(collection(db,'empresas',company,'auditoria')),{entidade:'colaborador',entidadeId:id,acao:snap.exists()?'alterado':'criado',resumo:nome,uid,em:serverTimestamp()})
   })
   setForm(null);notify('Funcionário salvo no cadastro da empresa.')
  }catch(e){setError(e instanceof Error?e.message:String(e))}finally{setBusy(false)}
 }
 return <div className="capacity-page employees-page">
 <div className="pf-ft-only-intro"><div><span className="pf-ft-only-stage">CADASTRO DE PRODUÇÃO</span><h1>Funcionários</h1><p>Cadastre uma vez e reutilize em todos os planejamentos da empresa.</p></div></div>
 <section className="panel"><div className="panel-head"><div><span className="section-kicker">EMPRESA ATUAL</span><h2>{system.activeCompany?.nomeFantasia||'Empresa principal'}</h2></div>{editable&&<button className="primary-button" disabled={busy} onClick={()=>open()}><Plus size={17}/> Novo funcionário</button>}</div>
 <div className="capacity-metrics"><div><small>Funcionários cadastrados</small><b>{catalog.items.length}</b></div><div><small>Ativos</small><b>{catalog.items.filter(w=>w.ativo).length}</b></div><div><small>Inativos</small><b>{catalog.items.filter(w=>!w.ativo).length}</b></div></div>
 <details><summary>Como usar este cadastro</summary><p>Crie o funcionário, informe as máquinas que ele sabe operar e avalie a habilidade em cada uma (25%, 50%, 75% ou 100%). No módulo Carga Máquina e Mão de Obra, selecione as pessoas disponíveis para a peça. Marque as máquinas da lista. Os nomes utilizados nas fichas técnicas aparecem primeiro; as demais são sugestões de cadastro. Manual representa atividades sem máquina. Desativar um funcionário impede novas seleções, mas preserva os planejamentos já salvos.</p></details>
 {!editable&&<p className="helper-text">Apenas administrador e PCP podem editar o cadastro.</p>}</section>
 {(error||catalog.error)&&<p className="form-error" role="alert">{error||catalog.error}</p>}
 {form&&<dialog ref={dialog} className="employee-dialog" aria-labelledby="employee-dialog-title" onCancel={e=>{e.preventDefault();close()}}><section className="panel employee-form"><div className="employee-dialog-head"><div><span className="section-kicker">CADASTRO DE FUNCIONÁRIO</span><h2 id="employee-dialog-title">{form.id?'Editar funcionário':'Novo funcionário'}</h2></div><button type="button" className="secondary-button" aria-label="Fechar cadastro" disabled={busy} onClick={close}><X size={20}/></button></div>
 <div className="capacity-fields"><label><span>Nome completo *</span><input value={form.nome} maxLength={160} disabled={busy} onChange={e=>patch({nome:e.target.value})} placeholder="Nome do funcionário"/></label><label><span>Matrícula (opcional)</span><input data-preserve-case value={form.matricula} maxLength={80} disabled={busy} onChange={e=>patch({matricula:e.target.value})}/></label><label><span>Situação</span><select value={form.ativo?'ativo':'inativo'} disabled={busy} onChange={e=>patch({ativo:e.target.value==='ativo'})}><option value="ativo">Ativo</option><option value="inativo">Inativo</option></select></label></div>
 <h3>Máquinas e habilidades</h3><label className="capacity-check"><input type="checkbox" checked={form.allSkills} disabled={busy} onChange={e=>patch({allSkills:e.target.checked})}/> Habilitado em todas as máquinas e operações</label>
 <p className="helper-text">Selecione as máquinas e informe o nível de habilidade de cada uma. 25% · 50% · 75% · 100%. Uma máquina habilitada sem nota fica como Não avaliada.</p><div className="employee-machine-toolbar"><label><span>Pesquisar máquinas</span><input data-preserve-case value={machineSearch} onChange={e=>setMachineSearch(e.target.value)} placeholder="Ex.: reta"/></label><span>{form.allSkills?'Todas habilitadas':form.skills.length+' selecionada(s)'} · {Object.keys(normalizeSkillLevels(form.levels,form.skills,form.allSkills)).length} avaliadas</span></div>
 {(machinesLoading||sheets.loading||products.loading)&&<p className="helper-text">Buscando máquinas das fichas técnicas...</p>}{(machineError||sheets.error||products.error)&&<p className="helper-text">{machineError||'Não foi possível carregar todas as fichas. Use a lista de sugestões.'}</p>}
 <div className="employee-machine-grid employee-rated-grid">{filteredMachines.map(m=>{const checked=form.allSkills||form.skills.includes(m.key);return <div key={m.key} className={'employee-machine-option employee-rated-option'+(checked?' selected':'')}><label className="employee-machine-check"><input type="checkbox" checked={checked} disabled={busy||form.allSkills} onChange={e=>toggleSkill(m.key,e.target.checked)}/><span><strong>{m.label}</strong>{registeredMachines.some(x=>skillKey(x.nome)===m.key)?<small>Cadastrada · {registeredMachines.filter(x=>skillKey(x.nome)===m.key).map(x=>x.codigo).join(', ')}</small>:m.inSheet&&<small>Usada na ficha técnica</small>}</span></label>{checked&&<label className="employee-skill-level"><span>Nível de habilidade</span><select aria-label={'Nível de habilidade em '+m.label} value={form.levels[m.key]??''} disabled={busy} onChange={e=>setLevel(m.key,e.target.value)}><option value="">Não avaliada</option>{SKILL_LEVELS.map(n=><option key={n} value={n}>{n}%</option>)}</select></label>}</div>})}</div>
 {!filteredMachines.length&&<p>Nenhuma máquina encontrada.</p>}
 <details><summary>Adicionar outra máquina ou habilidade</summary><div className="capacity-actions"><label><span>Nome exato da máquina na Ficha Técnica</span><input value={skill} maxLength={100} disabled={busy} placeholder="Ex.: máquina especial" onChange={e=>setSkill(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')addSkill()}}/></label><button className="secondary-button" disabled={busy||!skill.trim()} onClick={addSkill}>Adicionar</button></div></details>
 <p className="helper-text">Não informe dados sensíveis neste ambiente de testes.</p>{error&&<p role="alert" className="form-error">{error}</p>}<div className="employee-dialog-footer"><button className="secondary-button" disabled={busy} onClick={close}>Cancelar</button><button className="primary-button" disabled={busy||!form.nome.trim()} onClick={()=>void save()}><Save size={16}/> {busy?'Salvando...':'Salvar funcionário'}</button></div></section></dialog>}
 <section className="panel"><div className="panel-head"><h2>Funcionários cadastrados</h2></div><div className="capacity-fields"><label><span>Buscar por nome, matrícula ou habilidade</span><div className="employee-search"><Search size={17}/><input data-preserve-case value={search} onChange={e=>setSearch(e.target.value)} placeholder="Pesquisar..."/></div></label><label><span>Situação</span><select value={filter} onChange={e=>setFilter(e.target.value)}><option value="ativos">Ativos</option><option value="inativos">Inativos</option><option value="todos">Todos</option></select></label></div>
 {catalog.loading?<p>Carregando cadastro...</p>:!visible.length?<p>Nenhum funcionário encontrado.</p>:<div className="employee-list">{visible.map(w=>{const v=workerFromCatalog(w);return <article key={w.id} className="employee-card"><Users size={21}/><div><strong>{w.nome}</strong><small>{w.matricula?'Matrícula: '+w.matricula+' · ':''}{w.ativo?'Ativo':'Inativo'}</small><p>{v.allSkills?'Todas as máquinas e operações habilitadas':!v.skills.length?'Habilidades não cadastradas':''}</p>{(v.skills.length>0||Object.keys(v.skillLevels??{}).length>0)&&<div className="employee-skill-summary">{[...new Set([...v.skills,...Object.keys(v.skillLevels??{})])].map(key=>{const n=v.skillLevels?.[key];return <span className={'employee-skill-chip'+(n?' rated':'')} key={key}>{known.find(m=>m.key===key)?.label??key} <b>{n?n+'%':'Não avaliada'}</b></span>})}</div>}</div>{editable&&<button className="secondary-button" disabled={busy} onClick={()=>open(w)}><Pencil size={15}/> Editar</button>}</article>})}</div>}</section>
 </div>
}
