# blueprint

O blueprint do projeto: o Docs (overview, domains, modelagem, API, eventos,
schedulers, webhooks), o Board de tasks, a Brand e, só local, o Design. Next 16 +
Nextra 4, com a API Reference e o AsyncAPI renderizados pelo Scalar. Como cada
página é escrita está na skill `turystack-blueprint`.

## Rodar

```bash
pnpm dev                     # http://blueprint.<projeto>.localhost:1356 (portless)
pnpm build && pnpm start     # build + índice de busca (Pagefind)
```

O `next dev` (`dev:app`) escuta só em `127.0.0.1`: o Design
não fica visível para a rede local.

O `.env` nasce com `BLUEPRINT_PASSWORD` e `BLUEPRINT_SESSION_SECRET`
aleatórios; o `.env.example` diz o que cada um é.

| Script | O que faz |
|---|---|
| `pnpm build` | `next build` e depois `search:index` (Pagefind em `public/_pagefind`); as páginas de operação e de evento nascem no primeiro acesso e entram na busca pelo título e pela descrição |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm check` | Biome (regras do `@turystack/frontend-config`) |
| `pnpm docs:sync [--from <pasta>]` | valida as specs de `public/` e refaz a API Reference e a aba Events; o `pnpm api:generate` da raiz roda com `--from ../apps/api/openapi` |
| `pnpm docs:new-domain <domain> <PREFIXO>` | Overview do domain em Domains e a pasta em Data Modelling |
| `pnpm docs:new-entity <domain> <entity>` | página da entity e da tabela |
| `pnpm docs:new-flow <domain> <slug> "<Título>"` | página de um flow |
| `pnpm docs:check-unfilled [arquivo…]` | falha se alguma página ainda não foi preenchida |

## Acesso

O blueprint é fechado por um **código de acesso único** (`BLUEPRINT_PASSWORD`).

- A tela `/sign-in` tem um campo só. A cada pausa na digitação ele posta
  `{ password }` em `/api/auth/sign-in`, que compara em tempo constante
  (SHA-256 dos dois lados + `timingSafeEqual`). Certo: `204` com o cookie e a
  página segue para o `next` pedido. Errado: `401` sem corpo e a borda do
  campo fica vermelha, sem texto.
- O cookie `<slug>_blueprint_session` é um JWT HS256 assinado com
  `BLUEPRINT_SESSION_SECRET` (`httpOnly`, `sameSite=lax`, 7 dias). O `next` só
  vale quando, já resolvido como URL, continua neste endereço
  (`safeNextPath`); fora disso, a entrada leva à home.
- `src/proxy.ts` protege tudo, inclusive `public/` (specs e índice de busca),
  menos `/sign-in`, a rota de entrada e os assets do Next. Um caminho com barra
  codificada (`%2f`, `%5c`) passa sempre pela conferência, mesmo sob um prefixo
  liberado.
- Sem `BLUEPRINT_PASSWORD` ou `BLUEPRINT_SESSION_SECRET` o servidor não sobe
  (`src/instrumentation.ts`). O blueprint nunca fica aberto por falta de config.
- Sair: `POST /api/auth/sign-out` (botão no cabeçalho), que responde um caminho
  relativo: a volta é sempre no endereço por onde a pessoa entrou.

Trocar o `BLUEPRINT_SESSION_SECRET` derruba todas as sessões; trocar a senha não.

## Onde cada coisa mora

```
content/
  _meta.ts               abas (ordem e título); src/lib/docs-tabs.ts lê daqui
  overview/              o que é, atores, audiences, domains, glossário
  domains/               Overview + um grupo por domain: Overview, entities, flows
  data-modelling/        Overview (convenções), ERD, uma página por tabela
  api-reference/         gerado por docs:sync — não editar
  events/                Overview (a tabela de eventos é do docs:sync) + uma página por evento, gerada
  schedulers/  webhooks/ Overview + uma página por rotina / provider
public/
  openapi/<audience>.json   copiado de apps/api/openapi pelo api:generate — não editar
  api-reference.json        as audiences juntas, gerado por docs:sync
  asyncapi/events.json      AsyncAPI 3, escrito pelo packages/events no api:generate — não editar
