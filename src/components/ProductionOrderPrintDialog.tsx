import {useEffect,useRef,useState} from 'react'
import {Printer,X} from 'lucide-react'
import type {ProductionOrderRecord} from '../domain/types'
import {buildProductionOrderPrint} from '../domain/productionOrderPrint'

export default function ProductionOrderPrintDialog({company,order,onClose}:{company:string;order:ProductionOrderRecord;onClose:()=>void}) {
 const dialog=useRef<HTMLDialogElement>(null),frame=useRef<HTMLIFrameElement>(null)
 const [loaded,setLoaded]=useState(false),[error,setError]=useState('')
 const [html]=useState(()=>buildProductionOrderPrint(order,company))
 useEffect(()=>{if(dialog.current&&!dialog.current.open)dialog.current.showModal()},[])
 const print=()=>{try{const w=frame.current?.contentWindow;if(!w||!loaded)return;w.focus();w.print()}catch{setError('Não foi possível abrir a impressão. Confira as permissões do navegador.')}}
 return <dialog ref={dialog} className="capacity-report-dialog" aria-label="Imprimir ordem de produção" onCancel={e=>{e.preventDefault();onClose()}}><header><div><h2>Ordem de produção</h2><p>Prévia em A4. Ordens extensas podem ocupar mais de uma folha para manter todos os dados legíveis.</p></div><div><button className="primary-button" disabled={!loaded} onClick={print}><Printer size={17}/> Imprimir / salvar PDF</button><button className="secondary-button" onClick={onClose}><X size={18}/> Fechar</button></div></header>{error&&<p className="form-error" role="alert">{error}</p>}<iframe ref={frame} title="Prévia da ordem de produção" srcDoc={html} sandbox="allow-same-origin allow-modals" onLoad={()=>setLoaded(true)}/></dialog>
}
