import AxeBuilder from '@axe-core/playwright';
import { expect,test } from '@playwright/test';

test('acesso e formulário atendem às regras WCAG automatizadas selecionadas',async ({page})=>{
  async function check() {
    const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze();
    expect(result.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)}))).toEqual([]);
  }
  await page.goto('/');
  await expect(page.getByRole('heading',{name:'Acesse sua conta'})).toBeVisible();
  await check();
  await page.getByRole('button',{name:'Estudante',exact:true}).click();
  await page.getByRole('link',{name:'Nova demanda',exact:true}).last().click();
  await expect(page.getByRole('heading',{name:'Dados da demanda'})).toBeVisible();
  await page.setViewportSize({width:390,height:844});
  await check();
});

test('painel abre pelo teclado, isola o foco e devolve o foco ao fechar', async ({page}) => {
  await page.goto('/');
  const opener = page.getByRole('button',{name:'Acessibilidade',exact:true});
  const dialog = page.getByRole('dialog',{name:'Acessibilidade'});
  await expect(dialog).toBeHidden();
  await opener.focus();
  await page.keyboard.press('Enter');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button',{name:'Fechar acessibilidade'})).toBeFocused();
  await page.locator('button.theme-toggle').evaluate(button => button.focus());
  await expect(dialog.getByRole('button',{name:'Fechar acessibilidade'})).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('radio',{name:'100%'})).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(dialog.getByRole('radio',{name:'125%'})).toBeChecked();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});

test('preferências persistem e o texto ampliado cabe no painel, login e formulário', async ({page}) => {
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.setViewportSize({width:320,height:640});
  await page.goto('/');
  const root = page.locator('html');
  const opener = page.getByRole('button',{name:'Acessibilidade',exact:true});
  const dialog = page.getByRole('dialog',{name:'Acessibilidade'});
  const noOverflow = () => expect.poll(() => root.evaluate(el => el.scrollWidth)).toBeLessThanOrEqual(320);
  const baseSize = await root.evaluate(el => parseFloat(getComputedStyle(el).fontSize));
  await opener.click();
  await dialog.getByRole('radio',{name:'150%'}).check();
  await dialog.getByRole('checkbox',{name:'Mais espaço no texto'}).check();
  await dialog.getByRole('checkbox',{name:'Reduzir movimento'}).check();
  await dialog.getByRole('button',{name:'Concluir'}).scrollIntoViewIfNeeded();
  await expect(dialog.getByRole('button',{name:'Concluir'})).toBeInViewport();
  await expect.poll(() => dialog.evaluate(el => el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
  await dialog.getByRole('button',{name:'Concluir'}).click();
  await noOverflow();
  await page.reload();
  await expect(root).toHaveAttribute('data-a11y-text','150');
  await expect(root).toHaveAttribute('data-a11y-spacing','true');
  await expect(root).toHaveAttribute('data-a11y-motion','true');
  expect(await root.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeCloseTo(baseSize*1.5);
  await page.getByRole('button',{name:'Estudante',exact:true}).click();
  await expect(page.getByRole('link',{name:'Nova demanda',exact:true}).last()).toBeVisible();
  await noOverflow();
  await page.getByRole('link',{name:'Nova demanda',exact:true}).last().click();
  await expect(page.getByRole('heading',{name:'Dados da demanda'})).toBeVisible();
  await noOverflow();

  const animated = await page.getByRole('combobox',{name:'Tipo de manifestação *'}).evaluate(select => {
    select.dispatchEvent(new Event('change',{bubbles:true}));
    return select.getAnimations().some(animation => animation.effect?.getTiming().duration === 220);
  });
  expect(animated).toBe(false);

  await opener.click();
  await dialog.getByRole('button',{name:'Restaurar padrão'}).click();
  await expect(dialog.getByRole('status')).toHaveText('Preferências restauradas.');
  await expect(dialog.getByRole('radio',{name:'100%'})).toBeChecked();
  await expect(dialog.getByRole('checkbox',{name:'Reduzir movimento'})).not.toBeChecked();
  await dialog.getByRole('link',{name:'Ver avisos por escrito'}).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('heading',{name:'Notificações'})).toBeVisible();
  await expect(root).toHaveAttribute('data-a11y-text','100');
});

test('painel e controles passam nas verificações WCAG em ambos os temas', async ({page}) => {
  await page.emulateMedia({colorScheme:'light'});
  await page.goto('/');
  const opener = page.getByRole('button',{name:'Acessibilidade',exact:true});
  const dialog = page.getByRole('dialog',{name:'Acessibilidade'});
  const contrast = dialog.getByRole('checkbox',{name:'Contraste reforçado'});
  await opener.click();
  await contrast.check();
  for (const theme of ['light','dark']) {
    await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
    const result = await new AxeBuilder({page}).include('.accessibility-panel')
      .withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze();
    expect(result.violations.map(v => ({id:v.id,nodes:v.nodes.map(n => n.target)}))).toEqual([]);
    await dialog.getByRole('button',{name:'Concluir'}).click();
    if (theme === 'light') {
      await page.getByRole('button',{name:'Ativar tema escuro'}).click();
      await opener.click();
      await expect(contrast).toBeChecked();
    }
  }
});
