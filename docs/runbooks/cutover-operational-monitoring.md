# Feed operacional do corte

O monitor e um processo Node opcional, separado do CRM, do scheduler e do
worker. Sem `CUTOVER_MONITOR_ENABLED=1` ele sai sem abrir porta ou conectar
ao banco. Nao faz migracao, nao publica no Caddy e nao requer socket Docker.

## Fontes e contrato

- Agregado privado do worker: conexoes de clientes no banco, sessoes aguardando
  locks na instancia, fila pendente (inclui agendados), jobs prontos/em execucao,
  idade do mais antigo pronto e jobs em estado `failed`/`dead`. O executor
  pode acompanhar a evolucao por amostras sucessivas; nao derivar taxa de
  falha dessa contagem, pois ela tambem muda com a poda.
- `cron_jobs`: automacoes habilitadas ja vencidas, idade da mais antiga e
  registros com erro cujo estado foi atualizado nos ultimos 15 minutos.
  `webhook_events_log`: desfechos processados/com erro em 15 minutos
  pela data de processamento, ou de recebimento se a rota nao registra
  o desfecho. A idade do registro mais antigo ainda em `received` nao
  representa backlog em provedores que usam esse estado como arquivo.
- `/api/v1/health`: probe HTTP mais status de Supabase, Redis e WAHA.
  O socket privado do worker prova que o processo esta respondendo e
  a consulta agregada confirma o banco, sem acesso a porta TCP
  de `/healthz` nem detalhes de sessoes. Uma resposta HTTP 200 degradada nao passa.
- Linux: utilizacao de CPU em amostra de 250 ms, memoria por `MemAvailable`
  e ocupacao calculada pelos blocos disponiveis no filesystem configurado.
