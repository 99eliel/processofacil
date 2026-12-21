import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { ArrowLeft, Check, CheckCircle2, ChevronRight, FileText, HelpCircle, Home, Lock, ShieldAlert, X } from 'lucide-react'
import { useSystem } from './system/SystemProvider'
import TechnicalSheetsPage from './pages/TechnicalSheetsPage'
import PopPage from './pages/PopPage'
import ProductionOrdersPage from './pages/ProductionOrdersPage'
const AugmentedRealityPage = lazy(() => import('./pages/AugmentedRealityPage'))
import LoadStudyPage from './pages/LoadStudyPage'
import EmployeesPage from './pages/EmployeesPage'
import MachinesPage from './pages/MachinesPage'
import { useLocation, useNavigate } from 'react-router-dom'
import './pop.css'
import { PROJECT_ROADMAP } from './domain/projectRoadmap'
import './remap.css'
import './production-upgrades.css'
import './diagnostics.css'
import './reports-upgrades.css'
import './time-studies.css'
import './easy-ux.css'
import './pcp-upgrades.css'
import './technical-bom-upgrades.css'
import './ficha-only.css'
import companyLogo from './company-logo.svg'
import { hasBillingNotice } from './domain/billingNotice'

/**
 * Etapa 1 do Processo Fácil.
 *
 * Ficha Técnica, POP e Carga Máquina e Mão de Obra estão acessíveis. Os demais módulos permanecem
 * versionados no repositório para reconstrução posterior, sem exclusão dos
 * registros já existentes no Firebase.
 */
