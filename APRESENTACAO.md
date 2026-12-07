# UniVoz 0.2 · Apresentação

## O que vem no cenário

A carga cria uma organização de demonstração com o código `uepb-apresentacao-demo`. O banco é preenchido com os oito campi da Universidade Estadual da Paraíba e a Unidade Acadêmica de Sousa. São 42 cadastros de unidades no sistema, distribuídos entre centros, departamentos e setores. Eles incluem 12 centros e a Faculdade de Linguística, Letras e Artes. Os setores de atendimento são configurações da demonstração. [Endereços e mapas da UEPB](https://uepb.edu.br/enderecos-e-mapas/) · [Estrutura institucional da UEPB](https://uepb.edu.br/uepb-60-anos-de-contribuicao-para-o-desenvolvimento-cultural-cientifico-tecnologico-e-social-da-paraiba/) · [Catálogo de cursos](https://uepb.edu.br/prograd/ensino/cursos-de-graduacao-2/)

São 864 demandas registradas nos seis meses anteriores à carga, 28 contas, 16 categorias e subcategorias e cinco comunicados de exemplo. Os registros incluem protocolos, prazos, respostas, mudanças de estado, avaliações e notificações. O painel administrativo dessa organização abre nos **Últimos seis meses**. As contas, demandas, avaliações e comunicados são sintéticos. A identificação de demonstração aparece na interface e nas exportações.

## Preparar o banco

Execute a carga na pasta do projeto, com Node.js 22.12 ou superior. Use a URL do mesmo banco escolhido para a apresentação. A carga usa uma transação, cria somente a organização de demonstração e preserva os demais cadastros. Uma segunda execução reconhece a organização já criada e preserva seus dados.

No PowerShell:

```powershell
function Ler-Segredo($texto) {
    [System.Net.NetworkCredential]::new('', (Read-Host $texto -AsSecureString)).Password
}

$env:DATABASE_URL = Ler-Segredo 'URL de conexão do PostgreSQL da apresentação'
$env:UNI_LOAD_PRESENTATION = '1'
$env:UNI_PRESENTATION_PASSWORD = Ler-Segredo 'Defina uma senha de demonstração com 16 a 128 caracteres'
try {
    npm.cmd ci
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao instalar as dependências.' }
    npm.cmd run db:migrate
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao preparar o banco.' }
    npm.cmd run db:seed:presentation
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao criar a apresentação.' }
} finally {
    Remove-Item Env:\DATABASE_URL, Env:\UNI_LOAD_PRESENTATION, Env:\UNI_PRESENTATION_PASSWORD -ErrorAction SilentlyContinue
}
```

Antes de rodar o bloco, guarde a senha em um lugar seguro. A configuração da Netlify usa `DATABASE_URL` para a API. A variável `UNI_PRESENTATION_PASSWORD` é lida apenas pelo script de carga, na sessão administrativa.

## Entrar e apresentar

Preencha **Instituição** com `uepb-apresentacao-demo` e use a senha escolhida ao executar a carga.

| Perfil | E-mail |
| --- | --- |
| Administração central | `central@apresentacao.univoz.test` |
| Administração local em Campina Grande | `local.cg@apresentacao.univoz.test` |
| Docente em Campina Grande | `docente.cg@apresentacao.univoz.test` |
| Estudante em Campina Grande | `estudante.cg@apresentacao.univoz.test` |

A administração central pode combinar período, local, categoria e status. Use as barras de categoria para aplicar ou remover o filtro correspondente. Os perfis locais operam dentro de seus vínculos. O tema pode ser alternado na tela de acesso, na barra superior ou no perfil.

Para registrar imagens atualizadas dos dois temas, rode as jornadas com `UNI_CAPTURE_SCREENSHOTS=1` depois de carregar a base de apresentação. [Como executar o Playwright](TESTING.md#navegador)
