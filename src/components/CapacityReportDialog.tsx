
import {useEffect,useRef,useState} from 'react'
import {Printer,X} from 'lucide-react'
import {calculateCapacity,studyTimes,balanceContext,type CapacityPlan,type CapacityReportSnapshot} from '../domain/capacityStudy'
import {analyzeLabor,emptyLaborBalance} from '../domain/laborBalance'
import {buildCapacityReport} from '../domain/capacityReport'
export default function CapacityReportDialog({company,plan,snapshot,onClose}:{company:string;plan:CapacityPlan;snapshot:CapacityReportSnapshot;onClose:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null),frame=useRef<HTMLIFrameElement>(null)
 const [loaded,setLoaded]=useState(false),[error,setError]=useState('')
 useEffect(()=>{if(dialog.current&&!dialog.current.open)dialog.current.showModal()},[])
 const [html]=useState(()=>{const source=plan.reportSnapshot??snapshot;return buildCapacityReport({company,plan,snapshot:source,legacy:!plan.reportSnapshot,calc:calculateCapacity(source.operations,plan),labor:analyzeLabor(source.operations,plan.balance??emptyLaborBalance(),balanceContext(plan)),studies:Object.fromEntries(Object.entries(plan.studies).map(([id,st])=>[id,studyTimes(st.samples,st.filterPct,st.allowancePct)]))})})
 const print=()=>{try{const w=frame.current?.contentWindow;if(!w||!loaded)return;w.focus();w.print()}catch{setError('Não foi possível abrir a impressão. Confira as permissões de impressão do navegador.')}}
 return <dialog ref={dialog} className="capacity-report-dialog" aria-label="Relatório do planejamento salvo" onCancel={e=>{e.preventDefault();onClose()}}><header><div><h2>Relatório do planejamento</h2><p>Prévia em A4 paisagem. Na impressão, escolha Salvar como PDF.</p></div><div><button className="primary-button" disabled={!loaded} onClick={print}><Printer size={17}/> Imprimir / salvar PDF</button><button className="secondary-button" onClick={onClose} aria-label="Fechar relatório"><X size={18}/> Fechar</button></div></header>{error&&<p className="form-error" role="alert">{error}</p>}<iframe ref={frame} title="Prévia do relatório de capacidade" srcDoc={html} sandbox="allow-same-origin allow-modals" onLoad={()=>setLoaded(true)}/></dialog>
}
