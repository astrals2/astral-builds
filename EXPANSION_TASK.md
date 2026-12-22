# Tarefa de expansão do catálogo

Instruções permanentes do dono do projeto. Só comece quando o dono pedir.

## Meta

Passar de 51 para 300 jogos com builds, aproveitando a fila de 521 candidatos (`docs/progress/candidates.json`).

## Como trabalhar

- Lotes de 10 jogos.
- Até quatro subagentes Haiku simultâneos.
- Primeiro, 10 a 30 builds úteis e verificáveis por jogo. Profundidade vem depois.
- Priorize importadores genéricos, scripts assíncronos e cache. Reutilize o que existe.
- Busque fontes alternativas legítimas antes de desistir de um jogo.
- O projeto é gratuito e sem fins comerciais.
- Salve checkpoints e faça commits incrementais.
- Trabalhe exclusivamente na branch `feat/all-games`.

## Limites

- Respeite licenças, termos e restrições de acesso. Não colete do wiki.gg: o `robots.txt` bloqueia agentes de IA. Isso só muda com permissão do site ou decisão do dono.
- Não invente informações. Valor desconhecido é `null`, com o motivo.
- Não apresente build calculada como comprovada pela comunidade.
- Registre bloqueios e passe para outros jogos.
- Não publique em produção, não faça merge na `main`, não exclua dados de usuários e não gere cobranças adicionais.

## Ciclo de um lote

1. `npm run batch` mostra o lote aberto ou abre um novo (`docs/progress/BATCH.json`). Fontes já verificadas vêm primeiro.
2. Pesquise as fontes. Cada subagente grava em `docs/progress/research/` e não altera código.
3. Para cada jogo com fonte: teste que falha em `tests/unit/more-games.test.ts`, importador em `scripts/ingest/sources/`, adapter em `src/games/`, builds em `scripts/builds/games/`, registro em `src/games/registry.ts`, `scripts/ingest/run.ts`, `scripts/builds/games/index.ts` e `src/games/catalog.ts`.
4. `npm run -s ingest <slug>` e `npx tsx scripts/derive-builds.ts <slug>`. Licença nova entra em `data/NOTICE.md`.
5. Anote o resultado de cada jogo em `docs/progress/queue.json`: `{"slug": {"state": "...", "reason": "..."}}`.
6. `npx tsx scripts/progress.ts`, `npm run check`, commit.
7. `npm run batch -- --close` e volte ao passo 1.

## Estados

| No arquivo | Significado |
|---|---|
| `Pending` | Pendente |
| `Researching` | Em pesquisa |
| `Source found` | Fonte encontrada |
| `Source verified` | Fonte verificada |
| `Implementing` | Em implementação |
| `Validating` | Em validação |
| `Completed` | Concluído (o jogo sai da fila quando tem builds) |
| `Blocked` | Bloqueado |

Um jogo não fica `Blocked` só porque a primeira busca não achou repositório. Deixe como `Researching` e anote o que foi tentado. Ao fechar o lote, ele vai para o fim da fila.
