# Continuação do EB Insights: design

**Status:** o app volta ao escopo (dono, 2026-12-26: "o app será usado quando ajustarmos ele"); script das notas pronto; 14 semanas (25/abr a 1º/ago) gravadas na planilha em 2026-12-26
**Princípios do plano:** KISS e YAGNI
**Fora:** Jira. Issues do GitHub só se ajudarem.

## Missão

Retomar o projeto parado desde 2026-05-03: deixar o repositório são no WSL/Linux e fechar o que
as specs marcam como pronto e o app não tem, sem construir o que ninguém usa.

## Fatos levantados no código (commit `7748ea9`)

| # | Fato | Evidência |
|---|---|---|
| F1 | 367 arquivos aparecem modificados só por CRLF; o conteúdo é idêntico ao do índice | comparação byte a byte sem CR |
| F2 | `package-lock.json` está ignorado, mas o Dockerfile roda `npm ci`: o build falha num clone limpo | `.gitignore:11`, `server/Dockerfile:3-4` |
| F3 | A Home lista as aulas de todos os coletores do aparelho (006 FR-008 não implementado) | `app/(tabs)/index.tsx:42` |
| F4 | A exportação de quem está logado leva as aulas de todos sob a identidade dessa pessoa; o item exportado não guarda o coletor original | `src/services/exportService.ts:157`, `buildCollection` |
| F5 | O dashboard não filtra por usuário (009 FR-021 e FR-023 não implementados) | `src/services/dashboardService.ts` |
| F6 | O token vale 7 dias e a coleta é semanal. No 401 o app avisa uma vez, apaga o token e continua parecendo logado até ser reaberto | `server/src/lib/jwt.ts:16`, `src/contexts/SyncProvider.tsx:65`, `src/contexts/AuthProvider.tsx` |
| F7 | A moderação existe no servidor (`GET /users`, `PATCH /users/:id/accepted`) e não existe no app | `server/src/routes/users.ts` |
| F8 | 006/T034 (mensagem de erro genérica) já está pronto | `src/services/apiClient.ts:117` |
| F9 | O E2E do CPF nunca foi criado | `docs/todos/2026-05-03-cpf-professor-roundtrip.md` §5.2 |
| F10 | Nada no repositório indica servidor publicado: a URL padrão é `localhost:3000` | `app.config.js` |

### O caminho real dos dados (P1)

WhatsApp → `EB-Insights.md` (Obsidian) → `scripts/sheet-sync.js` editado à mão → planilha.

