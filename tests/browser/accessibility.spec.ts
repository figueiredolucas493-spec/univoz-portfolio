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
