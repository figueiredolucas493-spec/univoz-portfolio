import { database } from '../server/db';
import { hashPassword } from '../server/auth';
import { fixturesEnabled } from '../server/http';

if (!fixturesEnabled() || !['127.0.0.1','localhost'].includes(new URL(process.env.DATABASE_URL ?? '').hostname)) {
  throw new Error('Dados de demonstração exigem aplicação e banco locais com ALLOW_LOCAL_FIXTURES=1.');
}
const sql = database();
try {
  const password = await hashPassword('UniVoz.Demo.2026');
  await sql.begin(async (tx) => {
    await tx`SELECT pg_advisory_xact_lock(114247)`;
    const [done] = await tx`SELECT 1 FROM university WHERE slug='uepb-demo'`;
    if (done) return;
    const [uni] = await tx`INSERT INTO university (slug,name) VALUES ('uepb-demo','UEPB · Ambiente de demonstração') RETURNING id`;
    const [other] = await tx`INSERT INTO university (slug,name) VALUES ('outra-demo','Universidade Exemplo · Demonstração') RETURNING id`;
    const [cg,gu,lago,foreign] = await tx`INSERT INTO campus (university_id,name) VALUES
      (${uni.id},'Campus I · Campina Grande'),(${uni.id},'Campus III · Guarabira'),(${uni.id},'Campus II · Lagoa Seca'),
      (${other.id},'Campus Sede') RETURNING id`;
    const [center] = await tx`INSERT INTO unit (university_id,campus_id,kind,name) VALUES
      (${uni.id},${cg.id},'center','Centro de Ciências e Tecnologia') RETURNING id`;
    const [department] = await tx`INSERT INTO unit (university_id,campus_id,kind,name,parent_id) VALUES
      (${uni.id},${cg.id},'department','Departamento de Computação',${center.id}) RETURNING id`;
    await tx`INSERT INTO unit (university_id,campus_id,kind,name,parent_id) VALUES
      (${uni.id},${cg.id},'sector','Laboratório de Informática',${department.id})`;
    const [student,teacher,local,central,secondStudent,secondAdmin,otherStudent,otherAdmin,thirdStudent] = await tx`
      INSERT INTO account (university_id,campus_id,email,registration,name,role,password_hash) VALUES
      (${uni.id},${cg.id},'estudante@demo.univoz.test','2026001','Ana Ribeiro','student',${password}),
      (${uni.id},${cg.id},'docente@demo.univoz.test','2026002','Rafael Martins','teacher',${password}),
      (${uni.id},${cg.id},'local@demo.univoz.test','2026003','Camila Duarte','local_admin',${password}),
      (${uni.id},NULL,'central@demo.univoz.test','2026004','Marina Costa','central_admin',${password}),
      (${uni.id},${gu.id},'outro-campus@demo.univoz.test','2026005','Júlia Santana','student',${password}),
      (${uni.id},${gu.id},'local-guarabira@demo.univoz.test','2026006','Pedro Lima','local_admin',${password}),
      (${other.id},${foreign.id},'estudante@demo.univoz.test','2026001','Bianca Prado','student',${password}),
      (${other.id},NULL,'central@demo.univoz.test','2026004','André Silva','central_admin',${password}),
      (${uni.id},${lago.id},'lagoa-seca@demo.univoz.test','2026007','Laura Melo','student',${password})
      RETURNING id,name,campus_id,role,university_id`;
    const catalog = [
      ['Infraestrutura',72,[{ id:'local',label:'Em qual ambiente ocorreu o problema?',required:true }]],
      ['Tecnologia e sistemas',48,[{ id:'sistema',label:'Qual sistema ou equipamento foi afetado?',required:true }]],
      ['Serviços acadêmicos',120,[{ id:'servico',label:'Qual serviço acadêmico você procurou?',required:false }]],
      ['Assistência estudantil',120,[{ id:'programa',label:'A qual programa o registro está relacionado?',required:false }]],
      ['Biblioteca',72,[{ id:'item',label:'O relato se refere a qual serviço da biblioteca?',required:false }]],
      ['Laboratórios',96,[{ id:'atividade',label:'Qual atividade de ensino ou pesquisa depende do atendimento?',required:false }]],
    ] as const;
    const categories: string[] = [];
    for (const [name,sla,questions] of catalog) {
      const [category] = await tx`INSERT INTO category (university_id,name,sla_hours,questions)
        VALUES (${uni.id},${name},${sla},${tx.json(questions)}) RETURNING id`;
      categories.push(category.id);
    }
    await tx`INSERT INTO category (university_id,parent_id,name) VALUES
      (${uni.id},${categories[0]},'Manutenção de ambientes'),(${uni.id},${categories[1]},'Acesso aos sistemas')`;
    const [otherCategory] = await tx`INSERT INTO category (university_id,name,sla_hours) VALUES (${other.id},'Infraestrutura',48) RETURNING id`;
    await tx`INSERT INTO announcement (university_id,title,body) VALUES
      (${uni.id},'Horários de atendimento neste semestre','Confira com a coordenação do seu campus os horários de atendimento dos setores acadêmicos.'),
      (${uni.id},'Atualize seus dados de contato','Mantenha seu e-mail institucional atualizado com a secretaria da sua unidade para receber comunicados.')`;
    const subjects = [
      'Manutenção do Wi-Fi no Bloco C','Iluminação na biblioteca central','Solicitação de histórico acadêmico',
      'Ajuste no cadastro do auxílio estudantil','Reserva de sala de estudos','Projetor do laboratório de informática',
      'Acessibilidade na entrada do bloco','Acesso à plataforma acadêmica','Atualização de dados de matrícula',
      'Restaurante universitário','Acervo digital da biblioteca','Equipamento para aula prática',
    ];
    const endStates = ['handling','done','received','triage','done','done','waiting','done','done','triage','done','done'];
    await tx`SET LOCAL TIME ZONE 'UTC'`;
    for (let i=0;i<45;i++) {
      const lead = i<6 ? student : i<12 ? teacher : [student,teacher,secondStudent,thirdStudent][i%4];
      const agent = lead.id===secondStudent.id ? secondAdmin : local;
      const idx = i%subjects.length;
      const age = 1 + Math.floor(i*0.57);
      const state = endStates[idx];
      const subject = subjects[idx];
      const [d] = await tx`INSERT INTO demand (university_id,campus_id,unit_id,requester_id,requester_role,category_id,kind,
        subject,description,location,status,priority,deadline,created_at,registered_at,updated_at,protocol,assignee_id)
        VALUES (${uni.id},${lead.campus_id},${lead.role==='teacher'?department.id:null},${lead.id},${lead.role},${categories[idx%6]},
          ${idx%3===0?'complaint':'request'},${subject},${'Registro sintético sobre '+subject.toLowerCase()+'. A situação foi descrita para avaliação pela equipe responsável.'},
          ${lead.id===secondStudent.id?'Bloco acadêmico':'Prédio principal'},${state},
          ${idx%5===0?'high':idx%7===0?'low':'normal'},now()+make_interval(days=>${5-age}::integer),
          now()-make_interval(days=>${age}::integer),now()-make_interval(days=>${age}::integer),now()-make_interval(hours=>${i+2}::integer),
          'UV-'||to_char(now(),'YYYY')||'-'|| nextval('demand_protocol_seq')::text,
          ${state==='received'?null:lead.id===thirdStudent.id?central.id:agent.id}) RETURNING id,registered_at`;
      const states = state==='received' ? ['received'] : state==='triage' ? ['received','triage'] :
        state==='handling' ? ['received','triage','handling'] : ['received','triage','handling',state];
      let cycle: string | undefined;
      for (const [j,next] of states.entries()) {
        const [event] = await tx`INSERT INTO demand_history (demand_id,actor_id,from_status,to_status,occurred_at) VALUES
          (${d.id},${j===0?lead.id:agent.id},${states[j-1]??null},${next},${d.registered_at}::timestamptz+make_interval(hours=>${j*3}::integer))
          RETURNING id`;
        cycle = event.id;
      }
      if (states.length > 2) await tx`INSERT INTO message (demand_id,author_id,body,staff,created_at) VALUES
        (${d.id},${agent.id},'A equipe analisou as informações deste registro de demonstração.',true,${d.registered_at}::timestamptz+interval '4 hours')`;
      if (state==='done' && i%4!==0) await tx`INSERT INTO rating (demand_id,cycle_id,score,created_at) VALUES
        (${d.id},${cycle!},${i%3===0?4:5},${d.registered_at}::timestamptz+interval '19 hours')`;
      if (i<3) await tx`INSERT INTO notification (account_id,demand_id,title) VALUES
        (${lead.id},${d.id},'Acompanhamento da sua demanda'),(${central.id},${d.id},'Nova atividade em demanda')`;
    }
    const [isolated] = await tx`INSERT INTO demand (university_id,campus_id,requester_id,requester_role,category_id,kind,subject,description,status,registered_at,protocol)
      VALUES (${other.id},${foreign.id},${otherStudent.id},'student',${otherCategory.id},'complaint','Demanda de outra instituição',
      'Registro sintético para verificar a separação entre instituições.','received',now()-interval '1 day',
      'UV-'||to_char(now(),'YYYY')||'-'||nextval('demand_protocol_seq')::text) RETURNING id,registered_at`;
    await tx`INSERT INTO demand_history (demand_id,actor_id,to_status,occurred_at)
      VALUES (${isolated.id},${otherStudent.id},'received',${isolated.registered_at})`;
    await tx`INSERT INTO notification (account_id,demand_id,title) VALUES (${otherAdmin.id},${isolated.id},'Nova demanda recebida')`;
  });
  console.log('Base local de demonstração disponível.');
} finally { await sql.end(); }
