import {useEffect,useRef,useState} from 'react'
import {X} from 'lucide-react'
import {getLinkedChronometryStudy} from '../firebase/popTimerRepository'
import {explainCycleStudy} from '../domain/popChronometry'
import type {PopTimeMarker} from '../domain/popTimer'
import type {TechnicalOperation} from '../domain/types'
import './chronometry-details.css'

const f=(value:number|null|undefined,digits=3)=>typeof value==='number'&&Number.isFinite(value)?value.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:digits}):'—'

export default function ChronometryDetailsDialog({company,operation,onClose}:{company:string;operation:TechnicalOperation;onClose:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null)
 const [marker,setMarker]=useState<PopTimeMarker|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[attempt,setAttempt]=useState(0)
 const popId=operation.chronometryPopId,studyId=operation.chronometryStudyId
 useEffect(()=>{if(dialog.current&&!dialog.current.open)dialog.current.showModal()},[])
 useEffect(()=>{
  let live=true;setMarker(null);setError('');setLoading(true)
  if(!popId||!studyId){setLoading(false);return}
  void getLinkedChronometryStudy(company,popId,studyId).then(item=>{if(live)setMarker(item)}).catch(()=>{if(live)setError('Não foi possível carregar as medições. Tente novamente.')}).finally(()=>{if(live)setLoading(false)})
  return()=>{live=false}
 },[company,popId,studyId,attempt])
 const study=marker?.cycleStudy
 const result=study?explainCycleStudy(study,operation.tempoPadraoMin):null
 return <dialog ref={dialog} className="pc-detail-dialog" aria-labelledby="pc-detail-heading" onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===e.currentTarget){const r=e.currentTarget.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)onClose()}}}>
  <header className="pc-detail-header"><div><span>OP {operation.codigo} · {operation.maquina||'SEM MÁQUINA'}</span><h2 id="pc-detail-heading">Medições de {operation.nome}</h2></div><button type="button" className="pc-detail-close" aria-label="Fechar detalhes" onClick={onClose}><X size={22}/></button></header>
  <div className="pc-detail-body">
   <div className="pc-detail-final"><div><small>Tempo padrão na ficha técnica</small><strong>{f(operation.tempoPadraoMin,2)} min</strong></div><span>{f(operation.tempoPadraoMin===null?null:operation.tempoPadraoMin*60)} s por peça</span></div>
   {loading?<p role="status">Carregando medições salvas...</p>:error?<div role="alert"><p>{error}</p><button type="button" className="pc-detail-close" onClick={()=>setAttempt(a=>a+1)}>Tentar novamente</button></div>:!study||!result?<p>{studyId?'O estudo vinculado não está disponível. Não é possível comprovar o cálculo com as medições.':'Este tempo não possui uma cronometragem vinculada nesta revisão. Nenhuma medição foi encontrada.'}</p>:<>
    {!result.matchesStored&&<p className="pc-detail-warning" role="alert">O tempo da ficha difere do resultado do estudo vinculado. O cálculo abaixo mostra as medições salvas, sem alterar a ficha.</p>}
    <div className="pc-detail-meta"><span><small>Operador</small><b>{study.operator}</b></span><span><small>Setor</small><b>{study.phase||'—'}</b></span><span><small>Máquina no estudo</small><b>{study.machine||'—'}</b></span></div>
    <h3>Tempos individuais</h3><p>Verde: utilizado no cálculo. Amarelo: descartado pelo filtro de tolerância.</p>
    <div className="pc-detail-cycles">{result.cycles.map(c=><div key={c.number} className={c.accepted?'pc-detail-cycle valid':'pc-detail-cycle excluded'}><small>Medição {c.number}</small><strong>{f(c.seconds)} s</strong><span>{c.accepted?'Válida':'Descartada'}</span></div>)}</div>
    <h3>Como o tempo padrão foi calculado</h3>
    <dl className="pc-detail-calculation"><div><dt>Média de todos os ciclos</dt><dd>{f(result.avg)} s</dd></div><div><dt>Tolerância do filtro</dt><dd>± {f(study.tolerancePct,2)}%</dd></div><div><dt>Limites do filtro</dt><dd>{f(result.low)} a {f(result.high)} s</dd></div><div><dt>Medições válidas</dt><dd>{result.accepted.length} de {result.cycles.length}</dd></div><div><dt>Média das válidas</dt><dd>{f(result.filtered)} s</dd></div><div><dt>Acréscimo de tolerância</dt><dd>{f(study.tolerancePct,2)}%</dd></div></dl>
    <div className="pc-detail-formula"><small>Média válida × (1 + tolerância) ÷ 60</small><strong>{f(result.filtered)} × (1 + {f(study.tolerancePct/100)}) ÷ 60 = {f(result.standardMin)} min</strong><span>Resultado exibido na tabela: {f(result.standardMin,2)} min · Valores calculados antes do arredondamento.</span></div>
   </>}
  </div>
 </dialog>
}
