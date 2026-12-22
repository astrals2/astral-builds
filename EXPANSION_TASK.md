# Tarefa de expansão do catálogo

Instruções permanentes do dono do projeto. Só comece quando o dono pedir.

## Meta

Passar de 51 para 300 jogos com builds (mínimo 200), aproveitando a fila de 521 candidatos (`docs/progress/candidates.json`). Depois de 300, continue com mais jogos e builds mais completas. Não crie novas listas de candidatos.

## Como trabalhar

- Lotes de 20 jogos.
- Até dez subagentes Haiku simultâneos. Use os dez quando o lote tiver jogos para todos.
- Primeiro, 10 a 30 builds úteis e verificáveis por jogo. Profundidade vem depois.
- Priorize importadores genéricos, scripts assíncronos e cache. Reutilize o que existe.
- Busque fontes alternativas legítimas antes de desistir de um jogo.
- O projeto é gratuito e sem fins comerciais.
- Salve checkpoints e faça commits incrementais.
- Trabalhe exclusivamente na branch `feat/all-games`.

## Limites

- Respeite licenças, termos e restrições de acesso. Não colete do wiki.gg: o `robots.txt` bloqueia agentes de IA. Isso só muda com permissão do site ou decisão do dono.
- Não invente informações. Valor desconhecido é `null`, com o motivo.
- Não apresente build calculada como comprovada pela comunidade, nem chame de meta sem evidência.
- As builds de Pokémon são sugestões ofensivas, não builds completas.
- Nada de build vazia, placeholder, combinação aleatória ou redundante. Jogo sem build funcional não conta como concluído.
- Cada build informa, quando se aplica: personagem, equipamento, habilidades, atributos, sinergias, como usar, pontos fortes e fracos, alternativas, versão, fontes, método e confiança.
- Registre bloqueios e passe para outros jogos.
- Não publique em produção, não faça merge na `main`, não exclua dados de usuários e não gere cobranças adicionais.

## Sessões automáticas

`start-expansion.bat` abre o orquestrador, que roda uma sessão por lote; `stop-expansion.bat` encerra. Cada sessão não tem histórico: recupere tudo pelos arquivos.

- Para baixar arquivos use `npx tsx scripts/expansion/get.ts <https url> <nome>`. `curl`, `gh`, `git push` e `.env*` são negados.
- Jogo com dificuldade: anote em `docs/progress/queue.json` o que foi tentado e passe ao próximo.
- Melhorias secundárias vão para `docs/progress/MAINTENANCE.md`.
- Economize: scripts em vez de leitura manual, importadores genéricos para JSON, CSV e YAML, sem relatórios intermediários.

## Receitas: o caminho preferido

Se a fonte é uma tabela (JSON, CSV ou YAML) com números que se somam, **não escreva código**. Crie `src/games/recipes/<slug>.json`, rode `npm run recipes`, `npm run -s ingest <slug>` e `npx tsx scripts/derive-builds.ts <slug>`. O formato está em `src/games/recipe.ts` e um exemplo em `tests/unit/recipe.test.ts`. A receita já registra o jogo no catálogo, no importador e nas builds.

- Não achou arquivo pronto? Use páginas da internet: `"format": "html"` lê as tabelas de uma página pelo nome das colunas (`section` é o título acima da tabela); `"format": "page"` lê uma página por item (`url` aceita lista). O código extrai os números. **Nunca digite um número de jogo à mão nem de memória.**
- Sites oficiais, manuais e wikis servem se o `robots.txt` e os termos permitirem. O código confere o `robots.txt` e recusa. Registre a licença ou os termos do site em `source.licence`; se proíbem reuso, procure outro. Só números e nomes, sem copiar textos.
- Cada slot precisa de pelo menos 2 itens com números a mais do que comporta; senão a importação falha.
- Cada `scout` entrega o jogo inteiro: fonte, receita e `npx tsx scripts/expansion/try.ts <slug>` passando. Esse comando não altera arquivos do site, então vários rodam juntos.
- A sessão principal revisa cada entrega antes de aceitar: abre a página da licença, compara alguns números com a fonte, confere limitações e nomes de estatísticas. Depois roda `npm run recipes`, importa todos de uma vez, gera as builds, testa e faz um commit por jogo.
- Host novo entra em `ALLOWED_HOSTS` (`scripts/ingest/http.ts`) pela sessão principal, depois de conferir licença e `robots.txt`.
- Abra as builds geradas antes do commit. Descarte o jogo se vierem itens de teste, impossíveis de obter ou builds iguais.
- Prefira fontes e séries que cobrem vários jogos de uma vez.
- Código próprio só quando as regras do jogo não cabem na receita.

## Ciclo de um lote

1. `npm run batch` mostra o lote aberto ou abre um novo (`docs/progress/BATCH.json`). Fontes já verificadas vêm primeiro.
2. Distribua os jogos entre os subagentes. Cada um devolve receitas testadas; revise e registre as aprovadas.
3. Só para jogo cuja fonte não cabe em receita: teste que falha em `tests/unit/more-games.test.ts`, importador em `scripts/ingest/sources/`, adapter em `src/games/`, builds em `scripts/builds/games/`, registro em `src/games/registry.ts`, `scripts/ingest/run.ts`, `scripts/builds/games/index.ts` e `src/games/catalog.ts`.
4. `npm run -s ingest <slug>` e `npx tsx scripts/derive-builds.ts <slug>`. Licença nova entra em `data/NOTICE.md`.
5. Anote o resultado de cada jogo em `docs/progress/queue.json`: `{"slug": {"state": "...", "reason": "..."}}`.
6. `npx tsx scripts/progress.ts`, testes do que mudou (`npx vitest run`, `npx tsc --noEmit`, `npm run -s lint`), commit. `npm run check` só após mudança estrutural; o orquestrador o roda a cada 50 jogos.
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