templates/               esqueletos de docs:new-domain/entity/flow (não viram rota)
../.board/               o board, na raiz do repositório e no git
  board.json                de quem é o board (turystack.board/3)
  tasks/T-n.json            uma task por arquivo; só o harness grava
  evidence/T-n/             capturas, vídeos e gifs do resultado
  reports/T-n/              report.html + gate-report.json de cada entrega, e <parte>.json
src/app/(standalone)/    as páginas fora das abas: entrada, Board, Brand e Design
src/lib/project.ts       nome (de packages/brand) e slug do projeto, URL do mock do Design
```

## Board

O board é uma página própria (`/board`), fora das abas do docs e uma das
portas da entrada (`/`). Ele lê `.board/`, na raiz do repositório, no build:
uma task por arquivo, para duas pessoas não mexerem no mesmo no merge. As
capturas e os relatórios saem de `/board/evidence/…` e `/board/reports/…`, uma
rota atrás do mesmo código de acesso; no deploy ela lê a cópia de `.board` que o
`outputFileTracingIncludes` do `next.config.mjs` põe no build. O contrato está em
`src/lib/board-task.ts`; um arquivo fora dele aparece no topo da página, com o
motivo, e as outras tasks seguem.

Os filtros (dono, tipo, domain, milestone, busca) e a task aberta (`?task=T-n`) ficam no
endereço. O painel mostra objetivo, testes, evidência, aprovações, regras,
dependências e histórico. Numa entrega, mostra também o modo e as partes na
ordem — o contrato, os pedaços e a prova: o id, o título, quem responde, a
situação, o que cada uma espera, as pastas dela e o relatório.

## Brand

A Brand é uma página própria (`/brand`), publicada com o docs e atrás do mesmo
código de acesso. Tudo nela é lido de `packages/brand` (nome, logo e cores) e de
`packages/theme` (os tokens dos apps): trocar a marca lá troca aqui, no símbolo do
cabeçalho, no favicon e na cor de destaque.

## Design

O Design é uma página própria (`/design`): cada app do monorepo num iframe,
rodando contra o mock do contrato. Rode `pnpm design` na raiz do projeto. A
barra troca o app (`?app=console`, link compartilhável) e a sessão e mostra se o
contrato está online; o painel ao lado troca os cenários: os da página aberta e os
de toda operação do app, chamada ou não. As operações vêm do OpenAPI da
audience; os cenários de cada uma, do mock no ar.

Os apps vêm do disco: toda pasta de `apps/` com um `vite.config.*`. O
Design é sempre local: fora do `next dev`, em qualquer máquina, a rota é 404 e
o cartão da entrada fica à vista, desabilitado.

## API Reference e Events

Nada aqui é escrito à mão. O `pnpm api:generate` da raiz (também o primeiro
passo de `pnpm build` e `pnpm typecheck`) escreve as specs em
`apps/api/openapi`, o AsyncAPI em `public/asyncapi/events.json` e termina em
`docs:sync --from ../apps/api/openapi`: copia as specs para `public/openapi`, apaga
a de uma audience que a API não escreve mais e refaz as duas abas. O
`gate:docs-reference-in-sync` falha quando uma cópia difere da API, quando uma
rota ou um evento não tem página, ou quando a tabela do Overview de Events não
lista um evento. A coluna Domain dessa tabela sai do nome do evento; a "Quem
consome" vem do `@Handler` de cada `apps/workers/src/**/*.handler.ts` e, no evento
de uma lib, do próprio contrato.

O `docs:sync` junta as specs das audiences em `public/api-reference.json`:
cada tag vira `<audience>/<tag>`, `x-tagGroups` agrupa por audience e o
caminho do server entra na rota. O Scalar mostra um sidebar só, Audience →
API → rotas. Rota repetida (comparada como template) ou `operationId` repetido
falham o sync.

## Versões fora do padrão do monorepo

- **TypeScript 6.0.3**, não o 7 do resto: o Nextra 4.6.1 carrega o twoslash,
  que usa a API de compilador (`ts.sys`) que o TS 7 não exporta.
- **zod 4.3.6 só para `nextra` e `nextra-theme-docs`** (`pnpm.overrides` na
  raiz): o `Layout` do Nextra valida props com um schema que o zod 4.4+ recusa,
  e toda página dá 500.
