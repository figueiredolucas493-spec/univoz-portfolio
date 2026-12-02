import { Activity } from 'lucide-react';
import { Area,AreaChart,CartesianGrid,Cell,Pie,PieChart,ResponsiveContainer,Tooltip,XAxis,YAxis } from 'recharts';
import type { DashboardData } from './domain';
import { Empty,Panel } from './ui';

const palette=['#1766e8','#10a993','#7066df','#e99d35','#54a0ef','#8f9bb1'];

export function Trend({data}:{data:DashboardData}) {
  const series=data.series.map(item=>({...item,day:item.day.length===10?item.day.slice(8)+'/'+item.day.slice(5,7):item.day.slice(5)+'/'+item.day.slice(0,4)}));
  return <Panel title="Evolução das demandas" subtitle="Registros e eventos de conclusão no recorte selecionado" className="trend" action={<span className="soft-icon blue"><Activity size={18}/></span>}>
    {series.length?<><div className="chart-area" role="img" aria-label={series.map(s=>s.day+' '+s.received+' registros, '+s.completed+' conclusões').join('; ')}><ResponsiveContainer width="100%" height={240}>
      <AreaChart data={series} margin={{left:-18,top:10,right:10,bottom:0}}><defs><linearGradient id="area-blue" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#1766e8" stopOpacity={0.26}/><stop offset="100%" stopColor="#1766e8" stopOpacity={0.02}/></linearGradient></defs>
      <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#e4ebf5"/><XAxis dataKey="day" tick={{fill:'#53627a',fontSize:12}} tickLine={false} tickMargin={8} axisLine={false}/><YAxis allowDecimals={false} tick={{fill:'#53627a',fontSize:12}} axisLine={false} tickLine={false}/><Tooltip/>
      <Area type="monotone" dataKey="received" name="Registros" stroke="#1766e8" fill="url(#area-blue)" strokeWidth={2.5} isAnimationActive={false}/><Area type="monotone" dataKey="completed" name="Conclusões" stroke="#0c9b86" fill="#0c9b8618" strokeWidth={2.4} isAnimationActive={false}/></AreaChart>
    </ResponsiveContainer></div><div className="legend centered"><span><i style={{background:palette[0]}}/>Registros</span><span><i style={{background:palette[1]}}/>Conclusões</span></div></>:<Empty>Selecione outro período para ver a evolução.</Empty>}
  </Panel>;
}

export function Distribution({data,drill}:{data:DashboardData;drill:(id:string)=>void}) {
  return <Panel title="Demandas por categoria" subtitle="Distribuição das manifestações no período">
    {data.categories.length?<><div className="donut"><div aria-hidden="true"><ResponsiveContainer width="100%" height={190}><PieChart><Pie data={data.categories} nameKey="name" dataKey="total" innerRadius={61} outerRadius={87} paddingAngle={2} isAnimationActive={false}>
      {data.categories.map((c,i)=><Cell key={c.id} fill={palette[i%palette.length]}/>)}</Pie></PieChart></ResponsiveContainer></div><div className="donut-label"><strong>{data.total}</strong><small>Demandas</small></div></div>
      <div className="legend category-legend">{data.categories.map((c,i)=><button key={c.id} onClick={()=>drill(c.id)}><i style={{background:palette[i%palette.length]}}/>{c.name}<strong>{c.total}</strong></button>)}</div></>:<Empty>As categorias aparecem quando há demandas no período.</Empty>}
  </Panel>;
}
