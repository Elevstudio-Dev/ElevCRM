# Handover de continuidade — frente cloud → frente local

> Gerado pela sessão cloud em 2026-12-07, a pedido da "AUTORIZAÇÃO DE
> CONTINUIDADE — AMBIENTE CLOUD". Objetivo: permitir que uma sessão do
> Claude Code no computador Windows continue o corte sem repetir a
> investigação. Não contém segredos, tokens, senhas nem informação dos
> backups privados.

## 1. Estado atual do PR

- PR **#100** — `feat: add restricted operational monitoring for safe
  ecosystem cutover` — `Elevstudio-Dev/ElevCRM`, `draft`, base `main`,
  head `feat/cutover-operational-monitoring`.
- **Nenhum merge, publicação, promoção de `stable`, mudança de VPS ou
  acesso a produção foi feito nesta sessão.** Toda a execução ficou
  restrita ao repositório remoto e à infraestrutura de CI do GitHub
  Actions.

## 2. Commit candidato

**Código:** `6cf0d2176729999c5fdff41789b4da953088b5aa` — "Keep the event
drain active under the worker entrypoint". Revisado integralmente nesta
sessão (diff completo lido, lógica conferida arquivo a arquivo). Era o
commit mais novo da branch quando a investigação começou; o handover
anterior citava `12c6f1b3` como último ponto conhecido — **divergência
já corrigida e confirmada com o usuário**. Nenhuma mudança de código
foi necessária por cima dele (seção 4).

**Head atual do PR #100:** `ab66ca5cc279d51a05c3bf927937b24cdbc057c2` —
os dois commits em cima de `6cf0d217` são só este documento de handover
(docs, sem mudança de código), empurrados por esta sessão. É o commit
com CI 100% verde confirmado na seção 5.

Histórico da branch (mais novo primeiro):
`ab66ca5` (docs, esta sessão) → `16df622` (docs, esta sessão) →
`6cf0d217` → `12c6f1b3` → `e29ea46f` → `5e1bef2f` → `1924ee07` (merge
da release 1.39.0, base da branch).

## 3. Correções preservadas (confirmado por leitura do diff)

1. **CommonJS/ESM do gerador de PDF** (`lib/lgpd/pdf-renderer.tsx`): o
   import estático de `@react-pdf/renderer` foi substituído por
   `import type * as ReactPdf` (sem runtime) + `import()` dinâmico
   dentro de `renderLgpdPdf`. `LgpdExportPdf` agora recebe
   `{ Document, Page, Text, View }` como segundo argumento em vez de
   importá-los do módulo. `styles` deixou de usar `StyleSheet.create`
   (que também exigiria o import estático) e passou a ser um objeto
   `as const` plano — react-pdf aceita objetos de estilo crus.
2. **Condição de corrida no SIGTERM** (`lib/event-log/drain-loop.ts`):
   a função `esperar()` (Promise manual com `setTimeout`/`clearTimeout`)
   foi substituída pelo `setTimeout` abortável de
   `node:timers/promises`, com `try/catch` que relança qualquer erro que
   não seja o `AbortError` esperado. Isso evita que um abort chegando
   no meio do tique deixe o laço cair numa espera ociosa antes de sair.
3. Ambas as correções têm teste dedicado e **passaram** nesta sessão
   (seção 5).

Não altere esses dois arquivos sem reconfirmar o comportamento via os
testes de `tests/unit/event-log-drain-loop.test.ts`,
`tests/unit/event-log-worker-entrypoint.test.ts` e
`tests/unit/lgpd-pdf-controlador.test.tsx`.

## 4. Diagnóstico da falha de CI (resolvido nesta sessão)

As 4 falhas reportadas no handover anterior (`e2e`, `imagens-ok`,
`build-and-push (elevcrm, Dockerfile, Elev CRM)`, `e2e-parte (1)`) foram
investigadas sem suposição:

- **`e2e` e `e2e-parte (1)`**: confirmado **transitório**. Re-executado
  via `gh api -X POST .../actions/runs/{id}/rerun-failed-jobs` — a
  segunda tentativa (attempt 2) passou sem qualquer mudança de código.
  Evidência: `attempts/1/jobs` mostrava falha, `attempts/2/jobs` mostrou
  sucesso, mesmo SHA.
- **`imagens-ok`** e o build Docker do app (`build-and-push (elevcrm,
  Dockerfile, Elev CRM)` e o job independente `imagem-do-app-sobe`, que
  builda a imagem de novo do zero para testar se ela sobe): falhando em
  `pnpm build` com "module not found" apontando para
  `[next]/internal/font/google/ibm_plex_sans_*.module.css` — o Turbopack
  tentando buscar o arquivo de fonte em `fonts.gstatic.com` em
  build-time e falhando ao resolver o import.
  **Confirmado intermitente/flaky, não um defeito de código.** Juntando
  as duas rodadas de CI investigadas nesta sessão (a original, no
  commit `6cf0d217`, e uma nova rodada completa no commit final
  `16df622`, que só adiciona este documento — nenhuma mudança de
  código):
  - `build-and-push` do app: falhou → **sucesso** no rerun (commit
    `6cf0d217`, run `47826204131`) → **sucesso** direto (commit
    `16df622`, run `47905876343`).
  - `imagem-do-app-sobe` (build independente, mesmo Dockerfile): não
    falhou no primeiro commit → **falhou** no commit `16df622`
    (run `47905876343`, job `146930204725`, log com a mesma assinatura
    de erro) → **sucesso** no rerun do mesmo job, sem qualquer mudança
    de código entre as duas tentativas.
  - Ou seja, o MESMO Dockerfile, o MESMO código, builda com sucesso ou
    falha dependendo só da tentativa — a definição de flakiness
    dependente de rede, não de um defeito reproduzível no código. Não
    há nenhum padrão de "falha sempre" que justificasse tratar como bug
    determinístico.
  - `imagens-ok` (gate que só lê o resultado de `build-and-push` e
    `imagem-do-app-sobe`) foi para verde depois que ambas as
    dependências passaram no rerun.
- O diff de `6cf0d217` **não toca** nenhum arquivo de fonte, layout ou
  CSS — evidência circunstancial que já apontava para causa externa, e
  o rerun limpo confirma: a busca de fonte do Google em build-time
  (`next/font/google`, usado em `app/layout.tsx` e
  `app/design/lib/fonts.ts`) sofreu variabilidade de
  rede/infraestrutura do runner do GitHub Actions naquela execução
  específica, não um defeito introduzido pela mudança.
- **Atualização após uma terceira rodada de CI** (no commit final
  `ab66ca5`, ainda só documentação): o mesmo erro voltou a aparecer,
  agora em **`e2e-parte (1)`** (etapa "Build de produção com o
  ambiente do E2E", fora de Docker) — e **`e2e-parte (2)`** falhou na
  mesma rodada por uma causa DIFERENTE e claramente de infraestrutura
  (`error from registry: Rate exceeded` do Docker Hub ao baixar a
  imagem do Inbucket, seguido de `failed to bind host port
  0.0.0.0:54324/tcp: address already in use` — nunca chegou a rodar
  um teste Playwright). As duas voltaram a **sucesso** no rerun
  seguinte, de novo sem qualquer mudança de código. Contando as três
  rodadas de CI desta sessão, todo job que tocou a build do Next (seja
  em Docker, seja fora) teve pelo menos uma falha de fonte que se
  resolveu no rerun imediato — um padrão 100% consistente com
  flakiness de rede do runner do GitHub Actions ao alcançar
  `fonts.gstatic.com`/`fonts.googleapis.com`, não com um defeito do
  código (o sandbox cloud desta sessão, por comparação, alcançou
  `fonts.googleapis.com` sem qualquer problema).
- **Nenhuma correção de código foi aplicada nesta sessão** — dado esse
  padrão (toda falha resolvida por um simples rerun, sem excação),
  tratar como bug determinístico seria especulativo. A correção
  recomendada para quem tiver tempo e ambiente de revisão visual
  (Docker local/preview) é migrar de `next/font/google` para
  `next/font/local`, auto-hospedando os arquivos de fonte e eliminando
  o fetch em build-time. Escopo levantado nesta sessão:
  - `app/layout.tsx`: 3 famílias usadas em TODA página —
    `Source_Sans_3` (variável, subsets `latin`/`latin-ext`),
    `IBM_Plex_Sans` (pesos 500/600/700), `IBM_Plex_Mono` (pesos
    400/500). **Esta é a tipografia real do produto** — qualquer
    migração aqui exige comparação visual antes/depois.
  - `app/design/lib/fonts.ts`: 9 famílias (`Bricolage_Grotesque`,
    `Plus_Jakarta_Sans`, `Fraunces`, `Manrope`,
    `Atkinson_Hyperlegible`, `Source_Serif_4`, `IBM_Plex_Sans`,
    `IBM_Plex_Mono`, `JetBrains_Mono`) usadas só na rota
    `/design` (showcase do design system, `app/design/layout.tsx`).
    Nenhum outro arquivo do repositório importa este módulo
    (confirmado por busca) — sem conteúdo de produto exposto ao
    usuário final. Migrar é menos urgente, mas o build do Next ainda
    passa por aqui e qualquer falha de fonte nesta rota também derruba
    `pnpm build`.
  - Não executei essa migração aqui: teria que buscar os arquivos de
    fonte oficiais (confirmei que `fonts.googleapis.com` é alcançável
    deste sandbox), convertê-los para `next/font/local` preservando
    pesos/variáveis exatos, e validar visualmente — sem navegador
    neste ambiente cloud, a validação visual não é confiável, e o
    risco de uma sutileza errada (peso faltando, métrica diferente)
    não compensa frente a um problema que já se resolve de forma
    confiável com um rerun.

## 5. Testes executados nesta sessão (ambiente cloud, sem Docker local)

Rodados diretamente com `pnpm vitest` no sandbox cloud, checkout em
`6cf0d2176729999c5fdff41789b4da953088b5aa`:

- `tests/unit/event-log-drain-loop.test.ts`,
  `tests/unit/event-log-worker-entrypoint.test.ts`,
  `tests/unit/lgpd-pdf-controlador.test.tsx` — **14/14 passaram**
  (inclusive o teste de integração que sobe o entrypoint real via
  `node --import tsx` e renderiza um PDF LGPD sintético).
- `workers/agent-worker/cutover-db.test.ts`, `tests/unit/queue-loop.test.ts`,
  `scripts/cutover-monitor.test.mjs` — **22/22 passaram**.
- Suíte unitária completa (`pnpm vitest run tests/unit`): **595 arquivos,
  6922 testes passando + 1 "expected fail" conhecido, zero regressão.**
- **Todos os 13 check-runs do commit candidato final (`ab66ca5`,
  head atual do PR #100) estão verdes**, confirmado via
  `gh api repos/Elevstudio-Dev/ElevCRM/commits/ab66ca5cc279d51a05c3bf927937b24cdbc057c2/check-runs`:
  `build-and-size`, `verify` (typecheck + lint + lint:channels + unit +
  shell kit), `invariants` (RLS + governança), `a-tag-veio-da-main`,
  `imagem-do-app-sobe`, `build-and-push` das 3 imagens (app, worker,
  scheduler), `imagens-ok`, `e2e`, `e2e-parte (1)`, `e2e-parte (2)`.
  `promover-stable` segue `skipped`, como esperado (só roda em push de
  tag de versão, nunca em PR). Chegar a esse estado, ao longo das três
  rodadas de CI investigadas nesta sessão, exigiu vários reruns de
  jobs que tocam o build do Next (ver seção 4 para a evidência
  completa de flakiness de rede) — nenhum deles por mudança de código.
  **CI do commit candidato final: 100% verde, sem merge nem
  publicação.**

## 6. Testes pendentes / que dependem do ambiente local

Nada neste PR depende estritamente de Docker local além do que o
próprio CI já cobre — mas a homologação funcional ponta-a-ponta do
**worker empacotado em produção** (imagem real, não apenas o build
passando) só é praticável com certeza total num Docker local ou na
VPS. Comandos exatos e critério de aceite para a frente local:

```bash
# 1. Build local da imagem (ou `docker pull` da imagem publicada pelo CI,
#    depois que o PR mergear — nunca antes).
docker build -t elevcrm-worker:cutover -f Dockerfile.worker .