| # | Fato | Evidência |
|---|---|---|
| F11 | A planilha vai até 2026-04-11; as notas têm mais 14 sábados, com 22 mensagens, até 2026-08-01 | leitura da aba `dados` e das notas em 2026-12-26 |
| F12 | Faltam nas notas 2026-04-18, 2026-05-02 e os 21 sábados de 2026-08-08 a 2026-12-26 | idem |
| F13 | As mensagens seguem um modelo fixo: um script descartável leu as 14 semanas | teste em 2026-12-26 |
| F14 | O token OAuth local da planilha expirou (`invalid_grant`) | `node scripts/sheet-read.js` |
| F15 | As notas mudaram de pasta: agora ficam em `01 Projects\eb-insights\`; o runbook aponta para o caminho antigo | `.claude/rules/google-sheets-sync.md` |

Conferir com o dono antes de gravar: em 20/jun a hora do fim (10:05) é anterior à do início; em
13/jun os dois coletores divergem em 5 ou 6 pessoas nas três contagens; os códigos de série de
25/abr e 06/jun dizem Eb356, mas a Eb356 só começa em 04/jul ("NOVA LIÇÃO").

Linha de base em 2026-12-26: mobile 192/192 testes, 3 erros de tipo antigos, lint sem erros;
servidor sem erros de tipo e com testes não executados por falta de Postgres.

## Perguntas

| # | Pergunta | Depende de | Recomendação | Resposta |
|---|---|---|---|---|
| P1 | Como o app é usado de verdade: celular compartilhado? servidor no ar? | nenhuma | descobrir antes de decidir o escopo | A coleta é feita no WhatsApp e enviada ao dono, que copia para o Obsidian e depois para a planilha. Há semanas sem registrar. |
| P7 | Os coletores continuam no WhatsApp ou passam a usar o app? | P1 | continuar no WhatsApp e automatizar o caminho até a planilha | **Continuar no WhatsApp; "pode montar o script" (2026-12-26)** |
| P2 | Quem está logado exporta só as próprias aulas e as anônimas, ou todas? | P1 | próprias + anônimas, igual à Home | **reaberta (2026-12-26):** o app será usado depois dos ajustes |
| P3 | O dashboard segue o filtro da Home? A 009 se contradiz (FR-023 diz só as próprias; EC-005 diz igual à Home) | P1 | igual à Home | **reaberta**, idem |
| P4 | Os valores sugeridos na nova aula vêm da última aula do aparelho ou da última do coletor? | P1 | manter a do aparelho: a classe é a mesma | **reaberta**, idem |
| P5 | Sessão expirada desloga sozinha? | P1 | sim, sem apagar aulas | **reaberta**, idem |
| P6 | O `/impeccable` cobre só as telas tocadas ou o app todo? | escopo final | só as telas tocadas | **reaberta**, idem |

## Feito: ler as notas no `sheet-sync.js`

Trocar o array `UPDATES`, digitado à mão, pela leitura do `EB-Insights.md`. Dry-run, `--apply` e a
trava de segurança ficam como estão.

- `scripts/_notas.js`: função pura que recebe o texto das notas e as linhas atuais da planilha, e
  devolve as linhas novas e os avisos. Escrever com TDD, em `tests/unit/notas.test.ts`.
- `scripts/sheet-sync.js [caminho das notas] [--apply]`: lê a planilha, chama a função e imprime.
- Só entram sábados que não estão na coluna D. Linha existente nunca muda.
- Contagens e horários: mediana dos coletores (com dois, a média). Participantes distintos: o maior.
- O professor não é descontado; "c prof" vai para Obs, assim como o texto depois do modelo.
- Horário de fim que não é posterior ao de início é descartado, com aviso.
- Professor casa com o nome já usado na planilha ("Alex" vira "Alex Tolomei"); nome novo gera aviso.
- Avisos também para: divergência de 5 ou mais pessoas, campo que não deu para ler, código de série
  divergente ou que volta atrás, e data da mensagem diferente da data do título.
- Correção se faz nas notas, e o script roda de novo. Sem mecanismo de exceção.
- Converter para LF os arquivos tocados, senão o diff sai inteiro. Atualizar `scripts/README.md` e o
  runbook (caminho novo e fluxo novo).

Gravado em 2026-12-26, com aprovação do dono: linhas 14 a 27. Nas notas, 11/abr, 25/abr e 06/jun passaram
de Eb356 para Eb355; a linha 13 (11/abr) da planilha também, a pedido do dono.
Sem notas até agora: 18/abr, 02/mai e de 08/ago a 26/dez.

## Feito: repositório são no WSL/Linux

- F1: `.gitattributes` com LF em tudo; os 366 arquivos convertidos tinham conteúdo idêntico ao do índice.
- F2: os dois `package-lock.json` versionados. Num clone limpo, `npm ci` falha na `main` e passa aqui,
  assim como os demais passos do Dockerfile (`prisma generate`, `tsc`, `npm ci --omit=dev`).
- Removido `src/services/.seriesService.ts.44X77X`, vazio.

### Docker (2026-12-26)

- A migration `0002` limpava duplicados ordenando por `createdAt`, que as tabelas não têm: o servidor
  não subia em nenhum banco novo desde `87b346c`. Voltou à versão original, só com os dois índices.
  Nenhum banco precisava da limpeza, porque o servidor nunca foi publicado.
- `./dev-up.sh --no-expo` sobe banco e servidor do zero. Cadastro, login, envio de aula e média foram
  conferidos no container.
- Testes do servidor: 93 de 93, no banco `eb_insights_test`. A trava de `server/test/helpers/setup.ts`
  aceitava o banco de desenvolvimento, que os testes apagam. Agora recusa.
- Ligar o Docker sem reiniciar o WSL: `sudo sh -c 'setsid -f dockerd >/var/log/dockerd.log 2>&1'`.
  O systemd já está configurado em `/etc/wsl.conf`: depois do próximo reinício do WSL, liga sozinho.
- Não verificado: o app falando com este servidor.

## Ledger do graphify

Grafo só com AST, sem API: `graphify update .` (0.9.55), 855 nós, 2044 arestas, 191 arquivos.
Escopo em `.graphifyignore`. Cada resposta foi conferida com grep.

| Data | Pergunta | Comando | Conferência | Veredito |
|---|---|---|---|---|
| 2026-12-26 | Quem importa `lessonService`? | `explain "lessonService"` | grep dos imports: 10 arquivos | **complete** (10 de 10) |
| 2026-12-26 | Quem chama `useAuth`? | `affected "useAuth" --relation calls --depth 1` | grep: 11 arquivos além do próprio hook | **complete** (11 de 11) |
| 2026-12-26 | Quem importa `apiClient`? | `explain "apiClient"` | grep dos imports: 9 arquivos | **complete** (9 de 9) |
| 2026-12-26 | Quem chama `getAllLessonsWithDetails`? | `explain "getAllLessonsWithDetails"` | grep: Home e `exportService` | **incomplete**: nó não existe |
| 2026-12-26 | Quem chama `getLastLesson`? | `affected "getLastLesson"` | leitura: `createLesson`, via `this.` | **incomplete**: nó não existe |

**Zona medida:** serve para imports, hooks e funções. Não enxerga métodos dos services, porque são
objetos literais (`export const xService = { … }`); para eles, use grep.