- Caddy: delta de respostas da rota externa `subroute`, com
  label do host do CRM obrigatorio em producao. `errorRate` e a fracao de
  respostas 5xx. Nao se usa contador do admin, health check nem ausencia de
  trafego como substituto da taxa. A primeira leitura, reset, amostra insuficiente
  ou fonte ausente devolvem 503. [Metricas oficiais do Caddy](https://caddyserver.com/docs/metrics).

`GET /cutover-health` retorna `contractVersion: 1`, `environment`,
`projectRef`, `sampledAt` (instante mais antigo entre as fontes),
`valid`, `sources`, `unavailable` e, se valido, `metrics`. Contagens
sao inteiros; idades e latencia sao ms; pressoes e taxa sao frações
entre 0 e 1. Cada amostra tem validade maxima de 60 s. A coleta usa
uma conexao, amostragem a cada 15 s, teto de 4,2 s e nao sobrepoe coletas.
Token Bearer aleatorio, acesso local, sem query string, sem CORS, sem
informacoes pessoais ou mensagens de erro das dependencias na resposta.
O agregador nao tem credencial de banco. A consulta usa uma conexao
ociosa do pool existente do worker, em transacao somente leitura com
limites SQL. Se nao houver conexao ociosa, rejeita a amostra. Nao cria
roles, grants ou objetos de banco.

## Publicacao futura (nao executada)

1. Confirmar a versao ativa, revisar o PR e verificar o custo das
   consultas com volume representativo. Recriar somente o worker com
   a imagem revisada e com um diretorio dedicado ao socket Unix, modo
   0700, pertencente ao UID nao-root compartilhado com o monitor. Monte
   esse diretorio no worker e no monitor; nao monte outras pastas do
   worker. Injete no worker `CUTOVER_MONITOR_ENABLED=1`,
   `CUTOVER_MONITOR_ENVIRONMENT`, `CUTOVER_MONITOR_PROJECT_REF`,
   `CUTOVER_MONITOR_TOKEN` e `CUTOVER_MONITOR_DB_SOCKET`. O worker
   valida o host da API e a conexao preexistente contra a referencia;
   nao coloque sua credencial na configuracao do monitor.
   Na janela aprovada, com o Compose existente e um override privado
   do worker apontando para o digest revisado, confira que o override
   afeta somente `worker` e que nao publica portas:
   `docker compose -f docker-compose.prod.yml -f compose.cutover.yaml config --services`.
   Confirme a imagem anterior por digest, o UID do worker, a permissao
   do diretorio e o entrypoint em Linux descartavel. Defina
   `stop_grace_period` maior do que `SHUTDOWN_GRACE_MS` no override.
   A imagem nao define `USER`: o override precisa de `user: "UID:GID"`
   nao-root no servico `worker`, com o UID numerico conferido e igual
   ao dono de modo 0700 da pasta dedicada do socket.
   Use `entrypoint: ["node", "--import", "tsx"]` e
   `command: ["workers/agent-worker/main.ts"]` no override: o entrypoint
   padrao baseado em pnpm tentou baixar o gerenciador como UID nao-root
   no ensaio offline. Verifique o Node como PID 1 no artefato candidato.
   A primeira parada usa o Compose original: `docker compose
   -f docker-compose.prod.yml stop -t 45 worker` somente se os 45 s
   excederem o prazo efetivo da configuracao real. Se nao houver
   encerramento normal, nao avance. So entao: `docker compose
   -f docker-compose.prod.yml -f compose.cutover.yaml up -d --no-deps
   --no-build worker`. Confira prontidao, fila e retomada dos jobs.
2. Em Linux, execute `node scripts/cutover-monitor.mjs` sob usuario de
   servico sem root, com Node 22+ e dependencias congeladas do repositorio.
   Use o mecanismo de segredos do operador; nao coloque valores no comando,
   Git ou logs. Defina:
   - `CUTOVER_MONITOR_ENABLED=1`, `CUTOVER_MONITOR_ENVIRONMENT=production`
     e `CUTOVER_MONITOR_PROJECT_REF` com a referencia oficial.
   - `CUTOVER_MONITOR_TOKEN`: 32 bytes aleatorios em base64url (sem padding).
   - `CUTOVER_MONITOR_DB_SOCKET`: caminho absoluto do socket no diretorio
     privado compartilhado. Nao configure DSN, segredo do Supabase ou
     permissoes adicionais no monitor.
   - `CUTOVER_MONITOR_APP_HEALTH`: URL do health oficial do CRM.
   - `CUTOVER_MONITOR_DISK_PATH`: caminho legivel no volume que hospeda o
     Docker do CRM. Nao monte /, o socket Docker ou volumes de dados.
   - **Uma** fonte HTTP: `CUTOVER_MONITOR_CADDY_METRICS` apontando a
     um endpoint **apenas de metricas** em loopback e
     `CUTOVER_MONITOR_CADDY_SERVER` com o label confirmado e
     `CUTOVER_MONITOR_CADDY_TOKEN` separado do token do feed, ou
     `CUTOVER_MONITOR_TRAFFIC_FILE` com snapshot JSON atualizado
     atomicamente por um coletor confiavel existente. O arquivo privado
     contem apenas `projectRef`, `environment`, `sampledAt`, `requests`,
     `errors`, sendo os dois ultimos contagens do mesmo intervalo.
   - `CUTOVER_MONITOR_MIN_TRAFFIC_REQUESTS`: minimo de requisicoes por
     janela de coleta, obrigatorio em producao. Fixar com o operador apos
     observar o ruido das sondas e o volume por horario. Se a janela
     nao tiver volume suficiente, o feed devolve 503 em vez de interpretar
     ausencia de erros como saude. O feed valido entrega tambem os dois
     contadores para auditoria do denominador.
3. Se empacotado em container, avaliar rede host no Linux para manter o
   bind em 127.0.0.1 real. Nao publicar uma porta em 0.0.0.0. A configuracao
   atual mostrada da VPS nao demonstrou contadores HTTP de trafego
   utilizaveis. Habilita-los no Caddy exigiria aprovacao e ensaio separados.
   Sem isso, um probe leve no health existente acompanha disponibilidade
   e latencia, mas nao comprova taxa real nem autoriza o corte sozinho.
4. Tunel temporario por usuario SSH restrito, sem shell operacional, com
   encaminhamento local e destino permitido apenas em `127.0.0.1:8788`:
   `ssh -N -T -o ExitOnForwardFailure=yes -L 127.0.0.1:8788:127.0.0.1:8788 USUARIO@VPS`.
   A partir do mesmo terminal da guarda, use
   `http://127.0.0.1:8788/cutover-health`. Forneca o token pelo
   mecanismo seguro do executor. Verifique 401 sem token, duas janelas
   confirmadas com o token e 503 se a coleta perder uma fonte.
5. Recolha baseline em horario normal e no pico, com volume da janela,
   p95 de latencia, backlog e idade, contagem de falhas e folga de recursos.
   Calibre `limits` no plano privado antes de aprova-lo; nao use os valores
   dos testes como limites de producao. Se faltar indicador, amostra expirar,
   uma dependencia degradar ou o limite estourar, nao iniciar outro lote.
   Ajuste o prazo do polling da guarda para cobrir uma coleta fria
   (superior a 4,2 s); a guarda continua verificando o health publico.
   Use cadencia de 15 s e ao menos um ciclo operacional completo, com
   coleta no pico, no regime habitual e durante eventos/automacoes reais.
   Como piso de amostragem, capture ao menos 60 amostras validas e
   distintas de cada regime que autorizara o corte (15 minutos a 15 s);
   estenda a observacao se houver lacunas, pouco volume ou carga atipica.
   Esse piso nao define um limite operacional. Recupere a cobertura e
   confirme a normalizacao da fila antes de retomar; reconcilie qualquer
   checkpoint incerto e mantenha os mesmos limites aprovados.

A primeira ativacao exige recriar o **worker**, com parada graciosa no
fluxo de deploy existente; pode haver uma pausa na tomada de novos jobs.
Nao executar durante o corte. Confirmar continuidade e impacto em uma
janela separada e aprovada. O monitor separado, por si so, nao exige
recriar o app, o scheduler, WAHA ou Caddy. Mudancas futuras na coleta do
Caddy podem exigir recarga. Para desativar, encerre o monitor e o tunel
e revogue o token. Para voltar ao worker anterior, remova so o override,
confira o digest anterior e use `docker compose -f docker-compose.prod.yml up -d
--no-deps --no-build worker` em janela aprovada. Sem o feed, a guarda
deve recusar novas gravacoes.

## Caddy: configuracao candidata, nao aplicada

Preferir agregador existente com contadores reais. As evidencias anteriores
da VPS nao mostram contadores HTTP nem logs de acesso utilizaveis.
Se for necessario alterar o Caddy, a mudanca candidata nao toca a rota
publica nem a API administrativa:

```diff
 {
     email {$ACME_EMAIL}
+    metrics {
+        per_host
+    }
 }
+http://:9188 {
+    @scrape {
+        path /metrics
+        header X-Cutover-Scrape-Token {$CUTOVER_CADDY_SCRAPE_TOKEN}
+    }
+    route {
+        metrics @scrape
+        respond 404
+    }
+}
```

Em override privado, acrescente ao Caddy apenas `127.0.0.1:9188:9188`
e o segredo especifico do scrape. Nao exponha `2019`, nao publique em
`0.0.0.0` no host e nao habilite logs de acesso. Confirme isolamento de
outras redes. Nao deixe token vazio, nao mostre config expandida e nao
registre headers. Sem novos logs de requisicao, a retencao fica apenas
nas amostras agregadas privadas. A cardinalidade afeta a memoria do
proxy; verificar um unico host, tamanho da resposta e disco livre.

Aplique primeiro [o diff exato](caddy-cutover.patch) em uma copia revisada
do Caddyfile, nunca no arquivo em uso durante a preparacao. O override
deve exigir `${CUTOVER_CADDY_SCRAPE_TOKEN:?token obrigatorio}` e validar
o formato base64url em privado antes de executar Compose. Sem o token,
nao valide nem recarregue o Caddyfile.

Simular 200, 403, 503 do app e 502 gerado pelo proxy, conferir
`subroute`, um contador por resposta e 404 sem token. Mudanca de porta
Docker pode exigir recriar o Caddy e interromper brevemente o proxy;
nao usar sem janela e aprovacao separadas. Para reverter, restaurar
configuracao, retirar porta/segredo, conferir TLS e rotas publicas.

O endpoint de scrape fica em outro servidor/porta e nao entra no
denominador. O histograma de `subroute` nao tem label de caminho: sondas
do health feitas pelo host publico ainda entram na contagem. Nao
subtraia estimativas. Use fonte externa com exclusao comprovada se
necessario, ou calibre o piso acima do ruido das sondas e exclua janelas
sem trafego representativo. Reset, perda de serie ou janela abaixo do
piso invalida a amostra; nao reutilize a taxa antiga.

Sem 5xx, health, progresso da fila, conexoes, locks e capacidade ainda
permitem observacao conservadora, mas nao veem falhas especificas de
rotas. Uma operacao excepcional sem 5xx exigiria aprovacao explicita,
fingerprint separado e cobertura demonstrada de rotas criticas.