# 2. Subir com o override de entrypoint documentado no runbook principal
#    (docs/runbooks/cutover-operational-monitoring.md):
docker run --rm \
  --entrypoint node \
  -e NEXT_PUBLIC_SUPABASE_URL=... -e SUPABASE_SERVICE_ROLE_KEY=... \
  -e CUTOVER_MONITOR_ENABLED=1 -e CUTOVER_MONITOR_TOKEN=... \
  -e CUTOVER_MONITOR_PROJECT_REF=... -e CUTOVER_MONITOR_ENVIRONMENT=staging \
  -e CUTOVER_MONITOR_DB_SOCKET=/run/cutover/db.sock \
  -v /run/cutover:/run/cutover \
  --user <UID_nao_root>:<GID> \
  elevcrm-worker:cutover --import tsx workers/agent-worker/main.ts

# 3. Critérios de aceite (todos observáveis via logs/health do próprio
#    worker, sem acesso a produção):
#    a. processo inicia como PID 1 do Node (nunca baixa o pnpm em runtime);
#    b. todos os handlers registram (checar log "handler registrado" ou
#       equivalente, sem exceção de import ESM/CJS do @react-pdf/renderer);
#    c. dreno de eventos avança (tabela de event log decrescendo em staging);
#    d. `kill -TERM <pid>` enviado DURANTE o processamento de um evento
#       encerra sem matar o processo que está em voo — espera o inFlight
#       drenar dentro de SHUTDOWN_GRACE_MS;
#    e. `kill -TERM <pid>` enviado DURANTE uma rodada do drain-loop não
#       deixa o loop cair numa soneca ociosa antes de sair
#       (comportamento já coberto por teste unitário, mas vale confirmar
#       visualmente no processo empacotado real);
#    f. reiniciar o worker após um `kill -9` (sem graceful shutdown) deve
#       mostrar eventos `processing` travados voltando para `pending`
#       (mesma lógica de `tests/unit/dreno-nao-perde-evento.test.ts`,
#       já validada em unidade — confirmar no processo real);
#    g. nenhum evento processado duas vezes nem perdido no ciclo completo
#       (comparar contagem antes/depois).
#
# Esse roteiro NÃO deve ser executado contra o banco de produção nem
# contra a VPS real — apenas Docker local ou um ambiente staging isolado.
```

Toda a lógica por trás desses critérios (reclaim de evento travado,
corte do claim após shutdown, drenagem do que já foi reclamado antes de
sair) já está coberta por teste unitário e passou nesta sessão — o que
falta é só a confirmação do comportamento dentro da imagem empacotada
real, que exige Docker.

## 7. Contrato do feed de monitoramento (já implementado e revisado)

Contrato completo documentado em
[`docs/runbooks/cutover-operational-monitoring.md`](cutover-operational-monitoring.md)
(seção "Fontes e contrato"). Resumo da revisão de segurança feita nesta
sessão sobre `scripts/cutover-monitor.mjs` e
`workers/agent-worker/cutover-db.ts`:

- Autenticação por token Bearer comparado com `timingSafeEqual` (sem
  vazamento por timing), token de 43–128 caracteres exigido por regex.
- Consulta ao Postgres roda em transação **somente leitura**, com
  `statement_timeout`, `lock_timeout` e `query_timeout` curtos, usando
  uma conexão **ociosa** do pool já existente do worker — rejeita a
  amostra se não houver conexão livre, nunca abre credencial nova.
- Socket Unix do worker exige diretório de dono igual ao processo e
  modo `0700` (sem leitura/escrita por grupo/outros) antes de escutar.
- Feed HTTP do agregador só aceita `GET /cutover-health`, sem query
  string, sem CORS, sem dados pessoais nem mensagens de erro de
  dependências no corpo da resposta.
- Validação de ambiente (`readConfig`) impede misturar `projectRef` de
  produção com ambiente não-produção e vice-versa, e exige que o scrape
  token do Caddy (quando usado) seja diferente do token do feed.
- Nenhum código novo expõe porta pública nem cria role/grant no banco.
- **Nenhuma mudança foi necessária** — a implementação já atende aos
  requisitos de ausência de exposição pública indevida e ausência de
  dados sensíveis.

## 8. Configuração candidata do Caddy (preparada, não aplicada)

Diff exato em
[`docs/runbooks/caddy-cutover.patch`](caddy-cutover.patch) e
procedimento completo (ativação, simulação de 200/403/503/502,
rollback) na seção "Caddy: configuracao candidata, nao aplicada" do
runbook principal. Pontos chave:

- Porta dedicada `9188`, bind `127.0.0.1:9188:9188` no override privado
  — nunca `0.0.0.0`.
- Scrape exige header `X-Cutover-Scrape-Token` igual a
  `${CUTOVER_CADDY_SCRAPE_TOKEN}`; sem token, não valida nem recarrega
  o Caddyfile.
- Aplicar sempre numa **cópia revisada** do Caddyfile, nunca no arquivo
  em uso.
- Rollback: restaurar a configuração anterior, retirar a porta/segredo
  do override, reconferir TLS e rotas públicas.
- **O Caddy real nunca foi tocado nesta sessão.**

## 9. Dependências para integração com a guarda do Elev Studio

Não identificada nenhuma dependência de código entre este PR e o Elev
Studio/guarda nesta revisão — o feed de monitoramento é isolado
(processo Node opcional, só ativa com `CUTOVER_MONITOR_ENABLED=1`). Se
o handover original mencionava uma integração específica com arquivos
locais do Elev Studio (fora do alcance desta sessão cloud), ela precisa
ser conferida pela frente local, que tem acesso ao workspace Windows
citado no handover original.

## 10. Procedimento de publicação (preparado, não executado)

Mapa de gatilhos dos workflows do GitHub confirmado nesta sessão:

- **Build sem publicação**: todo `pull_request` em `publish-image.yml`
  constrói as 3 imagens mas **não** faz push ao GHCR (step de push tem
  `if: github.event_name != 'pull_request'`). É o que já rodou para o
  PR #100.
- **Publicação de imagem**: só em evento `push` (tag `v*` ou branch
  `main`). Nunca dispara a partir de um PR aberto.
- **Promoção do canal `stable`**: job `promover-stable`, só roda com
  `github.event_name == 'push' && github.ref_type == 'tag' &&
  startsWith(github.ref_name, 'v')` — ou seja, só quando uma tag de
  versão é empurrada, nunca em PR nem em push direto de branch.
- **Corte de release**: `release.yml`, `workflow_dispatch` abre o PR de
  release; o job `cortar-tag` (dispara em `push` — isto é, quando o PR
  de release é mergeado em `main`) cria a tag `vX.Y.Z`, que por sua vez
  aciona `publish-image.yml` com evento `push` de tag, publicando as 3
  imagens e promovendo `stable`.
- Nenhum desses gatilhos de publicação, promoção ou deploy foi
  acionado nesta sessão.

Operação definitiva (preparada para quando o usuário autorizar a
execução real — **não executar sem autorização explícita e janela
aprovada**):

1. Commit candidato: `6cf0d2176729999c5fdff41789b4da953088b5aa` (ou o
   HEAD atual do PR #100 após qualquer novo push — reconferir antes).
2. Imagem/digest: apurar após merge real, via
   `gh api repos/Elevstudio-Dev/ElevCRM/actions/runs/{id}` do run de
   `publish-image.yml` disparado pelo push/tag correspondente — não
   disponível antes do merge.
3. Serviços afetados: `worker` (novo processo `cutover-monitor`
   opcional embutido + socket Unix privado), `caddy` (nova porta 9188
   interna, token-gated), sem mudança no `app` nem no `scheduler` além
   da imagem.
4. Configuração/variáveis: `CUTOVER_MONITOR_ENABLED`,
   `CUTOVER_MONITOR_TOKEN`, `CUTOVER_MONITOR_PROJECT_REF`,
   `CUTOVER_MONITOR_ENVIRONMENT`, `CUTOVER_MONITOR_DB_SOCKET`,
   `CUTOVER_MONITOR_TRAFFIC_FILE` ou `CUTOVER_MONITOR_CADDY_METRICS` +
   `CUTOVER_MONITOR_CADDY_SERVER` + `CUTOVER_MONITOR_CADDY_TOKEN`,
   `CUTOVER_MONITOR_DISK_PATH`, `CUTOVER_MONITOR_APP_HEALTH` (ver
   `readConfig` em `scripts/cutover-monitor.mjs` para a validação
   exata de formato de cada uma). Nenhum valor real deve ir para este
   documento nem para o repositório.
5. Janela operacional: a definir com o usuário — recomenda-se fora de
   horário de pico, com pelo menos um ciclo completo de observação
   (pico + regime habitual + evento real) conforme critério de
   amostragem do runbook (≥60 amostras válidas e distintas por regime,
   ~15 min a cada 15 s).
6. Encerramento gracioso: `docker compose -f docker-compose.prod.yml
   stop -t 45 worker` (ou o prazo real de `SHUTDOWN_GRACE_MS` se maior)
   antes de recriar o worker com a nova imagem.
7. Ativação do feed: `CUTOVER_MONITOR_ENABLED=1` só após o worker subir
   com a imagem nova; validar `/cutover-worker-health` via socket antes
   de liberar o feed externo.
8. Túnel SSH: usar o túnel já padrão da operação (porta local →
   `127.0.0.1:8788` do agregador na VPS) — nunca expor a porta
   publicamente.
9. Validação: simular os códigos 200/403/503/502 descritos no runbook
   de Caddy; confirmar `GET /cutover-health` retorna `valid: true` com
   todas as fontes `ok`.
10. Baseline: registrar ao menos um ciclo completo de métricas antes de
    considerar a operação "normal" — ver piso de amostragem do runbook.
11. Critérios de interrupção: qualquer fonte `unavailable` persistente,
    `errorRate` do Caddy fora do baseline, fila/automação com idade
    crescente sem recuperação, ou falha do próprio worker em subir.
12. Reversão: parar o monitor (`CUTOVER_MONITOR_ENABLED=0` e recriar o
    worker), remover a porta 9188 e o segredo do override do Caddy,
    restaurar o Caddyfile anterior, confirmar TLS e rotas públicas.

## 11. Riscos residuais

- A causa raiz exata da instabilidade do runner do GitHub Actions
  (`startup_failure` na primeira tentativa de rerun do job de build da
  imagem do app) não foi determinada — pode ser normal variabilidade
  de infraestrutura do GitHub. Se voltar a ocorrer de forma persistente
  (não só uma vez), vale abrir um ticket de suporte do GitHub Actions
  em vez de assumir que é o código.
- A homologação funcional do worker empacotado (seção 6) depende de
  Docker local ou staging — não foi (e não podia ser) validada nesta
  sessão cloud.
- Nenhuma mudança de Caddy real foi testada contra tráfego de produção
  — a configuração candidata é teórica/revisada por código, não testada
  em runtime real.
- Dependências com o Elev Studio/guarda mencionadas no handover
  original não foram localizadas no código deste PR; se existirem,
  estão em arquivos locais fora do alcance desta sessão.

## 12. Próxima ação exata

1. **Já confirmado nesta sessão**: CI 100% verde no head atual do PR
   #100 (`ab66ca5`). Reconferir só se houver push novo:
   `gh api repos/Elevstudio-Dev/ElevCRM/pulls/100 --jq .head.sha` e
   depois `gh api repos/Elevstudio-Dev/ElevCRM/commits/<sha>/check-runs`.
2. Se o build do Next (Docker ou fora) voltar a falhar no mesmo ponto
   de forma **persistente** (falhando de novo mesmo após um rerun —
   nesta sessão, toda falha se resolveu no rerun imediato, então isso
   ainda não aconteceu), considerar a migração para `next/font/local`
   descrita na seção 4, com o escopo exato de arquivos/famílias já
   levantado, preservando a identidade visual, e com validação visual
   num ambiente que tenha navegador antes de empurrar.
3. Executar a homologação funcional do worker (seção 6) em Docker local
   ou staging, usando os comandos e critérios de aceite documentados.
4. Com homologação funcional do worker confirmada, revisar o PR #100
   com o usuário para decidir sobre o merge (fora do escopo desta
   sessão — **não fazer merge sem autorização explícita**).
5. Só depois do merge e com autorização explícita de janela
   operacional, seguir o procedimento de publicação da seção 10.
