
import type {analyzeLabor} from '../domain/laborBalance'
type Result=ReturnType<typeof analyzeLabor>
const f=(n:number)=>n.toLocaleString('pt-BR',{maximumFractionDigits:2})
export default function LiveLaborChart({result:r}:{result:Result}){
 const workers=r.workers.filter(w=>w.active||w.load>0)
 const maximum=Math.max(110,Math.ceil(Math.max(0,...workers.map(w=>w.occupancy))/20)*20)
 const width=Math.max(560,workers.length*90+80),left=54,right=18,top=28,bottom=232,plot=bottom-top,step=(width-left-right)/Math.max(1,workers.length)
 const y=(n:number)=>bottom-n/maximum*plot
 if(!workers.length)return <p className="helper-text">Selecione a equipe para visualizar o gráfico.</p>
 return <div className="live-labor-chart"><div className="panel-head"><div><h3>Carga por funcionário · ao vivo</h3><p>As barras somam todas as operações atribuídas. Faixa ideal: 95% a 100%.</p></div></div><div className="live-chart-scroll"><svg viewBox={'0 0 '+width+' 294'} style={{minWidth:width+'px'}} role="img" aria-label={'Ocupação por funcionário: '+workers.map(w=>w.name+' '+f(w.occupancy)+'%').join(', ')}>
 <rect x={left} y={y(100)} width={width-left-right} height={y(95)-y(100)} fill="#53c9bf" opacity=".16"/>
 {[0,20,40,60,80,100,...(maximum>110?[maximum]:[])].map(v=><g key={v}><line x1={left} x2={width-right} y1={y(v)} y2={y(v)} stroke="#47627b" strokeWidth=".7"/><text x={left-8} y={y(v)+4} textAnchor="end" fill="#b1c7da" fontSize="11">{v}%</text></g>)}
 <line x1={left} x2={width-right} y1={y(95)} y2={y(95)} stroke="#e7bb79" strokeDasharray="4 3"/>
 <line x1={left} x2={width-right} y1={y(100)} y2={y(100)} stroke="#76e0d7"/>
 {workers.map((w,i)=>{const x=left+step*(i+.5),bar=Math.min(38,step*.56),color=w.load>w.limitMinutes+1e-6?'#e47d7d':w.occupancy<95-1e-8?'#d5a34a':'#53c9bf';return <g key={w.id}><title>{w.name}: {f(w.occupancy)}% · {f(w.load)} / {f(w.capacity)} min</title><rect x={x-bar/2} y={y(w.occupancy)} width={bar} height={Math.max(0,bottom-y(w.occupancy))} rx="2" fill={color}/><text x={x} y={Math.max(13,y(w.occupancy)-7)} textAnchor="middle" fill="#eef6ff" fontSize="12" fontWeight="600">{f(w.occupancy)}%</text><text x={x} y={bottom+17} textAnchor="middle" fill="#eef6ff" fontSize="11">{w.name.length>14?w.name.slice(0,13)+'…':w.name}</text><text x={x} y={bottom+34} textAnchor="middle" fill="#b1c7da" fontSize="10">{f(w.load)} min</text></g>})}
 <text x={left} y="287" fill="#b1c7da" fontSize="11">Amarelo: abaixo de 95% · Verde: 95–100% · Vermelho: acima de 100%</text></svg></div></div>
}
