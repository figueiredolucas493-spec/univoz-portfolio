import type { Kind } from '../src/domain';

// Campi e centros identificados nos endereços, cursos e no PDI da UEPB.
// Os setores de atendimento abaixo são configurações do cenário de apresentação.
export const sites = [
  { code: 'cg', name: 'Campus I — Campina Grande', weight: 30, centers: [
    ['Centro de Ciências e Tecnologia', 'Departamento de Computação', 'Apoio aos laboratórios de informática'],
    ['Centro de Ciências Biológicas e da Saúde', 'Departamento de Enfermagem', 'Apoio a atividades práticas'],
    ['Centro de Ciências Sociais Aplicadas', 'Departamento de Serviço Social', 'Atendimento acadêmico'],
    ['Centro de Ciências Jurídicas', 'Departamento de Direito', 'Apoio às atividades de extensão'],
    ['Centro de Educação', 'Departamento de Educação', 'Atendimento às licenciaturas'],
    ['Faculdade de Linguística, Letras e Artes', 'Apoio aos cursos de Letras', 'Atendimento a estudantes'],
  ] },
  { code: 'ls', name: 'Campus II — Lagoa Seca', weight: 8, centers: [
    ['Centro de Ciências Agrárias e Ambientais', 'Departamento de Ciências Agrárias e Ambientais', 'Apoio às práticas de Agroecologia'],
  ] },
  { code: 'gb', name: 'Campus III — Guarabira', weight: 15, centers: [
    ['Centro de Humanidades', 'Departamento de Educação', 'Atendimento às licenciaturas'],
  ] },
  { code: 'cr', name: 'Campus IV — Catolé do Rocha', weight: 8, centers: [
    ['Centro de Ciências Humanas e Agrárias', 'Departamento de Agrárias e Exatas', 'Apoio a atividades de campo'],
  ] },
  { code: 'jp', name: 'Campus V — João Pessoa', weight: 12, centers: [
    ['Centro de Ciências Biológicas e Sociais Aplicadas', 'Apoio aos cursos e laboratórios', 'Atendimento acadêmico'],
  ] },
  { code: 'mo', name: 'Campus VI — Monteiro', weight: 8, centers: [
    ['Centro de Ciências Humanas e Exatas', 'Apoio às licenciaturas e aos bacharelados', 'Atendimento acadêmico'],
  ] },
  { code: 'pt', name: 'Campus VII — Patos', weight: 9, centers: [
    ['Centro de Ciências Exatas e Sociais Aplicadas', 'Apoio aos cursos de Ciências Exatas', 'Apoio aos laboratórios de informática'],
  ] },
  { code: 'ar', name: 'Campus VIII — Araruna', weight: 8, centers: [
    ['Centro de Ciências, Tecnologia e Saúde', 'Apoio aos cursos de Tecnologia e Saúde', 'Apoio a atividades práticas'],
  ] },
  { code: 'so', name: 'Unidade Acadêmica de Sousa', weight: 2, centers: [
    ['Atendimento da Unidade Acadêmica', 'Apoio ao ensino', 'Atendimento a estudantes'],
  ] },
] as const;

interface Scenario {
  kind: Kind;
  subject: string;
  detail: string;
  location: string;
}
interface CatalogEntry {
  name: string;
  subcategory: string;
  sla: number;
  cases: readonly Scenario[];
}

