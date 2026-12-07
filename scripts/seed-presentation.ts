import { randomUUID } from 'node:crypto';
import { database } from '../server/db';
import { hashPassword } from '../server/auth';
import { localDate, shiftMonths } from '../src/calendar';
import { labels, type Status } from '../src/domain';
import { sites, presentationCatalog } from './presentation-catalog';

const slug = 'uepb-apresentacao-demo';
const limit = 864;
const hour = 3_600_000;
const day = 24 * hour;
const accountDomain = 'apresentacao.univoz.test';
const password = process.env.UNI_PRESENTATION_PASSWORD;
if (process.env.UNI_LOAD_PRESENTATION !== '1' || !password || password.length < 16 || password.length > 128) {
  throw new Error('Defina UNI_LOAD_PRESENTATION=1 e UNI_PRESENTATION_PASSWORD com 16 a 128 caracteres.');
}
if (process.env.NETLIFY) {
  throw new Error('Execute a carga de apresentação separadamente, em uma sessão administrativa.');
}

type History = { demand_id:string; actor_id:string; from_status:Status|null; to_status:Status; reason:string|null; occurred_at:Date };

function seededRandom(seed: number) {
  return (maximum: number) => {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return Math.floor(seed / 4294967296 * maximum);
  };
}

const next = seededRandom(20261207);
const choose = <T>(options: readonly T[]): T => options[next(options.length)];
const plus = (date: Date, hours: number) => new Date(date.getTime() + hours*hour);
const sql = database();

