# Arquitetura

O UniVoz é um monólito modular em TypeScript. A build Vite entrega arquivos estáticos, e o navegador chama uma API REST de mesma origem. Netlify Functions executa a mesma função de entrada usada pelo servidor de desenvolvimento. O banco PostgreSQL hospeda sessões, dados institucionais e arquivos privados.

```mermaid
flowchart LR
  Browser[Navegador] -->|HTTPS| Netlify[Frontend e API na Netlify]
  Netlify -->|SQL parametrizado e TLS| DB[(PostgreSQL)]
  Netlify -->|Validação opcional de anexos| Scanner[Serviço privado de análise]
  Worker[Manutenção programada] --> DB
  Worker -->|Recuperação de senha| Mail[Provedor transacional]
```

A configuração de deploy se mantém pequena e sem dependência de servidor Node persistente. O projeto usa React, React Router, Lucide, Recharts, Vite, Zod e o cliente Postgres.js. Páginas são carregadas sob demanda e a biblioteca de gráficos é carregada apenas quando há gráficos administrativos.

Cada conta pertence a uma universidade. A administração central enxerga a própria universidade. A administração local atende no campus vigente. Estudante e docente só acessam suas demandas no escopo atual. A aplicação determina esse escopo com uma sessão persistida e compõe as cláusulas de acesso no SQL. Identificadores enviados pelo cliente são verificados com os mesmos predicados antes de leitura e escrita.

O envio, geração do protocolo, histórico e notificações são transacionais. O envio guarda o resultado de cada chave de idempotência em tabela própria. Alterações de atendimento usam bloqueio de linha e uma versão esperada. O histórico mantém cada ciclo, e as avaliações usam o evento de conclusão como chave.

A listagem é paginada no servidor com ordenação estável. O painel usa uma população autorizada comum em CTE materializada e agrega no PostgreSQL. Exportações combinam contagens e registros em uma leitura `REPEATABLE READ`. A arquitetura mantém relatórios síncronos limitados a 10.000 linhas para CSV/XLSX e 1.000 para PDF. A geração assíncrona continua pendente para recortes maiores.

Eventos estruturados registram correlação e códigos técnicos. `GET /api/health` verifica a conexão com o banco. O ambiente local dispensa serviços externos para o teste didático de anexos, e os arquivos ficam indisponíveis em implantação institucional enquanto a análise privada estiver ausente.