export default function App() {
  const system = useSystem()
  const [toast, setToast] = useState('')
  const [helpOpen, setHelpOpen] = useState(false)
  const [page, setPage] = useState<'home' | 'ficha' | 'pop' | 'carga' | 'funcionarios' | 'realidade-aumentada' | 'ordens-producao'>('home')
  const [sheetVisited, setSheetVisited] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const machinesTab=new URLSearchParams(location.search).get('aba')==='maquinas'
  const sheetQuery = new URLSearchParams(location.pathname==='/ficha'?location.search:'')
  const sheetCode = sheetQuery.get('produto')??''
  const sheetRev = Number(sheetQuery.get('rev')??0)
  const sheetCompany = sheetQuery.get('empresa')??''
  const focusId = location.pathname.startsWith('/pop/') ? location.pathname.slice(5) : ''
  useEffect(() => { if (location.pathname === '/pop' || location.pathname.startsWith('/pop/')) setPage('pop'); else if (location.pathname === '/ordens-producao') setPage('ordens-producao'); else if (location.pathname === '/realidade-aumentada') setPage('realidade-aumentada'); else if (location.pathname === '/carga') setPage('carga'); else if (location.pathname === '/funcionarios') setPage('funcionarios'); else if (location.pathname === '/ficha') { setSheetVisited(true); setPage('ficha') } else setPage('home') }, [location.pathname])
  const openCapacity = () => { setPage('carga'); navigate('/carga'); window.scrollTo(0, 0) }
  const openEmployees = () => { setPage('funcionarios'); navigate('/funcionarios'); window.scrollTo(0, 0) }
  const openOrders = () => { setPage('ordens-producao'); navigate('/ordens-producao'); window.scrollTo(0, 0) }
  const openAr = () => { setPage('realidade-aumentada'); navigate('/realidade-aumentada'); window.scrollTo(0, 0) }
  const openPop = () => { setPage('pop'); navigate('/pop'); window.scrollTo(0, 0) }
  const openSheet = () => { setSheetVisited(true); setPage('ficha'); navigate('/ficha'); window.scrollTo(0, 0) }
  const openHome = () => { setPage('home'); navigate('/'); window.scrollTo(0, 0) }
  const toastTimeout = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (toastTimeout.current) clearTimeout(toastTimeout.current)
  }, [])

  const notify = (message: string) => {
    setToast(message)
    if (toastTimeout.current) clearTimeout(toastTimeout.current)
    toastTimeout.current = setTimeout(() => setToast(''), 4200)
  }

  return <div className={`app-shell pf-shell pf-ft-only-shell${page === 'home' ? ' pf-reference-home-shell' : ''}`}>
    <div className="pf-app-layout">
      {page !== 'home' && <header className="pf-global-header pf-ft-only-header">
        <button type="button" className="pf-brand pf-ft-only-brand pf-menu-brand-button" onClick={openHome} aria-label="Página inicial do Processo Fácil">
          <span className="pf-brand-symbol pf-company-brand-symbol"><img src={companyLogo} alt="MA Consultoria"/></span>
          <span>
            <strong>Processo Fácil</strong>
            <small>{system.activeCompany?.nomeFantasia || 'Gestão de processos'}</small>
          </span>
        </button>
        <div className="pf-ft-only-header-actions">
          <button type="button" className="pf-menu-home-link" onClick={openHome}><Home size={17}/> Início</button>
          <button type="button" className="pf-settings-link" onClick={() => setHelpOpen(true)}
            title="Ajuda da Ficha Técnica" aria-label="Ajuda da Ficha Técnica">
            <HelpCircle size={19}/>
          </button>
        </div>
      </header>}

      {hasBillingNotice(system.activeCompany?.id) && <aside className="pf-billing-notice" role="status" aria-label="Aviso financeiro"><ShieldAlert size={23} aria-hidden="true"/><div><strong>AVISO DE PENDÊNCIA FINANCEIRA</strong><p>Existem valores em aberto referentes ao sistema Processo Fácil e aos serviços de banco de dados. Solicitamos a regularização das pendências junto ao responsável pelo sistema.</p></div></aside>}
      <main className={`pf-content pf-ft-only-content${page === 'home' ? ' pf-reference-content' : ''}`}>
        {page === 'home' && <section className="pf-reference-home" aria-labelledby="pf-module-home-title">
          <button type="button" className="pf-reference-help" onClick={() => setHelpOpen(true)} aria-label="Ajuda da Ficha Técnica" title="Ajuda"><HelpCircle size={21}/></button>
          <div className="pf-reference-heading">
            <div className="pf-reference-logo"><img src={companyLogo} alt="MA Consultoria" /></div>
            <div className="pf-reference-brand">
              <h1 id="pf-module-home-title">PROCESSO<br/>FÁCIL</h1>
              <button type="button" className="pf-reference-enter" onClick={openSheet} aria-label="Abrir Ficha Técnica" title="Abrir Ficha Técnica"><ChevronRight size={25}/></button>
            </div>
          </div>
          <nav className="pf-reference-menu" aria-label="Módulos do Processo Fácil">
            {PROJECT_ROADMAP.map(stage => {
              const active = stage.status === 'atual'
              const next = stage.status === 'proxima'
              const status = active ? 'Disponível' : next ? 'Próximo módulo' : 'Em breve'
              return <button key={stage.id} type="button" disabled={!active}
                className={`pf-reference-item pf-reference-item-${stage.status}`}
                title={stage.title + ' — ' + status}
                aria-label={stage.title + ' — ' + status}
                onClick={active ? (stage.id === 'ordens-producao' ? openOrders : stage.id === 'realidade-aumentada' ? openAr : stage.id === 'pop' ? openPop : stage.id === 'carga' ? openCapacity : stage.id === 'funcionarios' ? openEmployees : openSheet) : undefined}>
                <span className="pf-reference-circle" aria-hidden="true">{active ? <Check size={29} strokeWidth={3.5}/> : <Lock size={18} strokeWidth={2}/>}</span>
                <span className="pf-reference-label">{stage.id === 'carga' ? 'Carga Máq. e M.O.' : stage.title}</span>
              </button>
            })}
          </nav>
          <p className="pf-reference-note">Ficha Técnica <span>·</span> POP <span>·</span> Carga Máq. e M.O. <span>·</span> Máquinas e Funcionários <span>·</span> Ordens de Produção</p>
        </section>}
        {sheetVisited && <div hidden={page !== 'ficha'} className="pf-sheet-module">
          <button type="button" className="pf-module-back" onClick={openHome}><ArrowLeft size={17}/> Voltar aos módulos</button>
          <div className="pf-ft-only-intro">
            <div><span className="pf-ft-only-stage">MÓDULO 01</span><h1>Ficha Técnica</h1>
              <p>Cadastre e organize produtos, materiais, medidas, operações e revisões em um só lugar.</p></div>
          </div>
          <TechnicalSheetsPage key={JSON.stringify([system.activeCompany?.id,sheetCode,sheetRev,sheetCompany])} notify={notify} initialProductCode={sheetCode} initialRevisionNumber={Number.isInteger(sheetRev)&&sheetRev>0?sheetRev:0} initialCompany={sheetCompany}/>
        </div>}
        {page === 'carga' && <><button type="button" className="pf-module-back" onClick={openHome}><ArrowLeft size={17}/> Voltar aos módulos</button><LoadStudyPage key={system.activeCompany?.id||'none'} notify={notify} onOpenEmployees={openEmployees}/></>}
        {page === 'funcionarios' && <><button type="button" className="pf-module-back" onClick={openHome}><ArrowLeft size={17}/> Voltar aos módulos</button><div className="pf-resource-tabs" role="group" aria-label="Cadastros de produção"><button className={!machinesTab?'primary-button':'secondary-button'} onClick={()=>navigate('/funcionarios')}>FUNCIONÁRIOS</button><button className={machinesTab?'primary-button':'secondary-button'} onClick={()=>navigate('/funcionarios?aba=maquinas')}>MÁQUINAS</button></div>{machinesTab?<MachinesPage key={system.activeCompany?.id||'none'} notify={notify}/>:<EmployeesPage key={system.activeCompany?.id||'none'} notify={notify}/>} </>}
        {page === 'ordens-producao' && <><button type="button" className="pf-module-back" onClick={openHome}><ArrowLeft size={17}/> Voltar aos módulos</button><ProductionOrdersPage key={system.activeCompany?.id || 'none'} notify={notify}/></>}
        {page === 'realidade-aumentada' && <><button type="button" className="pf-module-back" onClick={openHome}><ArrowLeft size={17}/> Voltar aos módulos</button><Suspense fallback={<p>Carregando visualizador 3D...</p>}><AugmentedRealityPage key={system.activeCompany?.id || 'none'} notify={notify}/></Suspense></>}
        {page === 'pop' && <><button type="button" className="pf-module-back" onClick={openHome}><ArrowLeft size={17}/> Voltar aos módulos</button><PopPage key={focusId || 'library'} notify={notify} focusId={focusId} onLinked={()=>setSheetVisited(false)}/></>}
      </main>
    </div>

    {helpOpen && <div className="pf-search-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget) setHelpOpen(false)
    }}>
      <section className="pf-search-dialog pf-help-dialog" role="dialog" aria-modal="true"
        aria-label="Como usar a Ficha Técnica">
        <div className="pf-search-input-row">
          <FileText size={20}/><strong>Como usar a Ficha Técnica</strong>
          <button type="button" onClick={() => setHelpOpen(false)} aria-label="Fechar ajuda"><X size={19}/></button>
        </div>
        <div className="pf-help-content">
          <p>Ficha Técnica, POP, Funcionários e Carga Máquina e Mão de Obra são os módulos ativos nesta etapa. As demais funções serão reconstruídas posteriormente.</p>
          <ol>
            <li><strong>Criar:</strong> selecione um produto existente ou clique em Cadastrar novo produto. A primeira revisão será aberta automaticamente.</li>
            <li><strong>Preencher:</strong> informe materiais, medidas, dados de consumo, operações, fotos e instruções. Novos materiais podem ser cadastrados dentro da ficha.</li>
            <li><strong>Salvar:</strong> grave o rascunho antes de sair. Consulte o histórico para comparar revisões.</li>
            <li><strong>Publicar:</strong> use o fluxo de validação da própria Ficha Técnica para aprovar a versão.</li>
            <li><strong>Imprimir:</strong> abra a ficha e clique em Ficha para impressão / PDF.</li>
          </ol>
          <p className="pf-ft-only-security"><ShieldAlert size={16}/>
            {system.secureMode?'Acesso individual por empresa. Utilize somente os dados autorizados para sua função.':'O ambiente principal de testes ainda não possui autenticação individual segura. Não utilize dados confidenciais.'}</p>
          <button type="button" className="primary-button" onClick={() => setHelpOpen(false)}>Entendi</button>
        </div>
      </section>
    </div>}

    {toast && <div className="toast" role="status"><CheckCircle2 size={16}/>{toast}</div>}
  </div>
}
