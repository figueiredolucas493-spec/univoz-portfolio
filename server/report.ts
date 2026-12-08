import { zipSync, strToU8 } from 'fflate';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { labels, type SessionUser } from '../src/domain.js';
import { dashboardData, exportRows, filters } from './analytics.js';
import { database } from './db.js';
import { audit } from './demands.js';
import { HttpError } from './http.js';
import { requireAdmin } from './scope.js';

export const csvCell = (value: string) => '"' + (/^[\s\p{Cc}]*[=+\-@]/u.test(value) ? "'" : '') + value.replaceAll('"','""') + '"';
const xml = (s: string) => s.replace(/\p{Cc}/gu, c => ['\t','\n','\r'].includes(c) ? c : '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function sheet(rows: string[][]) {
  const entries = {
    '[Content_Types].xml': '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    '_rels/.rels': '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    'xl/workbook.xml': '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Demandas" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels': '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
    'xl/worksheets/sheet1.xml': '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' +
      rows.map((row,i) => '<row r="' + (i+1) + '">' + row.map((cell,j) => '<c r="' + String.fromCharCode(65+j) + (i+1) + '" t="inlineStr"><is><t xml:space="preserve">' + xml(cell) + '</t></is></c>').join('') + '</row>').join('') + '</sheetData></worksheet>',
  };
  return zipSync(Object.fromEntries(Object.entries(entries).map(([p,s]) => [p,strToU8(s)])));
}

const stamp = (value: string | null) => value ? new Intl.DateTimeFormat('pt-BR',{ timeZone:'America/Fortaleza',dateStyle:'short',timeStyle:'short' }).format(new Date(value)) : '—';
async function pdf(title: string, metadata: string[], records: string[][]) {
  const doc = await PDFDocument.create();
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  let page = doc.addPage([842,595]);
  let y = 548;
  const line = (label: string, size = 10, heading = false) => {
    if (y < 42) { page = doc.addPage([842,595]); y = 550; }
    const font = heading ? bold : regular;
    const clean = [...label].map(c => font.getCharacterSet().includes(c.codePointAt(0) ?? 0) && !/[\r\n\t]/.test(c) ? c : ' ').join('');
    let fit = clean;
    while (font.widthOfTextAtSize(fit,size) > 762) fit = fit.slice(0,-1);
    page.drawText(fit,{ x:40,y,size,font,color:rgb(0.08,0.16,0.28) });
    y -= size+8;
  };
  line(title,23,true);
  for (const row of metadata) line(row);
  y-=12;
  if (records.length) {
    line(records[0].join('  |  '),10,true);
    for (const row of records.slice(1)) line(row.join('  |  '));
  }
  return doc.save();
}

export async function report(url: URL,user: SessionUser,format: string,correlation: string) {
  requireAdmin(user);
  if (!['csv','xlsx','pdf'].includes(format)) throw new HttpError(404,'Formato indisponível.');
  const f = filters(url);
  const [{ total,rows },data] = await database().begin('isolation level repeatable read read only',
    async tx => Promise.all([exportRows(user,f,tx),dashboardData(user,f,tx)]));
  if (format === 'pdf' && rows.length > 1000) throw new HttpError(422,'Use CSV ou XLSX para exportar mais de mil registros.');
  const dataset = [['Protocolo','Campus','Categoria','Perfil','Tipo','Status','Prioridade','Registro','Prazo'],
    ...rows.map(r => [r.protocol ?? '',r.campus,r.category ?? '',labels.role[r.requester_role],labels.kind[r.kind],
      labels.status[r.status],labels.priority[r.priority],stamp(r.registered_at),stamp(r.deadline)])];
  const generated = stamp(new Date().toISOString());
  const period = (f.from ?? 'Início') + ' a ' + (f.to ?? 'data atual');
  const active = Object.entries(f).filter(([k,v])=>v!==undefined&&!['sort','page','from','to','q'].includes(k));
  const filterLine = active.map(([k,v])=>k+'='+v).join(', ') || 'nenhum';
  const metric = (value:number|null, suffix='') => value===null?'Sem dados':new Intl.NumberFormat('pt-BR',{maximumFractionDigits:2}).format(value)+suffix;
  const demo = user.institution.endsWith('-demo') ? [['Ambiente','Demonstração — dados sintéticos']] : [];
  const meta = [...demo,['Universidade',user.university],['Gerado em',generated],['Corte',stamp(data.generated_at)],['Período',period],['Filtros ativos',filterLine],
    ['Busca por assunto ou protocolo',f.q?'Aplicada':'Não aplicada'],['Registros',String(total)],['Abertas',String(data.open)],['Concluídas',String(data.completed)],['Atrasadas',String(data.overdue)],
    ['Resolução',metric(data.resolution_rate,'%')],['SLA',metric(data.sla_rate,'%')],['Primeira resposta',metric(data.mean_response_hours,' h')],
    ['Resolução média',metric(data.mean_resolution_hours,' h')],['Resolução mediana',metric(data.median_resolution_hours,' h')],
    ['Avaliações',String(data.satisfaction_count)],['Satisfação',metric(data.satisfaction,' / 5')],['Reabertura',metric(data.reopen_rate,'%')]];
  const headers = new Headers({
    'content-disposition': 'attachment; filename="univoz-demandas.'+format+'"',
    'content-type': { csv:'text/csv; charset=utf-8',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',pdf:'application/pdf' }[format]!,
    'cache-control':'private, no-store', 'x-content-type-options':'nosniff',
  });
  let payload: string | Uint8Array<ArrayBuffer>;
  if (format === 'pdf') {
    payload = new Uint8Array(await pdf('UniVoz · Relatório de demandas',[
      ...meta.map(r=>r.join(' · ')),
      'Abertas são demandas sem estado terminal. Atrasadas são abertas com prazo ultrapassado.',
    ],dataset.map(r=>r.slice(0,7))));
  } else if (format === 'xlsx') payload = new Uint8Array(sheet([...meta,[],...dataset]));
  else payload = '\ufeff' + [...meta,[],...dataset].map(r=>r.map(csvCell).join(';')).join('\r\n');
  await audit(database(),user,'report.'+format,user.university_id,correlation,null,{ total });
  return new Response(payload,{ headers });
}