try {
  const result = await sql.begin(async tx => {
    await tx`SELECT pg_advisory_xact_lock(hashtext(${slug}))`;
    const [existing] = await tx`SELECT id FROM university WHERE slug=${slug}`;
    if (existing) return false;
    const [{now}] = await tx<{now:Date}[]>`SELECT now() AS now`;
    const firstDay = shiftMonths(localDate(now), -6);
    const start = new Date(firstDay + 'T03:00:00Z');
    const end = plus(now,-2);
    const university = { id:randomUUID(),slug,name:'Universidade Estadual da Paraíba' };
    await tx`INSERT INTO university ${tx(university)}`;

    const campusIDs = new Map(sites.map(site=>[site.code,randomUUID()]));
    const campuses = sites.map(site=>({id:campusIDs.get(site.code)!,university_id:university.id,name:site.name}));
    await tx`INSERT INTO campus ${tx(campuses)}`;
    const units = sites.flatMap(site=>site.centers.flatMap(([name,department,sector])=>{
      const common = {university_id:university.id,campus_id:campusIDs.get(site.code)!};
      const centerID=randomUUID(), departmentID=randomUUID();
      return [
        {...common,id:centerID,name,kind:'center',parent_id:null},
        {...common,id:departmentID,name:department,kind:'department',parent_id:centerID},
        {...common,id:randomUUID(),name:sector,kind:'sector',parent_id:departmentID},
      ];
    }));
    await tx`INSERT INTO unit ${tx(units)}`;

    const names = [
      ['Lia Campos','André Reis'],['Camila Melo','Daniel Santos'],['Rafaela Moura','Clara Dantas'],
      ['Paulo Ribeiro','Elisa Fernandes'],['Ana Vidal','João Nogueira'],['Julia Batista','Bruno Freitas'],
      ['Isabel Queiroz','Marcos Lira'],['Luiza Rocha','Nina Sousa'],['Leo Alves','Olivia Costa'],
    ];
    const password_hash = await hashPassword(password);
    const people = sites.map((site,index)=>{
      const common = {university_id:university.id,campus_id:campusIDs.get(site.code)!,password_hash};
      const actor = (role:'student'|'teacher'|'local_admin',key:string,name:string)=>({
        ...common,id:randomUUID(),role,email:key+'.'+site.code+'@'+accountDomain,name,
      });
      return {
        student: actor('student','estudante',names[index][0]),
        teacher: actor('teacher','docente',names[index][1]),
        staff: actor('local_admin','local','Atendimento · '+site.name.split(' — ').at(-1)),
      };
    });
    const central = {
      id:randomUUID(),university_id:university.id,campus_id:null,password_hash,role:'central_admin',
      email:'central@'+accountDomain,name:'Administração central',
    };
    await tx`INSERT INTO account ${tx([central,...people.flatMap(p=>[p.student,p.teacher,p.staff])])}`;

    const categories = presentationCatalog.map(entry=>({entry,id:randomUUID(),sub:randomUUID()}));
    const catalogRows = categories.flatMap(({entry,id,sub})=>[
      { university_id:university.id,id,name:entry.name,parent_id:null,sla_hours:entry.sla,
        questions:tx.json([{id:'referencia',label:'Qual é a referência do atendimento?',required:false}]) },
      { university_id:university.id,id:sub,name:entry.subcategory,parent_id:id,sla_hours:null,questions:tx.json([]) },
    ]);
    await tx`INSERT INTO category ${tx(catalogRows)}`;

    const roster = sites.flatMap((site,index)=>Array.from({length:site.weight},()=>index));
    const demands = [];
    const history: History[] = [];
    const messages = [];
    const ratingRequests = new Map<string,{score:number;comment:string;date:Date}>();
    const notifications = [];
    const audit = [];
    const sectorByCampus = new Map(campuses.map(c=>[c.id,units.filter(unit=>unit.campus_id===c.id&&unit.kind==='sector')]));
    for (let i=0;i<limit;i++) {
      const index = i < sites.length ? i : choose(roster);
      const {student,teacher,staff} = people[index];
      const requester = next(10) < 7 ? student : teacher;
      const { entry,id:categoryID,sub } = choose(categories);
      const scenario = choose(entry.cases);
      const unit = choose(sectorByCampus.get(requester.campus_id)!);
      const id = randomUUID();
      let registered = new Date(start.getTime() + (end.getTime()-start.getTime()) * i/(limit-1));
      const weekend = registered.getUTCDay() === 0 || registered.getUTCDay() === 6;
      if (weekend && next(5) < 3) registered = new Date(Math.min(end.getTime(),registered.getTime()+day*0.65));
      const deadline = plus(registered,entry.sla);
      let occurred = registered;
      let status:Status = 'received';
      const change = (to_status:Status,after:number,reason:string|null=null) => {
        const nextDate=plus(occurred,after);
        if (nextDate > now) return false;
        history.push({demand_id:id,actor_id:to_status==='reopened'?requester.id:staff.id,from_status:status,to_status,reason,occurred_at:nextDate});
        occurred=nextDate;
        status=to_status;
        return true;
      };
      history.push({demand_id:id,actor_id:requester.id,from_status:null,to_status:'received',reason:null,occurred_at:registered});
      const pathDraw = next(100);
      const aged = now.getTime() - registered.getTime() > 14 * day;
      const path = aged && pathDraw < 22 && next(5) < 4 ? 22 + next(78) : pathDraw;
      let closed = false;
      if (path >= 3 && change('triage',3+next(16))) {
        if (path < 6) change('cancelled',6+next(20),'Registro em duplicidade.');
        else if (path >= 9 && change('handling',5+next(17))) {
          messages.push({demand_id:id,author_id:staff.id,staff:true,internal:false,created_at:occurred,
            body:'Recebemos o relato e encaminhamos o atendimento para a unidade responsável.'});
          if (path < 15) change('waiting',12+next(32));
          else if (path < 19) change('forwarded',8+next(24),'Encaminhamento para a equipe responsável.');
          else if (path >= 22) {
            const remaining = Math.max(5,Math.floor((deadline.getTime()-occurred.getTime())/hour));
            const hours = next(100)<19 ? remaining + 8 + next(64) : 4 + next(remaining-4);
            closed = change('done',hours);
            if (closed) {
              messages.push({demand_id:id,author_id:staff.id,staff:true,internal:false,created_at:occurred,
                body:'O atendimento foi concluído. Você pode consultar os detalhes pelo protocolo.'});
              if (next(25)===0 && change('reopened',18+next(40),'A situação precisa de uma nova verificação.')) {
                closed = change('handling',9+next(20)) && change('done',17+next(58));
                if (closed) messages.push({demand_id:id,author_id:staff.id,staff:true,internal:false,created_at:occurred,
                  body:'A nova verificação foi concluída e o protocolo está disponível para consulta.'});
              }
            }
          }
        }
      }
      const ratingDate = plus(occurred,2+next(38));
      if (closed && ratingDate <= now && next(100)<64) {
        ratingRequests.set(id,{date:ratingDate,score:choose([2,3,4,4,4,5,5,5,5]),comment:choose(['','Retorno claro.','A equipe explicou os próximos passos.'])});
      }
      if (plus(now,-21*24)<occurred && status!=='received') {
        notifications.push({account_id:requester.id,demand_id:id,title:'Novo status: '+labels.status[status],created_at:occurred,read_at:next(3)===0?null:occurred});
      }
      if (i>limit-90 && status!=='received') {
        audit.push({university_id:university.id,actor_id:staff.id,action:'demand.treatment',entity_id:id,
          correlation_id:randomUUID(),created_at:occurred,next:tx.json({status})});
      }
      demands.push({
        id,protocol:'SIM-'+localDate(registered).slice(0,4)+'-'+String(i+1).padStart(5,'0'),
        university_id:university.id,campus_id:requester.campus_id,unit_id:unit.id,
        requester_id:requester.id,requester_role:requester.role,category_id:categoryID,subcategory_id:sub,
        assignee_id:status==='received'?null:staff.id,kind:scenario.kind,subject:scenario.subject,description:scenario.detail,
        location:scenario.location,status,priority:scenario.kind==='praise'?'low':next(9)===0?'high':'normal',
        registered_at:registered,created_at:registered,updated_at:occurred,deadline,
      });
    }
    await tx`INSERT INTO demand ${tx(demands)}`;
    const completions = await tx<{id:string;demand_id:string;to_status:Status;occurred_at:Date}[]>`
      INSERT INTO demand_history ${tx(history)} RETURNING id,demand_id,to_status,occurred_at`;
    const latestCycle = new Map(completions.filter(e=>e.to_status==='done').sort((a,b)=>a.occurred_at.getTime()-b.occurred_at.getTime()).map(e=>[e.demand_id,e.id]));
    const ratings = [...ratingRequests].map(([id,r])=>({demand_id:id,cycle_id:latestCycle.get(id)!,score:r.score,comment:r.comment,created_at:r.date}));
    await tx`INSERT INTO message ${tx(messages)}`;
    await tx`INSERT INTO rating ${tx(ratings)}`;
    await tx`INSERT INTO notification ${tx(notifications)}`;
    await tx`INSERT INTO audit_log ${tx(audit)}`;
    const announcements = [
      ['Horários de atendimento no período de matrícula','Consulte a secretaria do seu campus para confirmar os horários de atendimento durante a matrícula.'],
      ['Solicitação de certificados de extensão','Informe o nome da atividade e a data de participação para que a equipe possa localizar o registro.'],
      ['Organização dos espaços de estudo','Consulte a biblioteca do seu campus para conhecer os espaços disponíveis e os horários de menor movimento.'],
      ['Orientação sobre documentos acadêmicos','Pedidos de declaração e histórico podem ser acompanhados pelo protocolo registrado no UniVoz.'],
      ['Atendimento durante as avaliações','Confira os horários divulgados pela coordenação do seu curso antes de procurar atendimento presencial.'],
    ].map(([title,body],i)=>({university_id:university.id,title,body,created_at:plus(now,-(5+i*24)*24)}));
    await tx`INSERT INTO announcement ${tx(announcements)}`;
    return { from:firstDay,to:localDate(now),campuses:campuses.length,units:units.length,demands:demands.length,accounts:people.length*3+1,ratings:ratings.length };
  });
  if (result) {
    console.log('Ambiente de apresentação criado:',JSON.stringify(result));
    console.log('Instituição:',slug);
    console.log('Administração central:', 'central@'+accountDomain);
    console.log('Campus I:', ['estudante','docente','local'].map(profile=>profile+'.cg@'+accountDomain).join(', '));
  } else {
    console.log('O ambiente '+slug+' já existe. Nenhum registro ou acesso foi alterado.');
  }
} finally {
  await sql.end();
}
