
import {useLayoutEffect,useRef} from 'react'
import {QRCodeSVG} from 'qrcode.react'
import {type PopRecord} from '../domain/popModel'
import {isDemoPop} from '../domain/demoPops'
import {popPrintScale} from '../domain/popPrintFit'
import companyLogo from '../company-logo.svg'

type Props={record:PopRecord;history:PopRecord[];paper:string;compact:boolean;url:string;onScale:(s:number)=>void}
function Block({title,children}:{title:string;children:React.ReactNode}) {return <section className="pop-print-block"><h3>{title}</h3><div>{children}</div></section>}
function Content({value}:{value:string}){return <p>{value||'Não informado'}</p>}
export default function PopPrintSheet({record,history,paper,compact,url,onScale}:Props){
 const frame=useRef<HTMLDivElement>(null),sheet=useRef<HTMLElement>(null)
 useLayoutEffect(()=>{
  const fit=()=>{
   const f=frame.current,s=sheet.current
   if(!f||!s)return
   const scale=popPrintScale(s.offsetWidth,s.scrollHeight,f.clientWidth,f.clientHeight)
   f.style.setProperty('--pop-fit',String(scale))
   onScale(scale)
  }
  fit()
  const obs=new ResizeObserver(fit)
  if(sheet.current)obs.observe(sheet.current)
  if(frame.current)obs.observe(frame.current)
  window.addEventListener('beforeprint',fit)
  return()=>{obs.disconnect();window.removeEventListener('beforeprint',fit)}
 },[record,history,paper,compact,onScale])
 const date=(value:string)=>value?new Date(value).toLocaleDateString('pt-BR'):'—'
 return <div ref={frame} className={'pop-single-frame '+(paper==='a3'?'pop-single-a3':'')} aria-hidden="true">
  <article ref={sheet} className="pop-single-sheet">
   <header className="pop-print-header">
    <img src={companyLogo} alt="MA Consultoria"/>
    <div><b>PROCESSO FÁCIL</b><h1>POP — Procedimento Operacional Padrão</h1><small>PADRONIZAÇÃO · QUALIDADE · PRODUTIVIDADE</small></div>
    <div className="pop-print-meta"><strong>{record.code}</strong><span>REV {record.version} · {record.status==='published'?'PUBLICADO':'RASCUNHO'}</span><span>{date(record.publishedAt||record.updatedAt)}</span></div>
   </header>
   <div className="pop-print-identification"><h2>{record.name}</h2>{isDemoPop(record)&&<p className="pop-print-demo">DEMONSTRAÇÃO — dados fictícios, não utilizar como instrução de produção.</p>}{record.origin&&<p>Produto: {record.origin.productCode} — {record.origin.productName} · Ficha REV {record.origin.sheetRevision} · Operação {record.origin.operationCode} — {record.origin.operationName}</p>}<p><b>Máquina:</b> {record.machine||'—'} · <b>Tempo padrão:</b> {record.time||'—'} · <b>Habilidade:</b> {record.skill||'—'}</p></div>
   <div className="pop-print-columns">
    <div><Block title="Objetivo"><Content value={record.objective}/></Block><Block title="Materiais e aviamentos"><Content value={record.materials}/></Block><Block title="Máquina e acessórios"><Content value={[record.machine,record.tools].filter(Boolean).join('\n')}/></Block><Block title="Agulhas, linhas e fios"><Content value={record.needles}/></Block><Block title="Segurança"><Content value={record.safety}/></Block></div>
    <div><Block title="Passo a passo">{record.steps.length?record.steps.map((step,i)=><div key={step.id} className="pop-print-step">{step.image&&<img src={step.image} alt={step.title||'Etapa '+(i+1)}/>}<div><b>{i+1}. {step.title||'Etapa'}</b><Content value={step.text}/></div></div>):<Content value=""/>}</Block></div>
    <div><Block title="Regulagem da máquina"><Content value={record.settings}/></Block><Block title="Tipo de ponto"><Content value={record.stitch}/>{record.stitchImage&&<img className="pop-print-stitch" src={record.stitchImage} alt="Tipo de ponto"/>}</Block><Block title="Critérios de qualidade"><Content value={record.quality}/></Block><Block title="Defeitos não aceitos"><Content value={record.defects}/></Block><Block title="Pontos críticos e orientações"><Content value={[record.critical,record.guidance].filter(Boolean).join('\n')}/></Block><Block title="Consulta digital">{record.status==='published'?<div className="pop-print-qr"><QRCodeSVG value={url} size={92} level="M" marginSize={2}/><span>Escaneie para consultar esta revisão e assistir aos vídeos.</span></div>:<p>Publique o POP para disponibilizar o QR Code.</p>}</Block></div>
   </div>
   <div className="pop-print-bottom"><Block title="Aprovações"><div className="pop-print-approvals"><span>Elaborado por<b>{record.author||'—'}</b></span><span>Revisado por<b>{record.reviewer||'—'}</b></span><span>Aprovado por<b>{record.approver||'—'}</b></span></div></Block><Block title="Histórico de alterações">{(compact?[record]:history.length?history:[record]).map(p=><p key={p.id}>REV {p.version} · {date(p.publishedAt||p.updatedAt)} · {p.reason||'—'} · {p.author}</p>)}</Block></div>
   <footer>Documento de orientação do trabalho · Verifique a revisão vigente com o responsável. <span>1 / 1</span></footer>
  </article>
 </div>
}
