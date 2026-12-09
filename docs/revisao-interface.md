# Revisão da interface do UniVoz

## Evidência e aplicação

Romero e colegas avaliaram protótipos sem revelar a autoria para 92 participantes. As avaliações de usabilidade foram favoráveis, enquanto originalidade e inovação tiveram percepções mais modestas. O relato de Weston Baker, da Morphic, também encontrou convergência de estrutura entre 17 páginas criadas para o mesmo caso, com diferenças sobretudo superficiais. O projeto usou esses resultados como critérios de revisão da hierarquia e da linguagem. [Estudo de Romero et al.](https://arxiv.org/abs/2605.15124) · [Relato da Morphic](https://www.getmorphic.com/resources/ai-creative-intelligence/why-ai-generated-websites-look-the-same)

- **Tela de acesso** · O título descreve a ouvidoria. As instruções indicam quais dados inserir. A fotografia de campus genérica e o slogan foram retirados da interface.
- **Navegação e painel** · O título repetido na barra superior foi removido. Indicadores, protocolos, datas e atendimentos permanecem em destaque. As categorias usam barras de leitura direta e continuam interativas.
- **Texto e alinhamento** · Cabeçalhos, valores, datas e campos foram revisados. Filtros usam uma grade responsiva, campos de data e seleção compartilham altura e nomes longos podem quebrar linha em títulos e linhas da tabela.
- **Seletores** · Estado de foco, opção ativa, contraste e transição curta no menu em navegadores com seletores personalizáveis. Os demais navegadores usam o seletor nativo. A navegação por teclado, os rótulos e a preferência por movimento reduzido foram mantidos. [Seletores personalizáveis no MDN](https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Forms/Customizable_select)
- **Aparência** · O tema claro usa fundos suaves. O escuro utiliza superfícies azul-acinzentadas e texto de alto contraste. Cores semânticas distinguem estados junto dos rótulos. A escolha inicial acompanha o dispositivo e a seleção manual persiste no navegador. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

A revisão visual e os testes cobrem o aplicativo entregue. A análise de interface avalia clareza, originalidade e usabilidade. Padrões visuais isolados não comprovam autoria.

## Painel de acessibilidade

O ícone **Acessibilidade** aparece no acesso e na barra superior. O painel fica recolhido até ser aberto. As preferências de tamanho de texto, contraste, espaçamento e movimento ficam no navegador e podem ser restauradas. Os dois temas usam a mesma paleta semântica. A redução de movimento do sistema operacional também é respeitada. [Referência de personalização da Apple](https://www.apple.com/accessibility/) · [Estados de foco do GOV.UK Design System](https://design-system.service.gov.uk/accessibility/)

O diálogo nativo limita o foco aos controles enquanto está aberto. Escape fecha o painel e devolve o foco ao botão que o abriu. O painel autenticado dá acesso aos avisos por escrito, e a barra exibe a contagem das notificações pendentes. As etapas da demanda continuam disponíveis em texto. [Padrão de diálogo do W3C](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) · [Orientações para acessibilidade cognitiva](https://www.w3.org/TR/coga-usable/)

O Playwright cobre navegação por teclado, ampliação, persistência, redução de movimento e abertura dos avisos. O axe verifica regras WCAG selecionadas no acesso, no formulário e no painel. A verificação automatizada cobre parte dos critérios de acessibilidade. [Testes de acessibilidade](../tests/browser/accessibility.spec.ts) · [WCAG 2.2](https://www.w3.org/WAI/WCAG22/quickref/)

## Verificação da entrega

- A carga de 7 de dezembro de 2026 gerou 864 demandas de 7 de junho a 7 de dezembro de 2026. As nove localidades receberam registros. O painel central mostrou 805 demandas concluídas, 39 abertas em atraso e 526 avaliações no período.
- Passaram dez testes unitários e de integração e nove testes no Chromium, incluindo navegação por teclado no seletor, persistência de tema, contraste automatizado e as jornadas de estudante, docente, administração local e administração central.
- As telas administrativas foram verificadas em larguras de 360, 768, 1280 e 1440 pixels nos dois temas. A abertura do seletor, o formulário móvel e os painéis em ambas as paletas foram capturados. O axe não apontou violações nas regras selecionadas nas telas verificadas.
