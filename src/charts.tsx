import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { DashboardData } from './domain';
import { Empty,Panel,numeric } from './ui';

type Point = DashboardData['series'][number];

function seriesForDisplay(series: Point[]) {
  if (series.length <= 65 || series.some(point => point.day.length !== 10)) return series;
  const months = new Map<string,Point>();
  for (const {day,received,completed} of series) {
    const month = day.slice(0,7);
    const aggregate = months.get(month) ?? { day:month,received:0,completed:0 };
    aggregate.received += received;
    aggregate.completed += completed;
    months.set(month,aggregate);
  }
  return [...months.values()];
}

function dateLabel(value: string) {
  if (value.length === 10) return value.slice(8)+'/'+value.slice(5,7);
  return new Intl.DateTimeFormat('pt-BR',{month:'short',year:'2-digit',timeZone:'UTC'}).format(new Date(value+'-01T00:00:00Z')).replace('. de ','/');
}

export function Trend({data}:{data:DashboardData}) {
  const series = seriesForDisplay(data.series);
  return <Panel title="Evolução das demandas" subtitle="Registros e conclusões no período selecionado" className="trend">
    {series.length?<><div className="chart-area" role="img" aria-label={series.map(s=>dateLabel(s.day)+' '+s.received+' registros, '+s.completed+' conclusões').join('; ')}>
      <ResponsiveContainer width="100%" height={236}>
        <LineChart data={series} margin={{left:-16,top:8,right:13,bottom:6}}>
          <CartesianGrid vertical={false} stroke="var(--outline)" />
          <XAxis dataKey="day" minTickGap={20} tickFormatter={dateLabel} tick={{fill:'var(--muted)',fontSize:12}} tickLine={false} tickMargin={8} axisLine={false}/>
          <YAxis allowDecimals={false} tick={{fill:'var(--muted)',fontSize:12}} axisLine={false} tickLine={false}/>
          <Tooltip labelFormatter={label=>dateLabel(String(label))} contentStyle={{background:'var(--paper)',borderColor:'var(--control-line)',color:'var(--ink)',borderRadius:8}} labelStyle={{color:'var(--ink)'}} itemStyle={{color:'var(--ink)'}}/>
          <Line type="linear" dataKey="received" name="Registros" stroke="var(--chart-1)" strokeWidth={2.5} dot={series.length<12} isAnimationActive={false}/>
          <Line type="linear" dataKey="completed" name="Conclusões" stroke="var(--chart-2)" strokeWidth={2.25} strokeDasharray="6 3" dot={series.length<12} isAnimationActive={false}/>
        </LineChart>
      </ResponsiveContainer></div>
      <div className="legend centered chart-legend"><span><i/>Registros</span><span><i/>Conclusões</span></div>
    </>:<Empty>Selecione outro período para ver a evolução.</Empty>}
  </Panel>;
}

export function Distribution({data,drill,selected}:{data:DashboardData;drill:(id:string)=>void;selected:string|null}) {
  return <Panel title="Demandas por categoria" subtitle="Selecione uma categoria para filtrar o painel">
    {data.categories.length?<ul className="category-bars">{data.categories.map(c=>{
      const percentage = data.total ? c.total / data.total * 100 : 0;
      return <li key={c.id}><button type="button" aria-pressed={c.id===selected} onClick={()=>drill(c.id)}>
        <span>{c.name}</span><strong>{numeric(c.total,0)}</strong>
        <span className="category-track" aria-hidden="true"><i style={{width:percentage+'%'}}/></span>
      </button></li>;
    })}</ul>:<Empty>As categorias aparecem quando há demandas no período.</Empty>}
  </Panel>;
}
