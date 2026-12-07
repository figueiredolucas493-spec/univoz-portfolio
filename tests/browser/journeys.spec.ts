import { randomUUID } from 'node:crypto';
import { expect,test,type Page } from '@playwright/test';

async function signIn(page:Page,label:string) {
  await page.goto('/');
  await page.getByRole('button',{name:label,exact:true}).click();
  await expect(page.getByText('Ambiente de demonstração · Dados sintéticos')).toBeVisible();
}
const screenshot = (page:Page,name:string) => page.screenshot({ path:'docs/screenshots/'+name+'.png',animations:'disabled',fullPage:true });
async function logout(page:Page) {
  await page.getByRole('button',{name:'Sair',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Acesse sua conta'})).toBeVisible();
}

test('estudante registra, administração atende e estudante avalia',async ({page})=>{
  const errors: string[]=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.goto('/');
  await expect(page.getByRole('heading',{name:'Acesse sua conta'})).toBeVisible();
  await expect(page.getByRole('button',{name:'Estudante',exact:true})).toBeVisible();
  await screenshot(page,'01-acesso');
  await signIn(page,'Estudante');
  await expect(page.getByRole('heading',{name:'Olá, Ana!'})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Demandas recentes'})).toBeVisible();
  await expect(page.getByRole('link',{name:'Ver todas'})).toBeVisible();
  await screenshot(page,'02-painel-estudante');
  await page.getByRole('link',{name:'Nova demanda',exact:true}).last().click();
  const title='Playwright '+randomUUID().slice(0,8);
  await page.getByRole('combobox',{name:'Categoria *',exact:true}).selectOption({label:'Infraestrutura'});
  await page.getByLabel('Assunto *',{exact:true}).fill(title);
  await page.getByLabel('Descrição detalhada *',{exact:false}).fill('Teste sintético da jornada de registro pelo navegador.');
  await page.getByLabel('Em qual ambiente ocorreu o problema?').fill('Bloco C');
  await page.getByLabel('Local',{exact:true}).fill('Bloco C');
  await screenshot(page,'03-nova-demanda');
  await page.getByRole('button',{name:'Revisar demanda'}).click();
  await expect(page.getByRole('heading',{name:'Revise antes de enviar'})).toBeVisible();
  await page.getByRole('button',{name:'Enviar demanda'}).click();
  await expect(page.getByRole('heading',{name:'Demanda registrada'})).toBeVisible();
  const protocol=await page.locator('.protocol strong').textContent();
  expect(protocol).toMatch(/^UV-\d{4}-\d+$/);
  await page.getByRole('link',{name:'Acompanhar demanda'}).click();
  await expect(page.getByRole('heading',{name:title})).toBeVisible();
  const path=new URL(page.url()).pathname;
  await screenshot(page,'04-detalhe');
  await logout(page);
  await signIn(page,'Admin local');
  await page.getByRole('link',{name:'Gestão de demandas',exact:true}).click();
  await page.getByPlaceholder('Assunto ou protocolo').fill(protocol!);
  await page.getByRole('link',{name:title,exact:true}).click();
  await expect(page.getByRole('heading',{name:'Atendimento',exact:true})).toBeVisible();
  await page.getByRole('combobox',{name:'Status',exact:true}).selectOption('triage');
  await page.getByRole('combobox',{name:'Prioridade',exact:true}).selectOption('high');
  await page.getByRole('combobox',{name:'Responsável',exact:true}).selectOption({label:'Camila Duarte'});
  await page.getByLabel('Nota interna').fill('Nota operacional sintética.');
  await page.getByRole('button',{name:'Salvar atualização'}).click();
  await expect(page.locator('.detail-summary').getByText('Em triagem',{exact:true})).toBeVisible();
  await page.getByRole('combobox',{name:'Status',exact:true}).selectOption('handling');
  await page.getByLabel('Resposta ao solicitante').fill('Estamos verificando o relato.');
  await page.getByRole('button',{name:'Salvar atualização'}).click();
  await expect(page.locator('.detail-summary').getByText('Em atendimento',{exact:true})).toBeVisible();
  await page.getByRole('combobox',{name:'Status',exact:true}).selectOption('done');
  await page.getByLabel('Resposta ao solicitante').fill('O atendimento foi concluído.');
  await page.getByRole('button',{name:'Salvar atualização'}).click();
  await expect(page.locator('.detail-summary').getByText('Concluída',{exact:true})).toBeVisible();
  await screenshot(page,'05-atendimento');
  await logout(page);
  await signIn(page,'Estudante');
  await page.goto(path);
  await expect(page.getByText('O atendimento foi concluído.',{exact:true})).toBeVisible();
  await expect(page.getByText('Nota operacional sintética.',{exact:true})).toHaveCount(0);
  await page.getByRole('radio',{name:'5',exact:true}).check();
  await page.getByRole('button',{name:'Enviar avaliação'}).click();
  await expect(page.getByText('Você avaliou o atendimento com 5 de 5.')).toBeVisible();
  await page.getByRole('link',{name:'Notificações',exact:false}).first().click();
  await expect(page.getByRole('heading',{name:'Notificações'})).toBeVisible();
  await page.getByRole('button',{name:'Marcar todas como lidas'}).click();
  await expect(page.getByRole('button',{name:'Marcar todas como lidas'})).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('docente retoma rascunho, vincula unidade e confirma solicitação',async ({page})=>{
  await signIn(page,'Docente');
  await expect(page.getByRole('heading',{name:'Olá, Rafael!'})).toBeVisible();
  await screenshot(page,'06-painel-docente');
  await page.getByRole('link',{name:'Nova solicitação',exact:true}).last().click();
  await page.getByRole('combobox',{name:'Categoria *',exact:true}).selectOption({label:'Laboratórios'});
  await page.getByRole('combobox',{name:'Departamento, laboratório ou setor',exact:true}).selectOption({label:'Laboratório de Informática'});
  const title='Solicitação docente '+randomUUID().slice(0,8);
  await page.getByLabel('Assunto *').fill(title);
  await page.getByLabel('Descrição detalhada').fill('Solicitação de teste para atividade acadêmica.');
  await page.getByRole('button',{name:'Salvar rascunho'}).click();
  await expect(page.getByText('Rascunho salvo.',{exact:false})).toBeVisible();
  await page.getByRole('link',{name:'Voltar às demandas'}).click();
  await page.getByRole('link',{name:title,exact:true}).click();
  await expect(page.getByLabel('Assunto *')).toHaveValue(title);
  await page.getByRole('button',{name:'Revisar demanda'}).click();
  await page.getByRole('button',{name:'Enviar demanda'}).click();
  await page.getByRole('link',{name:'Acompanhar demanda'}).click();
  await expect(page.getByText('Laboratório de Informática',{exact:true})).toBeVisible();
  await page.getByRole('link',{name:'Comunicados',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Comunicados institucionais'})).toBeVisible();
  await page.goto('/administracao');
  await expect(page.getByRole('heading',{name:'Acesso não autorizado'})).toBeVisible();
});

test('administração central navega, administra, exporta e adapta o layout',async ({page})=>{
  await signIn(page,'Admin central');
  await expect(page.getByRole('heading',{name:'Evolução das demandas'})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Demandas por categoria'})).toBeVisible();
  await screenshot(page,'07-dashboard-administrativo');
  await page.getByRole('link',{name:'Gestão de demandas',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Gestão de demandas'})).toBeVisible();
  await expect(page.locator('.demands-table .row-title').first()).toBeVisible();
  await screenshot(page,'08-gestao-demandas');
  await page.getByRole('button',{name:'Quadro',exact:true}).click();
  await expect(page.locator('.kanban a').first()).toBeVisible();
  await page.getByRole('link',{name:'Relatórios',exact:true}).click();
  await page.getByText('Exportar relatório',{exact:true}).click();
  const [file]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'CSV',exact:true}).click()]);
  expect(file.suggestedFilename()).toBe('univoz-demandas.csv');
  await page.getByRole('link',{name:'Administração',exact:true}).click();
  for (const name of ['Campi','Unidades','Categorias e prazos','Usuários e perfis']) {
    await page.getByRole('button',{name,exact:true}).click();
    await expect(page.getByRole('heading',{name,exact:true})).toBeVisible();
  }
  await page.getByRole('button',{name:'Campi',exact:true}).click();
  await page.getByRole('button',{name:'Novo registro'}).click();
  const campus='Campus teste '+randomUUID().slice(0,8);
  await page.getByLabel('Nome',{exact:true}).fill(campus);
  await page.getByRole('button',{name:'Salvar',exact:true}).click();
  await expect(page.getByText(campus,{exact:true})).toBeVisible();
  await page.getByRole('link',{name:'Auditoria',exact:true}).click();
  await expect(page.getByText('campus.create',{exact:true}).first()).toBeVisible();
  await page.getByRole('link',{name:'Central de ajuda',exact:true}).click();
  await page.getByText('Como registrar uma demanda?',{exact:true}).click();
  await expect(page.getByText('Abra Nova demanda ou Nova solicitação',{exact:false})).toBeVisible();
  await page.goto('/perfil');
  await expect(page.getByRole('heading',{name:'Meu perfil'})).toBeVisible();
  await page.goto('/demandas');
  await expect(page.locator('.demands-table .row-title').first()).toBeVisible();
  for (const width of [360,390,768,1024,1280,1440,1920]) {
    await page.setViewportSize({width,height:900});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await page.setViewportSize({width:390,height:844});
  await screenshot(page,'09-gestao-mobile');
  await page.getByRole('button',{name:'Abrir menu'}).click();
  await expect(page.getByRole('navigation',{name:'Navegação principal'})).toBeVisible();
  await page.getByRole('button',{name:'Fechar menu',exact:true}).click();
  await expect(page.getByRole('navigation',{name:'Navegação principal'})).toBeHidden();
});

test('interrupção da API durante envio preserva o formulário e permite tentar de novo',async ({page})=>{
  await signIn(page,'Estudante');
  await page.getByRole('link',{name:'Nova demanda',exact:true}).last().click();
  await page.getByRole('combobox',{name:'Categoria *',exact:true}).selectOption({label:'Biblioteca'});
  const subject='Retentativa '+randomUUID().slice(0,8);
  await page.getByLabel('Assunto *').fill(subject);
  await page.getByLabel('Descrição detalhada').fill('Registro de teste para recuperação de conexão.');
  await page.getByRole('button',{name:'Revisar demanda'}).click();
  await page.route('**/api/demands',route=>route.abort());
  await page.getByRole('button',{name:'Enviar demanda'}).click();
  await expect(page.getByRole('alert')).toContainText('Verifique sua conexão');
  await expect(page.getByText(subject,{exact:true})).toBeVisible();
  await page.unroute('**/api/demands');
  await page.getByRole('button',{name:'Enviar demanda'}).click();
  await expect(page.getByRole('heading',{name:'Demanda registrada'})).toBeVisible();
});

test('perda da sessão solicita novo acesso na próxima consulta',async ({page,context})=>{
  const notices=page.waitForResponse(response=>response.url().endsWith('/api/notifications')&&response.ok());
  await signIn(page,'Estudante');
  await notices;
  await expect(page.locator('.stats')).toBeVisible();
  await expect(page.locator('.row-title').first()).toBeVisible();
  await context.clearCookies();
  await page.getByRole('link',{name:'Minhas demandas',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Acesse sua conta'})).toBeVisible();
  await expect(page.getByRole('alert')).toContainText('Sua sessão expirou');
});
