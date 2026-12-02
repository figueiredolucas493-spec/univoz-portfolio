# Dicionário de indicadores

Os indicadores partem de uma linha por demanda registrada no intervalo, após filtros e escopo de acesso. Rascunhos ficam fora. Na interface, De é inclusivo e Até representa o dia inteiro. O SQL usa o início do dia seguinte como limite exclusivo e, para datas futuras, limita a leitura ao instante corrente. Estados são reconstruídos do histórico estritamente antes do corte. Prioridade, classificação e responsável usam o cadastro atual.

| Indicador | Definição | Unidade |
| --- | --- | --- |
| Total | Contagem de demandas elegíveis | Demandas |
| Abertas | Elegíveis fora de Concluída e Cancelada | Demandas |
| Em atendimento | Elegíveis com estado Em atendimento | Demandas |
| Concluídas | Elegíveis com estado Concluída | Demandas |
| Atrasadas | Abertas com prazo efetivo anterior ao corte | Demandas |
| Percentual de atraso sobre o total | Atrasadas / total × 100 | % |
| Percentual de atraso entre abertas | Atrasadas / abertas × 100 | % |
| Resolução | Concluídas / elegíveis não canceladas × 100 | % |
| Primeira resposta média | Soma de horas da submissão à primeira mensagem humana pública da equipe / demandas que têm essa resposta | Horas |
| Resolução média | Soma de horas da submissão à conclusão vigente / concluídas com duração válida | Horas |
| Resolução mediana | Percentil 0,5 das durações válidas de resolução, com interpolação | Horas |
| Cumprimento de SLA | Concluídas com evento no prazo / concluídas com prazo × 100 | % |
| Satisfação | Soma das notas válidas / quantidade de avaliações do ciclo concluído vigente | Nota de 1 a 5 |
| Avaliações recebidas | Quantidade de notas elegíveis para satisfação | Avaliações |
| Reabertura | Demandas distintas reabertas / demandas distintas já concluídas na população × 100 | % |

O prazo padrão é em horas corridas. Sem política na categoria e subcategoria, a demanda não tem prazo. Reabrir mantém o prazo e o histórico original. O tempo de resolução inclui todo o período entre submissão e última conclusão, incluindo ciclos anteriores. A instituição deve ratificar essa política. Respostas anteriores ao registro, notas internas e mensagens da pessoa solicitante ficam fora do primeiro retorno. Intervalos negativos de resolução também ficam fora.

Denominador zero retorna `null`. Contagens sem registros retornam zero. Não há arredondamento intermediário, e a apresentação usa até uma casa decimal no painel e duas nos relatórios. A média consolidada usa cada duração elegível, com ponderação implícita pela quantidade de demandas, e não médias dos campi.

A série temporal separa registros de eventos de conclusão da população selecionada. Uma mesma demanda pode ter várias conclusões. Os dias com zero são preservados nos recortes diários com ambas as datas preenchidas. A seleção sem datas usa agregação mensal. A variação percentual entre períodos consta da consulta de referência, com ausência de valor quando o anterior é zero, e não é publicada nesta versão.

`scripts/reference_metrics.py` implementa uma consulta de referência SQLite com dados determinísticos. A suíte PostgreSQL compara os resultados esperados a respostas reais do painel e cobre recortes, intervalos vazios, registros duplicados, reaberturas e limites de data.