export const presentationCatalog: readonly CatalogEntry[] = [
  { name:'Vida acadêmica',subcategory:'Matrícula e documentação',sla:120,cases:[
    {kind:'request',subject:'Declaração de vínculo para estágio',detail:'Preciso da declaração de vínculo com o semestre vigente para concluir a assinatura do termo de estágio.',location:'Secretaria acadêmica'},
    {kind:'complaint',subject:'Turma não aparece no diário eletrônico',detail:'A turma consta no comprovante de matrícula, mas não aparece na lista de disciplinas do portal.',location:'Portal acadêmico'},
    {kind:'request',subject:'Orientação sobre aproveitamento de estudos',detail:'Gostaria de confirmar quais documentos devo reunir para solicitar o aproveitamento de uma disciplina.',location:'Coordenação do curso'},
    {kind:'request',subject:'Segunda via de histórico escolar',detail:'O documento emitido pelo portal não apresenta a atualização mais recente. Preciso da segunda via atualizada.',location:'Secretaria acadêmica'},
  ] },
  { name:'Infraestrutura',subcategory:'Manutenção e espaços',sla:72,cases:[
    {kind:'complaint',subject:'Lâmpadas apagadas na sala de aula',detail:'Duas luminárias próximas ao quadro falharam durante a aula. A sala fica com pouca luz no turno da noite.',location:'Bloco de salas'},
    {kind:'request',subject:'Reparo em projetor de sala',detail:'O projetor perde o sinal com frequência durante a apresentação. Peço uma verificação da entrada de vídeo.',location:'Sala de aula'},
    {kind:'complaint',subject:'Bebedouro sem refrigeração',detail:'A água do bebedouro do corredor permanece quente desde o início da semana, inclusive nos horários de menor uso.',location:'Corredor principal'},
    {kind:'suggestion',subject:'Instalação de tomadas na área de estudo',detail:'Sugiro disponibilizar tomadas próximas às mesas que são usadas por estudantes no intervalo das aulas.',location:'Área de convivência'},
  ] },
  { name:'Tecnologia',subcategory:'Rede e sistemas',sla:48,cases:[
    {kind:'complaint',subject:'Queda do Wi-Fi no turno da tarde',detail:'A rede cai após a conexão e não permite enviar arquivos. O problema foi observado em mais de um dispositivo.',location:'Bloco de laboratórios'},
    {kind:'request',subject:'Redefinição de acesso ao e-mail institucional',detail:'Perdi acesso depois da troca de aparelho e preciso confirmar os passos para recuperar a conta institucional.',location:'Atendimento de TI'},
    {kind:'suggestion',subject:'Aviso prévio para manutenção do sistema',detail:'Seria útil exibir a janela de manutenção no portal acadêmico antes de interromper o acesso aos formulários.',location:'Portal acadêmico'},
  ] },
  { name:'Bibliotecas',subcategory:'Acervo e salas de estudo',sla:72,cases:[
    {kind:'request',subject:'Consulta sobre renovação de empréstimo',detail:'A renovação de um exemplar não aparece no catálogo. Solicito que confirmem a disponibilidade e o novo prazo.',location:'Biblioteca'},
    {kind:'suggestion',subject:'Ampliação do horário na semana de provas',detail:'Sugiro abrir a sala de estudos um pouco mais cedo nos dias de prova, quando há maior procura pelo espaço.',location:'Biblioteca'},
    {kind:'praise',subject:'Atendimento na busca por referência bibliográfica',detail:'A equipe localizou a edição solicitada e explicou como consultar outros exemplares no catálogo da rede.',location:'Balcão da biblioteca'},
  ] },
  { name:'Acessibilidade',subcategory:'Circulação e comunicação',sla:48,cases:[
    {kind:'complaint',subject:'Rampa de entrada com passagem obstruída',detail:'Há materiais armazenados na passagem da rampa. A circulação fica limitada no início do turno.',location:'Acesso ao bloco'},
    {kind:'request',subject:'Versão acessível de formulário acadêmico',detail:'Solicito uma versão do formulário com os campos identificados e compatível com leitor de tela.',location:'Portal acadêmico'},
    {kind:'suggestion',subject:'Sinalização das rotas acessíveis',detail:'Sugiro identificar com placas o trajeto que liga a entrada principal às salas e à biblioteca.',location:'Entrada principal'},
  ] },
  { name:'Assistência estudantil',subcategory:'Auxílios e serviços',sla:120,cases:[
    {kind:'request',subject:'Orientação sobre documentação de auxílio',detail:'Gostaria de confirmar quais comprovantes podem ser usados para atualizar a inscrição no programa de apoio.',location:'Apoio estudantil'},
    {kind:'complaint',subject:'Protocolo de inscrição sem confirmação',detail:'O portal registrou o envio do formulário, mas a confirmação ainda não consta na área do estudante.',location:'Portal de serviços'},
    {kind:'praise',subject:'Orientação durante a inscrição em programa de apoio',detail:'O atendimento esclareceu as etapas da solicitação e explicou como corrigir a documentação incompleta.',location:'Apoio estudantil'},
  ] },
  { name:'Pesquisa e extensão',subcategory:'Atividades e eventos',sla:96,cases:[
    {kind:'request',subject:'Emissão de certificado de atividade de extensão',detail:'Participei da atividade e preciso confirmar a previsão de emissão do certificado para registro acadêmico.',location:'Coordenação de extensão'},
    {kind:'request',subject:'Reserva de laboratório para atividade orientada',detail:'Solicito verificar a disponibilidade do laboratório para uma sessão de demonstração em dois horários possíveis.',location:'Apoio aos laboratórios'},
    {kind:'praise',subject:'Organização da oficina de extensão',detail:'As instruções foram enviadas com antecedência e a equipe prestou apoio durante a atividade.',location:'Coordenação de extensão'},
  ] },
  { name:'Serviços do campus',subcategory:'Atendimento e sinalização',sla:96,cases:[
    {kind:'suggestion',subject:'Atualização dos horários de atendimento',detail:'Sugiro divulgar em um único lugar os horários de funcionamento dos setores com atendimento presencial.',location:'Recepção'},
    {kind:'complaint',subject:'Sala de atendimento temporário sem sinalização',detail:'A sala mudou de local. Os avisos na entrada ainda indicam a localização anterior.',location:'Recepção'},
    {kind:'praise',subject:'Apoio no primeiro atendimento no campus',detail:'A equipe orientou o caminho até a unidade e indicou o horário em que o atendimento estaria disponível.',location:'Recepção'},
  ] },
];
