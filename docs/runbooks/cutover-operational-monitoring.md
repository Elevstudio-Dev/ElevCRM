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
- Caddy: delta de respostas de um so servidor/handler reverse proxy, com
  label do host do CRM obrigatorio em producao. `errorRate` e a fracao de
  respostas 5xx. Nao se usa contador do admin, health check nem ausencia de
  trafego como substituto da taxa. A primeira leitura, reset, janela vazia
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
   `docker compose -f compose.yaml -f compose.cutover.yaml config --services`.
   Em seguida: `docker compose -f compose.yaml -f compose.cutover.yaml
   up -d --no-deps --no-build worker`. Use os nomes reais dos arquivos
   do host e confira prontidao, fila e retomada dos jobs antes de iniciar
   o monitor.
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
     `CUTOVER_MONITOR_CADDY_SERVER` com o label confirmado, ou
     `CUTOVER_MONITOR_TRAFFIC_FILE` com snapshot JSON atualizado
     atomicamente por um coletor confiavel existente. O arquivo privado
     contem apenas `projectRef`, `environment`, `sampledAt`, `requests`,
     `errors`, sendo os dois ultimos contagens do mesmo intervalo.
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

A primeira ativacao exige recriar o **worker**, com parada graciosa no
fluxo de deploy existente; pode haver uma pausa na tomada de novos jobs.
Nao executar durante o corte. Confirmar continuidade e impacto em uma
janela separada e aprovada. O monitor separado, por si so, nao exige
recriar o app, o scheduler, WAHA ou Caddy. Mudancas futuras na coleta do
Caddy podem exigir recarga. Para desativar, encerre o monitor e o tunel
e revogue o token. Para voltar ao worker anterior, remova so o override,
confira o digest anterior e use `docker compose -f compose.yaml up -d
--no-deps --no-build worker` em janela aprovada. Sem o feed, a guarda
deve recusar novas gravacoes.
