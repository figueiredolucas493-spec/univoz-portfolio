import AxeBuilder from '@axe-core/playwright';
import { expect,test,type Page } from '@playwright/test';
import { captureEvidence } from './evidence';

const expectTheme = (page: Page, theme: 'light'|'dark') =>
  expect(page.locator('html')).toHaveAttribute('data-theme',theme);

async function expectAccessible(page: Page) {
  const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze();
  expect(result.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)}))).toEqual([]);
}

function relativeLuminance(rgb: string) {
  const channels = rgb.match(/[\d.]+/g)!.slice(0, 3).map(value => {
    const channel = Number(value) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

async function containedText(page: Page) {
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  expect(await page.locator('h1').evaluate(node=>node.scrollWidth<=node.clientWidth+1)).toBe(true);
}

test('preferência de tema persiste do acesso ao perfil e seletor funciona pelo teclado',async ({page})=>{
  await page.emulateMedia({colorScheme:'dark'});
  await page.goto('/');
  await expect(page.getByRole('heading',{name:'Acesse sua conta'})).toBeVisible();
  await expectTheme(page,'dark');
  await expectAccessible(page);
  await page.getByRole('button',{name:'Ativar tema claro'}).click();
  await expectTheme(page,'light');
  await page.reload();
  await expectTheme(page,'light');
  await page.getByRole('button',{name:'Estudante',exact:true}).click();
  await page.getByRole('link',{name:'Meu perfil'}).click();
  await expect(page.getByRole('heading',{name:'Aparência'})).toBeVisible();
  await page.getByRole('radio',{name:'Escuro'}).check();
  await expectTheme(page,'dark');
  await page.getByRole('link',{name:'Nova demanda',exact:true}).click();
  const type=page.getByRole('combobox',{name:'Tipo de manifestação *',exact:true});
  await expect(type).toHaveValue('complaint');
  await type.focus();
  const customizable = await page.evaluate(()=>CSS.supports('appearance','base-select') && CSS.supports('selector(select::picker(select))'));
  if (customizable) {
    await type.press('Space');
    await expect(page.locator('select:open')).toHaveCount(1);
    await expect(page.getByRole('option',{name:'Solicitação',exact:true})).toBeVisible();
    await captureEvidence(page,'10-seletor-escuro',{ fullPage:false });
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
  } else await type.press('ArrowDown');
  await expect(type).toHaveValue('request');
  await page.setViewportSize({width:360,height:760});
  await containedText(page);
  await expectAccessible(page);
  await captureEvidence(page,'11-formulario-escuro-mobile');
  await page.getByRole('button',{name:'Ativar tema claro'}).click();
  await expectTheme(page,'light');
  await expect(type).toHaveValue('request');
});

test('alinhamento das telas de gestão em ambos os temas',async ({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Admin central',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Visão geral'})).toBeVisible();
  const pages = [
    ['/','Visão geral'],
    ['/demandas','Gestão de demandas'],
    ['/relatorios','Relatórios institucionais'],
    ['/comunicados','Comunicados institucionais'],
    ['/notificacoes','Notificações'],
    ['/administracao','Administração institucional'],
    ['/auditoria','Auditoria'],
    ['/perfil','Meu perfil'],
    ['/ajuda','Central de ajuda'],
  ];
  for (const theme of ['light','dark'] as const) {
    const current = await page.locator('html').getAttribute('data-theme');
    if (current!==theme) await page.getByRole('button',{name:theme==='dark'?'Ativar tema escuro':'Ativar tema claro'}).click();
    for (const [path,title] of pages) {
      await page.goto(path);
      await expect(page.getByRole('heading',{name:title,exact:true})).toBeVisible();
      await expectTheme(page,theme);
      for (const width of [360,768,1280,1440]) {
        await page.setViewportSize({width,height:940});
        await containedText(page);
      }
    }
  }
});

test('painel de apresentação abre os seis meses e filtra os oito campi e Sousa',async ({page})=>{
  const password=process.env.UNI_PRESENTATION_PASSWORD;
  test.skip(!password,'Execute o seed de apresentação e carregue UNI_PRESENTATION_PASSWORD para validar este tenant.');
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' });
  await page.goto('/');
  const passwordField = page.getByLabel('Senha', { exact: true });
  for (const [label, identifier] of [
    ['Estudante', 'estudante.cg'],
    ['Docente', 'docente.cg'],
    ['Admin local', 'local.cg'],
    ['Admin central', 'central'],
  ]) {
    await page.getByRole('button', { name: 'Usar acesso de '+label, exact: true }).click();
    await expect(page.getByLabel('Instituição', { exact: true })).toHaveValue('uepb-apresentacao-demo');
    await expect(page.getByLabel('Matrícula ou e-mail institucional')).toHaveValue(identifier + '@apresentacao.univoz.test');
    await expect(passwordField).toBeFocused();
    await expect(passwordField).toBeEmpty();
  }
  await passwordField.fill(password!);
  await page.getByRole('button',{name:'Entrar',exact:true}).click();
  await expect(page.getByText('Ambiente de demonstração · Dados sintéticos')).toBeVisible();
  await expect(page.getByRole('combobox',{name:'Período',exact:true})).toHaveValue('semester');
  await expect(page.locator('.stat').first()).toContainText('864');
  const campus=page.getByRole('combobox',{name:'Campus',exact:true});
  await expect(campus.locator('option')).toHaveCount(10);
  await expect(campus.locator('option')).toContainText(['Campus I','Campus II','Campus III','Campus IV','Campus V','Campus VI','Campus VII','Campus VIII','Unidade Acadêmica de Sousa']);
  await expect(page.getByRole('heading',{name:'Demandas por categoria'})).toBeVisible();
  await expectAccessible(page);
  await captureEvidence(page,'12-apresentacao-claro');
  const colours = await page.getByRole('button',{name:'Ativar tema escuro'}).evaluate(toggle => {
    const controls = Array.from(document.querySelectorAll('.export summary, .filters-more, .filters select'));
    // Read the light backgrounds before switching so the next read measures the change.
    controls.forEach(control => getComputedStyle(control).backgroundColor);
    (toggle as HTMLButtonElement).click();
    return controls.map(control => {
      const { color, backgroundColor } = getComputedStyle(control);
      return { name: control.getAttribute('aria-label') || control.textContent?.trim(), color, backgroundColor };
    });
  });
  expect(colours.length).toBeGreaterThanOrEqual(3);
  for (const { name, color, backgroundColor } of colours) {
    const levels = [relativeLuminance(color), relativeLuminance(backgroundColor)];
    const ratio = (Math.max(...levels) + 0.05) / (Math.min(...levels) + 0.05);
    expect(ratio, `Contraste durante a troca de tema: ${name}`).toBeGreaterThanOrEqual(4.5);
  }
  await expectTheme(page,'dark');
  await expectAccessible(page);
  await captureEvidence(page,'13-apresentacao-escuro');
  await campus.selectOption({label:'Campus VIII — Araruna'});
  await expect(page.locator('.stat').first()).not.toContainText('864');
  const categories=page.locator('.category-bars button');
  if (await categories.count()) {
    await categories.first().click();
    await expect(page.locator('.category-bars button[aria-pressed="true"]')).toHaveCount(1);
  }
});
