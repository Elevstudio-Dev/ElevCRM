# Changelog

Todas as mudanças relevantes deste projeto são documentadas aqui.

O formato segue [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e o versionamento segue [SemVer](https://semver.org/lang/pt-BR/).

Se você roda o Elev CRM numa VPS, **leia a seção da versão para a qual está atualizando antes de rodar `bash update.sh`**. Mudanças que exigem ação manual aparecem sob **⚠️ Requer atenção**.

## [Não lançado]

## [1.39.1] — 2026-12-07

### Corrigido

- **Funil: um contato não ganha mais dois cards abertos no mesmo funil** Alguns contatos apareciam duplicados no funil, com dois cards abertos ao mesmo tempo. Três vezes isso aconteceu porque duas mensagens do mesmo contato chegaram juntas e cada uma criou um card; nos demais, um card ganho ou perdido foi reaberto (ao voltar para uma etapa ativa) enquanto outro já estava aberto, ou alguém criou um card à mão para quem já tinha um. Agora o próprio banco não deixa existir dois cards abertos do mesmo contato no mesmo funil. Quando duas mensagens disputam, fica um só. Ao criar ou reabrir à mão, a tela explica que o contato já tem um negócio aberto e pede para unir ou fechar o outro antes. Quando a mesma pessoa preenche de novo um formulário de captação, o envio passa a ser anexado ao card que já está aberto (a recusa de consentimento e o pedido de revisão aparecem na linha do tempo dele, e o envio fica no registro de captação como duplicado) em vez de criar um segundo card. Uma regra de automação que mandava criar um card para quem já tem um aberto passa a ser registrada como "pulada", não como erro. Cards ganhos e perdidos continuam podendo ser vários, como histórico. Os pares que já existiam em produção foram unidos antes desta versão, com o histórico dos dois cards preservado no que ficou.

## [1.39.0] — 2026-12-04

### Adicionado

- **Inbox: editar uma mensagem de WhatsApp já enviada** Nas mensagens de texto que a equipe enviou pelo WhatsApp, passa a aparecer um lápis ao passar o mouse sobre a bolha. Ele abre uma caixa com o texto atual para corrigir. A troca vale até 15 minutos depois do envio (o limite é do próprio WhatsApp) e só é gravada no CRM depois que o WhatsApp aceita a edição; se ele recusar, a mensagem continua como estava e a tela explica o motivo. A bolha editada mostra "editada", o texto anterior fica guardado na própria mensagem e a edição entra na auditoria (sem copiar o conteúdo). Não é possível editar mensagem com mídia, modelo ou marcação de pessoas em grupo.

- **Inbox: as ligações do cliente aparecem na conversa** Quando o cliente liga pelo WhatsApp, a conversa passa a mostrar uma linha discreta no meio das mensagens: "Ligação de voz (ou de vídeo) do cliente", com a hora e, quando o WhatsApp informa, se foi atendida em outro aparelho ou se terminou sem ser atendida. O WhatsApp não informa duração, nem ligações feitas por nós, então o CRM mostra apenas o que é certo. As ligações aparecem sem recarregar a tela e seguem a mesma regra de quem pode ver a conversa. Ligações de grupo e de números sem conversa aberta não geram linha. A atualização recria o contêiner do WAHA para passar a receber esses eventos (a conexão do WhatsApp volta sozinha).

- **Inbox: enviar e ver localização no WhatsApp** No menu de anexar do campo de resposta há a opção "Localização": a pessoa cola um link do Google Maps ou as coordenadas, ou usa a localização do próprio aparelho, pode dar um nome ao lugar e conferir o ponto no mapa antes de enviar. A localização que o cliente manda pelo WhatsApp passa a aparecer na conversa como um cartão com o nome, o endereço e um botão para abrir no mapa (também nas conversas importadas do histórico). A opção só aparece nos canais que sabem enviar localização. O ponto "sem GPS" (0, 0) e coordenadas fora da faixa são recusados.

## [1.38.2] — 2026-12-03

### Corrigido

- **Quando o áudio não grava ou não sobe, a tela diz o motivo em vez de "Erro inesperado"** Ao gravar um áudio pelo CRM, qualquer problema com o microfone (permissão bloqueada no navegador, microfone ausente, em uso por outro programa, navegador sem gravador, página sem conexão segura) aparecia apenas como "Erro inesperado. Tente novamente.", sem dizer o que fazer. Agora a mensagem explica o motivo e como resolver (por exemplo, permitir o microfone no cadeado ao lado do endereço). O envio do arquivo de áudio também passa a avisar com clareza quando falta conexão com o servidor ou quando o servidor responde algo fora do esperado, com o código da resposta para o suporte.

## [1.38.1] — 2026-12-03

### Corrigido

- **A IA não responde mais duas vezes à mesma mensagem quando o cliente escreve de novo enquanto ela está respondendo** Quando o cliente mandava duas mensagens em sequência ("Ok" e, segundos depois, "Ok obrigado"), a IA começava a responder à primeira e, com a segunda já chegando, dois trabalhos respondiam à mesma coisa, às vezes com o mesmo texto. Agora, antes de enviar cada mensagem, a IA confere se o cliente escreveu de novo: se sim, descarta o rascunho velho e quem responde, uma vez só e lendo a conversa inteira, é o trabalho da mensagem mais nova. O que a IA já tinha enviado fica; só o que ainda não saiu é descartado.

## [1.38.0] — 2026-12-02

### Adicionado

- **Arquivar pergunta se o cliente foi ganho ou perdido, e o cliente perdido recebe uma despedida automática** O botão **Arquivar** do inbox agora pergunta como o atendimento terminou: **cliente ganho (atendimento finalizado)** ou **cliente perdido**. No perdido, abre a lista de motivos da perda (a mesma do funil) e uma caixa **"Enviar mensagem de despedida ao cliente"**, já marcada, que mostra o texto exato que o cliente vai receber: "Vamos encerrar o seu atendimento por aqui. Se tiver interesse em algum outro momento, é só entrar em contato novamente. Obrigado!". Ganho não envia nada. O desfecho também fecha os negócios abertos do contato (ganho ou perdido, com o motivo).

  **Marcar como perdido no funil** passa a arquivar a conversa do cliente e a mandar a mesma despedida (a caixa também aparece no diálogo do funil, e dá para desmarcá-la).

  A despedida nunca sai para grupos, contatos bloqueados, anonimizados ou marcados como fora do funil, nem para quem nunca escreveu na conversa, e não sai duas vezes em 7 dias. Se ela não puder sair (número desconectado, janela da Meta fechada), a conversa fica arquivada do mesmo jeito e a tela avisa.

  **Conversa arquivada reabre sozinha quando o cliente escreve de novo** (até aqui nada reabria: o cliente escrevia numa conversa que ninguém via na fila). Vale só para conversas individuais e só para mensagem nova; importar histórico antigo não reabre nada. Migration 0237, aditiva.

## [1.37.0] — 2026-12-02

### Adicionado

- **Inbox: clique com o botão direito na conversa, "marcar como não lida" e "marcar como aguardando equipe"** Na lista do Inbox, o clique com o botão direito numa conversa abre um menu com as ações do dia a dia: transferir (para uma pessoa ou, quando a empresa tem setores, para um setor), lembrar mais tarde, marcar como aguardando equipe e marcar como não lida. As duas marcações também entram no menu "Opções" do cabeçalho da conversa. "Marcar como aguardando equipe" faz a conversa aparecer no bloco roxo do topo da Fila e no selo da lista, como se a IA tivesse passado o pedido para a equipe; quando uma pessoa responde, a marca sai sozinha, e o mesmo menu traz "Tirar de aguardando equipe" para desfazer à mão. "Marcar como não lida" devolve a bolinha de mensagem nova.

### Alterado

- **Funil: abre direto quando só há um, e o quadro rola sozinho nas bordas ao arrastar um card** Quando a empresa tem um funil só, clicar em "Funis" no menu abre direto o quadro dele; a lista de funis (onde se cria, renomeia e importa) continua a um clique, em "Todos os funis" no topo do quadro. Ao arrastar um card, chegar com o mouse perto da borda direita ou esquerda do quadro faz as colunas rolarem sozinhas, para levar o card da primeira à última etapa numa arrastada só. O card cai na coluna que está sob o mouse, não na que estava ali antes da rolagem.

## [1.36.1] — 2026-12-02

### Corrigido

- **Atualizar o sistema não devolve mais conversa lida para "não lida"** A cada atualização da VPS, o banco refazia o número de mensagens não lidas de todas as conversas, contando as que o cliente mandou depois da última resposta. Quem já tinha aberto e lido uma dessas conversas via o contador voltar, e o "marcar como não lida" feito à mão numa conversa já respondida sumia. O número agora só muda quando acontece algo de verdade: mensagem nova do cliente soma, resposta da equipe zera, abrir a conversa lê, e marcar como não lida acende.

## [1.36.0] — 2026-12-02

### Alterado

- **Fila em três blocos: equipe, pessoa e IA** A Fila do Inbox agora mostra, um sob o outro, "Aguardando a resposta da equipe" (o que a IA passou para a equipe e ninguém respondeu, em destaque roxo), "Precisam de uma pessoa" (a fila de sempre, por tempo de espera) e "Com a IA" (as conversas que o automático conduz, para a atendente acompanhar e assumir na hora certa). Os três cabeçalhos aparecem sempre. A visão "Automático" saiu do menu, porque agora ela é o terceiro bloco da Fila; o número da Fila continua contando só quem espera uma pessoa.

## [1.35.0] — 2026-12-01

### Adicionado

- **Tag "anúncio" em quem veio de anúncio** Todo contato que chega por um anúncio da Meta ou do Google ganha a tag "anúncio", e o cartão dele no funil também. Quem já tinha chegado por anúncio antes desta versão recebe a tag na atualização. Se a equipe tirar a tag de alguém, ela não volta sozinha.

### Corrigido

- **WhatsApp: versão do WAHA que o WhatsApp aceita** Desde 30/11/2026 o WhatsApp recusa o WAHA 2026.7.2: a sessão cai com "Connection Failure" antes do QR, para qualquer número, e o QR fica carregando sem aparecer. A instalação nova passa a usar a 2026.10.1. Na atualização, quem ainda está na 2026.7.2 é trocado para a 2026.10.1, e qualquer outra versão escolhida pelo dono fica como está. Os números já pareados voltam sem precisar ler QR de novo.

## [1.34.9] — 2026-11-30

### Corrigido

- **Inbox: a busca acha a conversa por qualquer mensagem** A busca do Inbox prometia "nome, telefone ou mensagem", mas só olhava a última mensagem de cada conversa. Agora ela procura em todas as mensagens da conversa (a partir de 3 letras), além do nome, do telefone e da prévia.

## [1.34.8] — 2026-11-30

### Corrigido

- **Campanhas: a foto não sai mais sozinha** A arte da campanha agora vai logo depois da mensagem escrita pela IA, e só se essa mensagem saiu. Antes ela ia primeiro. Quando a IA falhava (por exemplo, sem crédito no provedor) ou o envio do texto era adiado pela janela anti-bloqueio do número, o paciente recebia só a foto. Agora, se o texto não sai, nada sai, e a fila tenta o envio inteiro de novo.

  O horário da campanha também passa a respeitar a janela de envio do número escolhido (hora de início e fim, e domingo): a prévia avisa quando o horário pedido foi ajustado, e a criação recusa horário que não cruza com a janela. A retomada usa a janela vigente.

## [1.34.7] — 2026-11-27

### Adicionado

- **Inbox: selo roxo \"Aguardando equipe\" quando a IA passa um pedido para a equipe** Quando o agente abre um caso para a equipe (`open_human_case`, por exemplo para agendar), a conversa mostra o selo roxo "Aguardando equipe" na lista do inbox e no cabeçalho da conversa. Passando o mouse, aparece desde quando o caso espera. O selo some quando uma pessoa da equipe manda mensagem naquela conversa: o caso é resolvido ali mesmo, com o registro de quem respondeu, igual ao que a tela de Casos grava. Mensagem da IA, de automação ou de campanha não fecha o caso. Nada muda para quem não liga os casos no agente. O inbox também ganhou a aba "Aguardando equipe", no menu de visões, que junta essas conversas, inclusive as que a IA continua atendendo e que por isso não aparecem na Fila.

## [1.34.6] — 2026-11-26

### Adicionado

- **Campanhas: imagem antes da mensagem da IA** A tela de nova campanha ganhou o campo "Imagem (opcional)". A arte (JPG, PNG ou WEBP) é preparada no servidor: WEBP vira JPG, a imagem é reduzida a no máximo 1600 px e perde os metadados. Ela fica guardada uma vez na pasta de campanhas da organização, no armazenamento privado. Na vez de cada pessoa, a imagem é enviada primeiro, sem legenda, e em seguida a mensagem escrita pela IA, que sabe que a arte já foi. A imagem é copiada para a pasta da conversa de quem recebe, porque o envio só aceita arquivo da própria conversa. Uma nova tentativa não manda a imagem duas vezes. Quem está com atendimento humano ou pediu para sair não recebe a imagem. O detalhe da campanha mostra a arte.

## [1.34.5] — 2026-11-26

### Adicionado

- **Campanhas: uma mensagem da IA para cada pessoa de uma lista por etiqueta** Nova tela "Campanhas" (menu do CRM e botão "Campanha" em Contatos, só para gestor ou acima). A equipe escolhe as etiquetas do público (recebe quem tiver todas), o número de WhatsApp de saída, o objetivo da mensagem e o ritmo: quantos por dia, intervalo entre um envio e outro, horário e dias da semana, no fuso da organização. Antes de agendar, a prévia mostra quantos recebem e quantos ficam de fora, e por quê: pediram para não receber, telefone fixo, sem celular válido, já em outro follow-up, equipe ou anonimizados. Ela mostra também quando sai o primeiro e o último envio.

  A IA escreve uma mensagem diferente para cada pessoa, sem inventar preço nem promoção, e termina com a opção de responder PARAR. Quem responde cai na conversa normal; quem escreve antes da própria vez sai da fila. A campanha usa o motor de follow-up, com a mesma cadeia de envio (bloqueio de quem pediu para sair, janela anti-bloqueio, LGPD). Cada campanha tem uma tela de acompanhamento por destinatário (agendado, enviado, respondeu, pediu para sair, falhou) e botões para pausar, retomar e cancelar. Número da API oficial é recusado, porque lá a primeira mensagem precisa de modelo aprovado. Campanhas não aparecem na lista de fluxos de follow-up.

## [1.34.4] — 2026-11-24

### Adicionado

- **Follow-up automático: lead de anúncio só entra depois da avaliação** O gatilho de silêncio de um fluxo de follow-up ganhou um parâmetro opcional, `leads_de_anuncio`, com a lista de etapas do funil (pelo identificador da etapa) em que um contato que veio de anúncio passa a poder entrar no follow-up automático. Enquanto o lead de anúncio não chega a uma dessas etapas, o varredor não o inscreve; quem não veio de anúncio segue como sempre. O follow-up agendado por uma pessoa da equipe (botão "Agendar follow-up" e inscrição manual) não passa por essa regra. Sem o parâmetro o comportamento é o de antes, então outras organizações e outros fluxos não mudam. A tela "Próximos a entrar na fila" usa a mesma regra.

### Corrigido

- **Follow-up: cabe uma sequência de 8 toques, cada um com a pergunta de saída** O limite de tamanho de um fluxo de follow-up (30 passos no caminho mais longo) e o freio do motor (80 passos por paciente) eram curtos para uma sequência de 8 toques em que cada mensagem é seguida por uma pergunta fixa ("posso continuar? responda PARAR"). Os dois limites subiram (48 passos no desenho do fluxo, 160 no motor), para que o fluxo possa ser publicado e a sequência não seja cortada no meio. Há teste do fluxo de 8 toques e a cerca do limite continua valendo.

## [1.34.3] — 2026-11-23

### Corrigido

- **Agenda: compromisso cancelado deixa de ser apagado do Google a cada 5 minutos** Quando um compromisso cancelado era apagado do Google Agenda, o CRM não conseguia gravar que a exclusão tinha terminado (a coluna de sequência não aceita vazio) e o erro era ignorado. O compromisso continuava na fila e o pedido de exclusão saía de novo a cada 5 minutos, sem aparecer erro em lugar nenhum. Agora a exclusão é registrada e o compromisso sai da fila. Há testes contra o banco real.

- **Agenda da secretária: o "sim" dela volta a atualizar a agenda** Na clínica, a agenda ficou mais de 24 horas sem atualizar e a IA de vendas parou de oferecer horários. Três defeitos em cadeia: quando a secretária trocava o paciente de um mesmo horário, gravar a agenda falhava por "horário repetido" e a tentativa morria; a pergunta do fim do dia e o lembrete do sistema chegavam por cima do resumo, e o "sim" que ela tinha dado antes deixava de ser lido; e um "sim" dado a tempo passava a contar como resumo vencido se fosse processado no dia seguinte. Agora a troca de paciente no mesmo horário é aplicada (o antigo sai antes de o novo entrar, e volta se a gravação falhar); um horário já ocupado por uma consulta marcada pela IA ou pela equipe não é tocado (se é o mesmo paciente, nada é dito; se é outra pessoa, a secretária é avisada na confirmação); o "sim" vale mesmo com mensagens automáticas no meio, com as 12 horas contadas até a hora em que ela respondeu; a agenda conta como conferida na hora da resposta dela, não na hora em que o sistema processou (um "sim" antigo atualiza a agenda, mas a IA só oferece horários enquanto essa conferência estiver dentro da validade); um resumo vencido de verdade é avisado como vencido; e, com um resumo esperando o "sim", o sistema não pergunta a agenda de novo, só lembra uma vez de confirmar, e avisa a Central se duas horas depois ainda não houver confirmação. Se o "sim" ainda assim não puder ser aplicado, a Central de avisos diz isso com o motivo e o que fazer. Para reaplicar uma resposta que já ficou para trás, há um script de operação descrito em `docs/runbooks/agenda-da-secretaria.md`. Há testes contra o banco real reproduzindo o caso de produção.

- **Agenda: compromisso criado pelo relato da secretária nunca vai ao Google Agenda** Os compromissos que a secretária conta pelo WhatsApp entram na agenda com o nome do paciente e nunca devem ir para o Google Agenda do profissional. Eles já nasciam marcados como "não enviar", mas editar o compromisso pela tela, ou o cancelamento feito pelo próprio relato, desfazia essa marca, e com o Google conectado o nome do paciente seria publicado no calendário. Agora a rotina que envia ao Google ignora esses compromissos, e ainda recusa e registra no log qualquer um que chegue até a hora de publicar por outro caminho. Nenhum caso foi encontrado em produção: a correção é preventiva. Há testes contra o banco real.

## [1.34.2] — 2026-11-19

### Corrigido

- **Follow-up: quem responde sai do fluxo, mesmo no meio de uma espera entre toques** Fluxos de follow-up com "cancelar ao responder" ligado só cancelavam quando o paciente estava no estado "aguardando resposta". Se o fluxo estava parado numa espera entre dois toques (1 a 7 dias, no fluxo de retomada de pacientes), qualquer resposta do paciente acordava a espera e o fluxo mandava o próximo toque na hora. Na clínica, um paciente que respondeu 5 vezes em 2 minutos recebeu 3 toques de follow-up por cima da conversa com a IA. Agora a resposta encerra o fluxo (resultado "respondeu") nos dois casos, e quem não usa "cancelar ao responder" continua como antes. Há testes contra o banco real, incluindo várias respostas seguidas.

## [1.34.1] — 2026-11-18

### Corrigido

- **Fila de follow-up com ritmo: corrige consulta que falhava em produção** Na 1.34.0, a consulta das inscrições recentes (que alimenta o intervalo entre pacientes, o limite por dia e a seção "Próximos a entrar na fila") pedia ao banco uma coluna de data que a tabela não tem. Com o ritmo ligado em um fluxo, a varredura de silêncio falhava a cada minuto e a seção "Próximos a entrar" respondia com erro. Fluxos sem ritmo não eram afetados. Agora a consulta usa a coluna certa (`started_at`) e há testes contra o banco real que reprovam se o nome estiver errado. A rota também passa a registrar a causa do erro em vez de responder em silêncio.

## [1.34.0] — 2026-11-17

### Adicionado

- **Fila de follow-up com intervalo entre pacientes e limite por dia** O follow-up por silêncio inscrevia **todos** os pacientes parados de uma vez, e o único freio era o ritmo de envio do canal. Agora o fluxo pode ter um **ritmo de entrada**: um paciente por vez, com um intervalo entre um e outro (por exemplo, de 3 a 9 minutos) e um limite de inscrições a cada 24 horas (por exemplo, 25). Quem está parado há mais tempo entra primeiro.

  Na aba **Fila** de Follow-ups aparece a seção **Próximos a entrar na fila**: a lista de quem vem a seguir, na ordem, com a hora prevista de cada um e quantos já entraram nas últimas 24 horas contra o limite. A hora é uma previsão: quem responder antes sai da lista e os seguintes adiantam.

  O ritmo é opcional e fica na configuração do gatilho de silêncio (`params.ritmo` com `min_minutos`, `max_minutos` e `limite_por_dia`). Fluxos sem ritmo continuam se comportando como antes.

### Corrigido

- **Salvar só o prompt de um rascunho do agente não apaga mais as ferramentas** Ao editar um rascunho de versão do agente pela API enviando só alguns campos (por exemplo, só o prompt), o sistema preenchia os campos que não vieram com os valores padrão e gravava por cima: as **ferramentas** voltavam para nenhuma, o limite de passos, o follow-up e as palavras de transferência para humano também. Agora o PATCH muda **apenas o que foi enviado**; o resto do rascunho fica como estava. Enviar um campo vazio de propósito (por exemplo, zero ferramentas) continua funcionando. Se nenhum dos campos enviados puder ser editado por essa rota, ela responde com erro claro em vez de falha interna.

## [1.33.0] — 2026-11-17

### Adicionado

- **Reserva de horário que a secretaria confirma pelo WhatsApp** Com a agenda da secretaria ligada, a IA deixa de marcar a consulta sozinha. Quando o paciente escolhe um horário, a IA pede o **nome completo** dele, **segura o horário por 15 minutos** (nenhum outro paciente o recebe como livre) e pergunta à secretaria, pelo WhatsApp: "Esse horário está livre? Responda SIM ou NÃO".

  - **"Sim"**: o sistema marca o compromisso de verdade e avisa o paciente com uma mensagem fixa de confirmação. A secretaria recebe um aviso de que ficou anotado.
  - **"Não"**: o paciente recebe uma mensagem fixa com até dois horários livres parecidos (um no mesmo dia, outro em outro dia), escolhidos pelo servidor. O horário recusado não é oferecido de novo até a agenda ser conferida outra vez.
  - **Sem resposta em 15 minutos**: o horário volta a ficar livre, o paciente recebe horários parecidos e a equipe é avisada na Central de avisos. Se não houver horário parecido, a equipe é chamada para combinar à mão.

  Só um "sim" ou "não" seco vale; "sim, mas só às 15h" não marca nada. A secretaria só recebe **uma pergunta de reserva por vez**, para o "sim" ter um único significado. Se o paciente não puder ser avisado (janela fechada, sem conversa), a equipe recebe o texto na Central de avisos em vez de o paciente ficar no escuro. Nada muda para organizações que não ligaram a agenda da secretaria: a IA continua marcando direto.

- **Tela para ligar a agenda da secretaria, em Configurações** Nova tela **Configurações → Agenda da secretaria** (gerente ou mais). Liga e desliga a agenda da secretaria, escolhe de quem é a agenda (o profissional que faz a avaliação), a duração da avaliação, os horários em que a IA pergunta como está a agenda (até seis) e os dias da semana. Antes disso, a única forma de ligar era editar o banco à mão.

  A tela também mostra **quem é a secretaria** (os contatos marcados com o papel "Secretaria") e se a IA consegue falar com ela: a IA só pergunta a quem já tem uma conversa com o número da clínica, então quem nunca mandou mensagem aparece como "Ainda sem conversa com o número", com a orientação de pedir que ela mande um "oi".

  As validades da agenda conferida (por quanto tempo a IA continua oferecendo horário depois que a secretaria confirmou) ficam fora da tela de propósito e são preservadas quando a tela salva. O dono da agenda precisa ser da equipe, com papel de atendente ou mais.

## [1.32.0] — 2026-11-17

### Adicionado

- **Agenda pela secretaria: o relato vira agenda, e a IA só oferece horário de agenda conferida** A agenda real de uma clínica pode viver num sistema que o CRM ainda não integra. Agora a secretaria pode contar como está o dia por mensagem, e a IA transforma o relato em compromissos e dias fechados no CRM, depois que a secretaria confere o resumo ("Entendi assim: ter 18/11, 14h Maria…"). O relato novo substitui o anterior só dentro dos dias que cobre e só no que um relato criou: compromissos marcados à mão ou pela IA de vendas nunca são tocados, e o que já passou fica como histórico. Os compromissos do relato nascem sem contato e não vão para o Google Agenda.

  Com a agenda da secretaria ativada (`settings.secretaria.ativa`), a ferramenta de horários livres da IA passa a exigir que a agenda tenha sido conferida há pouco: depois de 6 horas ela deixa de oferecer horários de hoje, depois de 24 horas deixa de oferecer qualquer horário e a IA avisa que a equipe confirma. A tela do operador não é afetada. Organizações que não ligam a secretaria não mudam em nada.

  Esta mudança entrega os dados e as regras (tabela de relatos, sincronização, atualidade da agenda). A conversa com a secretaria pelo WhatsApp chega na próxima versão.

- **A secretaria conta a agenda pelo WhatsApp e a IA a leva para o CRM, depois que ela confere** A mensagem de um contato marcado como **Secretaria** (ficha do contato, "Papel na equipe") deixa de cair no vazio e passa a ser tratada por uma conversa própria, separada do agente de vendas, que nunca atende a equipe. A secretaria escreve como a agenda está ("terça 14h Maria, 15h João; quarta fechado"), a IA lê o texto e devolve um resumo para conferir ("Entendi assim: ter 18/11: 14h Maria · 15h João…"). A agenda do CRM só muda quando ela responde **sim**; se ela corrigir, a IA relê e manda um resumo novo; se houver qualquer dúvida (hora sem dia, nome sem horário, dia fechado e marcado ao mesmo tempo), a IA pergunta em vez de adivinhar.

  Salvaguardas: só um "sim" inequívoco confirma ("sim, mas a Ana é às 15h" é uma correção, não uma confirmação); um resumo esperando há mais de 12 horas não vale mais; datas relativas ("amanhã", "quinta") são resolvidas com o relógio e o fuso da agenda, e a leitura recusa dias que já passaram; todas as respostas à secretaria são texto fixo e saem pela mesma cadeia de proteções de qualquer mensagem, que só libera o contato da equipe para esse tipo de mensagem. Nada muda para quem não ligar a agenda da secretaria (`settings.secretaria.ativa`, desligada por padrão).

  A conversa com a equipe **não conta no limite diário** do número: as mensagens da secretaria (e, adiante, do marketing) não são barradas pelo teto de aquecimento nem pelo limite diário e não gastam a cota do atendimento e do follow-up de vendas. A janela de horário e o espaçamento entre envios continuam valendo.

  A mensagem de quem tem papel de Marketing continua sem resposta nesta versão. As perguntas diárias à secretaria e a reserva de horário com confirmação chegam nas próximas versões.

- **Papel de contato: Secretaria e Marketing (a base para a IA conversar com a equipe)** Um contato da equipe agora pode ter um papel: **Secretaria** ou **Marketing**. Gerente e administrador definem pela ficha do contato (botão "Papel na equipe"). Quem tem papel fica "fora do funil" (não vira cliente, não entra em relatório de vendas), e a IA de vendas continua sem escrever para essa pessoa. A porta que se abre é só para o agente de bastidor, que fala com ela apenas sobre o papel (agenda para a secretaria, campanhas para o marketing), sempre passando pelos mesmos vetos de envio, inclusive opt-out.

  O banco garante as regras (não só a tela): papel só dos dois valores, quem tem papel tem de estar fora do funil, e só gerente ou administrador define o papel, mesmo numa chamada direta à API do banco. Esta mudança entrega a base; a agenda pela secretaria e as campanhas chegam nas próximas versões.

- **A IA pergunta à secretaria, três vezes por dia, como está a agenda** Com a agenda da secretaria ligada (`settings.secretaria.ativa`), a IA passa a **perguntar** à secretaria como está a agenda nos horários combinados — por padrão 08:30, 14:00 e 18:15, de segunda a sexta, no fuso da agenda (todos configuráveis pelo CRM em `settings.secretaria.perguntas` e `.dias`). A pergunta é um texto fixo, com o cumprimento do período e um exemplo de como contar a agenda, e vai pelo WhatsApp da clínica pela mesma cadeia de proteções de qualquer mensagem.

  Se ela não responde em 30 minutos, a IA **lembra uma vez**; se continua sem responder, o administrador recebe um aviso na **Central de avisos** ("A secretaria não respondeu à pergunta da agenda das 14:00"), com o efeito explicado: enquanto a agenda não for conferida, a IA deixa de oferecer horários aos pacientes. Se a secretaria ainda não tem nenhuma conversa com o número da clínica, o aviso diz exatamente isso e o que fazer.

  Salvaguardas: a mesma pergunta nunca sai duas vezes (nem com duas instâncias do agendador rodando juntas); se a agenda acabou de ser conferida, a pergunta é dispensada em vez de repetida; pergunta que ficou esperando na fila mais de duas horas (serviço parado) não é enviada depois — "bom dia" às 15h seria fora de propósito; o lembrete de uma pergunta que ela já respondeu não sai. O número de mensagens à secretaria não conta no limite diário do número da clínica.

  Nada muda para quem não ligar a agenda da secretaria. A reserva de horário com confirmação dela chega na próxima versão.

## [1.31.0] — 2026-11-16

### Adicionado

- **Backup local diário ligado por padrão e falha de cron deixa rastro (e o monitor avisa)** O `install.sh` e o `update.sh` agora ligam, no cron do servidor, o backup local diário do banco e das sessões do WhatsApp (03:02 UTC, 14 dias no disco da VPS, saída em `.backup.log`). Antes ele só existia se alguém pusesse a linha no crontab à mão — e numa instalação real o único backup eram os das atualizações, com mais de 100 horas. Os crons do scheduler deixaram de descartar a falha: cada falha escreve `scheduler: cron <rota> falhou (curl saiu com N)` no log do contêiner, sem o segredo. O monitor do servidor passou a avisar quando o último backup local tem mais de 30 horas e quando uma mesma rota de cron falha três vezes ou mais em 10 minutos. O backup **fora** da VPS continua exigindo o destino e a chave de cifra no `.env` (ver `docs/runbooks/operacao-24h.md`).

## [1.30.0] — 2026-11-11

### Adicionado

- **Puxar o histórico do WhatsApp de um contato e identificar o que veio de anúncio** Novo botão **Puxar histórico do WhatsApp** (menu Opções da conversa e painel do contato). Ele busca no WhatsApp as mensagens antigas daquele contato, grava as que o CRM ainda não tem e marca com *Veio de anúncio* a mensagem que carregava o clique do anúncio — a mais antiga também marca o contato como vindo de anúncio. Nada é enviado ao cliente, a IA e as automações não reagem a mensagens antigas (migration 0226), as não lidas não mudam e rodar de novo não duplica. Anexos antigos entram sem o arquivo. As mensagens que chegam daqui em diante de um clique de anúncio também passam a ser marcadas na conversa. Exige que o armazenamento de histórico do WAHA esteja ligado (`WAHA_NOWEB_STORE=1`, desligado por padrão): ver `docs/runbooks/historico-do-whatsapp.md`.

## [1.29.0] — 2026-11-11

### Adicionado

- **Botão para agendar um follow-up: a pessoa escolhe o dia e diz o que fazer, e a IA retoma a conversa nesse dia** Na conversa (menu Opções e painel do contato) há um novo botão, "Agendar follow-up". A pessoa escolhe o dia e a hora e escreve o que a IA deve fazer — por exemplo, perguntar se o cliente decidiu pelo clareamento e oferecer o horário de sábado. No dia marcado a IA retoma a conversa com o cliente seguindo essa instrução, que chega a ela como ordem da equipe. Cada cliente tem um follow-up marcado por vez; dá para ver o que está marcado e desmarcar na própria conversa. Quem atende (atendente em diante) pode marcar e desmarcar; antes só o gestor podia desmarcar um retorno.

### Corrigido

- **Atualizar uma instalação existente para a 1.28.0 agora cria a coluna das conversas da Meta** A 1.28.0 acrescentou a coluna `conversations` ao gasto da Meta e mudou o retorno da função do relatório de anúncios, mas o arquivo que o `update.sh` reaplica só criava a coluna em instalações novas — quem já tinha a tabela ficava sem ela, e a sincronização da Meta falharia ao gravar. O baseline agora acrescenta a coluna e troca a versão antiga da função. O teste de banco também ganhou uma prova de atualização (`BASELINE_ANTERIOR`), que parte do baseline da versão anterior, como faz o `update.sh`.

## [1.28.0] — 2026-11-11

### Adicionado

- **Relatório de anúncios mostra os números completos da Meta: conversas iniciadas, impressões e cliques** A tabela "Anúncios: gasto, custo e retorno" agora separa o que a Meta informa (gasto, impressões, cliques, conversas iniciadas e custo por conversa — o mesmo número do Gerenciador de Anúncios) do que o CRM reconheceu (contatos, vendas, valor ganho e retorno). Antes só aparecia o que o CRM sabia: quem clicou antes de o CRM existir, ou cuja mensagem chegou sem a marca do anúncio, ficava de fora. As conversas dos dias já sincronizados passam a aparecer na próxima atualização da Meta.

### Corrigido

- **Anúncios da Meta cujo clique chega sem o cartão do anúncio agora também entram como lead de campanha** Parte dos cliques em anúncios "Clique para o WhatsApp" chega com os sinais da Meta (`FB_Ads`) mas sem o cartão do anúncio (título e código). Esses contatos nasciam como "whatsapp" e ficavam de fora do relatório de campanhas. Agora eles são reconhecidos como anúncio da Meta; como a mensagem não diz qual anúncio foi, entram no relatório como "anúncio sem código".

## [1.27.1] — 2026-11-10

### Corrigido

- **Meta Ads: o relatório passa a incluir o gasto de anúncios arquivados e de campanhas desativadas** O gasto que vinha da Meta trazia só os anúncios "vivos". Campanhas antigas, já desativadas ou com os anúncios
  arquivados, tinham gasto no Gerenciador de Anúncios mas **não apareciam** no relatório, e o total ficava menor do que o
  da Meta.

  Agora a leitura pede à Meta também os anúncios pausados, arquivados, apagados e de campanha ou conjunto desativado. Se
  a Meta recusar esse pedido, o sistema lê como antes em vez de ficar sem nada.

  Para quem atualiza: nenhuma migration. Para trazer o histórico que ficou de fora, é preciso reler os últimos 90 dias
  da conta uma vez; isso é feito junto da atualização.

## [1.27.0] — 2026-11-10

### Adicionado

- **Ligação com a Meta: gasto, custo por contato, custo por venda e retorno de cada anúncio** Cada organização pode conectar a **própria conta de anúncios da Meta** e passar a ver, na aba Relatórios, quanto cada
  anúncio gastou e o que ele trouxe.

  - **Conexão** em Configurações → Meta Ads (só dono e gerente). Você cola o número da conta de anúncios e uma chave de
    acesso **somente de leitura** (permissão `ads_read`). O sistema confere a chave na Meta antes de guardá-la, guarda-a
    cifrada e nunca a mostra de volta. A tela traz o passo a passo para gerar a chave.
  - **Atualização** automática de hora em hora e botão "Atualizar agora". Na primeira vez traz os últimos 90 dias.
  - **Relatórios** ganha a tabela "Anúncios: gasto, custo e retorno", com campanha, conjunto e anúncio, **gasto**,
    **contatos**, **custo por contato**, vendas, **custo por venda**, valor ganho e **retorno** (valor ganho ÷ gasto).
    O anúncio que gastou e não trouxe ninguém aparece marcado.
  - Se a conta de anúncios não for em reais, o gasto aparece na moeda dela e o retorno não é calculado, para não misturar
    moedas.

  Para quem atualiza: a migration 0224 é aditiva (duas tabelas novas e uma função de relatório). Nada muda até alguém
  conectar a conta.

## [1.26.0] — 2026-11-09

### Adicionado

- **A conversa mostra de qual anúncio o cliente veio, e o relatório separa cada anúncio** Dois pedidos sobre os anúncios da Meta:

  - **Na conversa:** quem chegou por um anúncio ganha o selo "Anúncio" no cabeçalho e, no painel ao lado, o bloco
    "Veio de um anúncio" com o título, o texto do anúncio, se o clique foi no Instagram ou no Facebook, a hora do clique
    e o botão "Ver anúncio".
  - **Nos Relatórios:** cada anúncio passa a ser identificado pelo código dele, e não só pelo título. Dois anúncios com o
    mesmo título aparecem em linhas separadas, e um anúncio que o anunciante renomeou continua sendo uma linha só. Cada
    linha mostra negócios, abertos, vendas, perdidos, conversão e valor ganho.

## [1.25.1] — 2026-11-09

### Corrigido

- **Contatos que chegam de anúncio da Meta passam a ser reconhecidos, e o áudio volta a ser transcrito** Dois defeitos que apareciam no atendimento:

  - **Campanha da Meta não era reconhecida.** Quando alguém clicava num anúncio "Clique para o WhatsApp" e mandava a
    primeira mensagem, o contato nascia sem origem. O sistema procurava o dado do anúncio por um nome que o WhatsApp não usa;
    agora lê o formato real, em qualquer tipo de mensagem (texto, foto, áudio, documento). Posts orgânicos compartilhados
    continuam não contando como anúncio.
  - **Áudio não era transcrito (e a IA não entendia o que o cliente disse)** em organizações cujo provedor de conversa não
    tem chave cadastrada mas que têm uma chave da OpenAI. A transcrição agora procura a própria chave (OpenAI, depois
    OpenRouter) sem depender da chave de conversa. Fotos nessa mesma situação viram o aviso de "não consegui ler a imagem"
    na Central, em vez de falharem em silêncio depois de cinco tentativas.

## [1.25.0] — 2026-11-05

### Alterado

- **A navegação passou da barra de cima para uma coluna lateral de ícones, como a do WhatsApp** A barra superior saiu do computador. No lugar dela há uma coluna estreita à esquerda (64 px), só de ícones, no estilo do
  WhatsApp Web:

  - **em cima:** a marca, o seletor de organização (quando você tem mais de uma) e as abas de uso diário — Inbox, Contatos,
    Funis, Agenda, IA e, para gestores, Relatórios;
  - **embaixo:** busca, chat da equipe, avisos, Configurações e o seu perfil.

  O nome de cada ícone aparece ao passar o mouse. Idioma e tema ficam dentro do menu do perfil, que agora abre ao lado da
  coluna. O Inbox ganhou a altura inteira da tela, já que não há mais barra em cima.

  A lista de conversas do Inbox também ficou como a do WhatsApp Web: o nome do produto em destaque no topo, com o nome da
  sua empresa logo abaixo, menor; busca em pílula mais alta; filtros numa linha só; conversas sem linhas divisórias, com a
  aberta destacada num bloco arredondado; e a coluna da lista mais larga. O botão **+** leva aos Contatos, de onde se
  inicia uma conversa, e o menu **⋮** guarda os filtros de número, setor e tag (eles se abrem sozinhos quando algum está
  ligado).

  No celular nada muda: continua a barra fina no topo, com o botão que abre a lista completa de telas.

  Não é o menu lateral antigo de volta: aquele tinha 240 px e texto, e tirava largura do Inbox; esta coluna tem 64 px.

## [1.24.2] — 2026-11-04

### Corrigido

- **Os tiques de uma mensagem enviada a grupo passam a acompanhar o que o WhatsApp mostra** Em grupo, a mensagem ficava sempre com um tique só ("enviada"), mesmo quando as pessoas já tinham recebido e lido: o
  WhatsApp avisa o CRM disso por um evento separado (recibo de grupo), que o CRM não estava escutando.

  Agora o CRM escuta esse evento e a mensagem de grupo anda como no WhatsApp:

  - **dois tiques cinza (entregue)**: alguém do grupo recebeu;
  - **dois tiques azuis (lida)**: **todos** os outros participantes leram.

  Limites: o WhatsApp só entrega esses avisos para quem tem a confirmação de leitura ligada, então quem a desligou nunca
  conta como "leu" (a mensagem fica cinza). O WhatsApp também não informa de forma confiável quando a mensagem chegou a
  **todos**: por isso "entregue" aparece quando **alguém** recebeu. Se o CRM não conseguir ler a lista de participantes do
  grupo, a mensagem nunca fica azul (fica cinza). Mensagens enviadas antes desta versão não ganham os tiques de volta.

  A atualização reinicia o conector do WhatsApp (o WAHA) para passar a assinar o evento novo: o WhatsApp reconecta sozinho
  em instantes.

## [1.24.1] — 2026-11-04

### Corrigido

- **Mensagem enviada a um grupo não aparece mais como "Falhou" quando chegou** Na versão 1.24.0, a mensagem enviada a um grupo de WhatsApp passou a aparecer como **"Falhou"** mesmo chegando ao
  grupo. O WhatsApp (via WAHA) devolve um aviso de erro (`ack -1`) para mensagens de grupo que não significa falha:
  na medição feita na VPS, nenhuma mensagem de grupo recebeu confirmação de entrega ou leitura, e todas que foram
  conferidas no celular tinham chegado.

  Agora, em **grupo**, esse aviso deixa de marcar falha e de abrir alerta: a mensagem fica como **enviada** (um tique).
  Em conversa 1:1 nada mudou: o erro continua aparecendo como falha, e a entrega e a leitura seguem mostrando os dois
  tiques cinza e azul.

  Limite: em grupo o WhatsApp não informa, mensagem a mensagem, quem recebeu ou leu — por isso o tique em grupo fica em
  "enviada". As mensagens de grupo que já estavam marcadas como "Falhou" antes desta correção continuam assim até serem
  corrigidas à parte.

## [1.24.0] — 2026-11-03

### Adicionado

- **Contato "Fora do funil" — equipe, prestadores e parceiros saem do radar da IA e do relatório** Agora dá para marcar um contato como **fora do funil**: equipe da clínica, prestador de serviço, parceiro — gente que
  escreve no WhatsApp mas não é cliente. Marcando (na ficha do contato, no menu "Opções" da conversa, ou em lote na lista
  de Contatos):

  - a **IA para de atender** essa pessoa e de enviar mensagem para ela;
  - **nenhum negócio novo** nasce das mensagens dela (nem à mão, nem por formulário, nem por importação);
  - os negócios que ela já tinha **saem do funil, do relatório e do Desempenho** — nada é apagado, e voltam inteiros se
    você desmarcar;
  - a **conversa continua no Inbox** para a equipe responder, com o selo "Fora do funil".

  Antes de confirmar, a tela mostra quantos negócios saem (e avisa se há venda ganha entre eles). O dono cadastra os
  **tipos** (Equipe, Contador, Dentista parceiro…) em Configurações › Contatos fora do funil, e a lista de Contatos
  filtra por "fora do funil" e por tipo. Qualquer atendente marca e desmarca; toda mudança fica na auditoria com o autor.

  Limites: não há detecção automática — alguém precisa marcar (os contatos de hoje ficam como estão até a equipe
  classificar). O lembrete de consulta continua saindo (é aviso do sistema, não conversa da IA), e mensagem em massa
  enviada fora do atendente automático não é barrada por esta marca. Marcar muda em massa os negócios do contato; ao
  desmarcar, quem é dono desses negócios pode receber um aviso de "lead atribuído a você" por cada um que volta.

  A atualização aplica sozinha a migração 0221. Nada a fazer.

- **Marcar alguém com @ — no chat da equipe, na nota interna e nos grupos de WhatsApp** Ao digitar **@** num campo de escrever, abre a lista de pessoas que dá para marcar — como no WhatsApp. Dá para filtrar
  digitando o começo do nome, escolher com as setas e **Enter** (ou **Tab**), ou tocar numa linha; **Esc** fecha. O nome
  escolhido fica em destaque no texto, e a pessoa marcada é avisada.

  - **Chat da equipe**: a lista traz quem está naquele canal (o Geral, ou o setor). A pessoa marcada vê "fulano marcou
    você" no aviso, e o **@todos** avisa o canal inteiro. Na conversa direta (só duas pessoas) não há a quem marcar.
  - **Nota interna da conversa**: a lista traz só os colegas que **enxergam aquela conversa** — respeitando o setor e o modo
    de visibilidade da organização. Quem não abre a conversa não aparece e não recebe o aviso (antes, citar um nome na nota
    avisava qualquer pessoa da organização que tivesse aquele nome, mesmo sem acesso à conversa). O **@todos** avisa quem
    enxerga a conversa.
  - **Grupos de WhatsApp**: ao responder num grupo, a lista traz os **participantes do grupo** (pelo nome que a pessoa usa no
    WhatsApp; quem nunca escreveu no grupo aparece pelo telefone) e o **@todos**. O CRM envia a marcação junto com a
    mensagem, e o WhatsApp avisa o participante no aparelho dele. Na bolha, o CRM continua mostrando o nome.

  Duas pessoas com o mesmo nome não se confundem: a marcação guarda **quem** foi escolhido, não só o texto. Se você apagar
  o nome do texto antes de enviar, a marcação some junto.

  Limites: a marcação em grupo foi feita conforme a documentação do WhatsApp conectado, mas
  **ainda não foi conferida num grupo e num celular de verdade**. Na primeira vez, marque alguém de teste e confirme que o
  aparelho dele recebe o aviso (vale o mesmo para o @todos e para quem esconde o número). Ela depende de o WhatsApp
  conectado responder a lista de participantes — se ele não responder, o **@** simplesmente não abre (a conversa segue
  normal). Participantes que escondem o número aparecem como "Participante 123456" até escreverem no grupo. Quando outra
  pessoa marca alguém no grupo, o CRM mostra o nome se já o conhece (pelo que a pessoa escreveu no grupo); se não, a
  mensagem continua aparecendo com o número no lugar do nome. O **@todos** de uma nota interna não gera o aviso instantâneo
  na tela (só o do navegador/celular), porque a nota chega ao navegador de toda a organização.

  A atualização aplica sozinha a migração 0222. Nada a fazer.

### Corrigido

- **Os grupos de WhatsApp agora aparecem com o nome do grupo, sem precisar apertar "Importar grupos"** Todo grupo que chegava por mensagem aparecia na lista como "Sem nome", e o nome só entrava se alguém lembrasse de
  apertar "Importar grupos do WhatsApp" — nada na tela avisava disso. Quem ligou os grupos e viu vários "Sem nome"
  concluía que a função não funcionava.

  Agora, na primeira mensagem de um grupo que ainda está sem nome, o CRM pergunta o nome ao WhatsApp e o grava sozinho.
  Se o WhatsApp não responder o nome naquela hora, o CRM tenta de novo mais tarde (no máximo a cada dez minutos por
  grupo, para não sobrecarregar a conexão). Um apelido que alguém tenha dado ao grupo no CRM continua valendo e nunca é
  trocado.

  Os grupos que já estão na lista sem nome ganham o nome na próxima mensagem que chegar neles — ou na hora, apertando
  **Importar grupos do WhatsApp** uma vez (o botão continua lá para trazer grupos parados e os que mudaram de nome).

- **Um link grande numa conversa não empurra mais o painel do contato para fora da tela — e a mensagem que não saiu agora avisa** Colar uma URL muito comprida (o link de um convite, por exemplo, que tem centenas de caracteres e nenhum espaço)
  numa conversa fazia a coluna do meio do Inbox crescer até caber o link inteiro. O painel do contato, à direita,
  ia parar muito além da borda da janela, e a tela ficava cortada, sem barra de rolagem. Agora o link quebra em linhas
  dentro da bolha, como no WhatsApp, e a tela fica do tamanho certo — no computador, no tablet e no celular. O mesmo
  vale para as notas internas.

  Junto veio um aviso que faltava: quando o envio deixa uma mensagem sua na fila (por exemplo, porque o número de
  WhatsApp está desconectado), a bolha mostrava só um relógio na lista e nada na conversa, e quem atende entendia
  "não enviou" sem saber por quê. Agora a bolha diz **"Não saiu"** e, ao passar o mouse, explica o motivo. Essas
  mensagens não são reenviadas sozinhas: se o número voltou, é só enviar de novo.

- **Mensagem que o WhatsApp recusa (como em grupos) agora aparece como falha na hora, com o motivo certo — e o tique azul não volta para trás** Algumas mensagens enviadas pelo atendente a um **grupo** de WhatsApp ficavam com o relógio girando por 5 minutos e depois
  apareciam como "Falhou" com o texto "Envio não confirmado em 5 min". Na verdade o WhatsApp tinha respondido na hora com um
  erro; o CRM é que não sabia ler essa resposta e deixava a mensagem "enviando" até o relógio de segurança marcar a falha,
  escondendo quem tinha recusado o envio.

  Agora, quando o WhatsApp devolve esse erro, a mensagem vira **"Falhou"** na hora. Ao passar o mouse, a bolha explica: o
  WhatsApp não confirmou o envio e vale conferir no celular se o cliente recebeu. A Central de avisos recebe o alerta de
  "Uma resposta não chegou ao cliente" (um por conversa, para um grupo não encher a lista). Nada é reenviado sozinho: se o
  cliente não recebeu, é só enviar de novo.

  Junto veio uma proteção: o aviso de entrega e de leitura nunca mais faz uma mensagem andar para trás. Se um aviso antigo
  chegasse atrasado, uma mensagem já lida podia voltar a aparecer como "enviada" e o tique azul sumia. Agora o estado só
  avança (enviada, entregue, lida), e uma mensagem já entregue ou lida nunca vira falha por causa de um aviso tardio.

  Ainda não sabemos por que o WhatsApp recusa mensagens de grupo com mais frequência do que as de conversa individual; esta
  correção só garante que o CRM conte a verdade quando isso acontece.

## [1.23.0] — 2026-10-29

### Adicionado

- **Relatórios de origem dos leads e QR codes que medem cartaz e panfleto** Uma aba nova, **Relatórios**, só para gestor e administrador, mostra de onde os leads vêm no período escolhido
  (7, 30, 90 dias ou datas): QR codes, anúncios, formulários, WhatsApp direto, criados à mão, importados. Para cada
  origem: quantos leads, quantos ganhos e perdidos, a conversão e o valor ganho, e um gráfico de leads por dia.

  Em **Relatórios › QR codes** dá para criar um QR para cartaz, panfleto, cartão ou vitrine, escolher o número de
  WhatsApp e a mensagem que o cliente vai mandar, e baixar a imagem (PNG ou SVG). Quem lê o QR abre o WhatsApp com a
  mensagem pronta e um código curto no fim (ex.: `#R7K2QH`). O sistema conta as leituras, as conversas que chegaram
  com o código, os leads e as vendas — e o lead novo já aparece no funil com a origem "QR: <nome>".

  Limites: se o cliente apagar o código antes de enviar, aquela conversa não é atribuída ao QR. A leitura conta
  aparelhos, não pessoas, e não guarda IP nem dado de quem leu.

  A atualização aplica sozinha a migração 0220 (tabelas dos QR codes e funções do relatório). Nada a fazer.

## [1.22.0] — 2026-10-28

### Alterado

- **O card do funil mostra o que importa e deixou de ter espaço vazio** O card do funil estava meio vazio: reservava altura para coisas que quase nunca existiam. Agora cada linha só aparece quando tem o que dizer, e o card passou a mostrar o que o vendedor procura:

  - **O telefone do cliente**, embaixo do nome.
  - **Quem falou por último**: "Cliente:" (em destaque, é a mensagem que espera resposta) ou "Você:", com o tipo da mensagem (um áudio aparece como "Áudio", não como `[audio]`) e a hora.
  - **As tags, em chips coloridos**, com a cor do marcador da empresa. A tag principal do funil vem primeiro e as que sobram viram "+N".
  - **O prazo do negócio** ("Fecha em 3 dias", "Fecha hoje", e em vermelho "Atrasado há 2 dias"), só para negócio aberto, e **de onde o lead veio** (Manual, Importado, Formulário ou integração, Agente de IA…).
  - **O valor sempre aparece**: sem valor cadastrado é "R$ 0,00" em tom apagado, no lugar do traço. Todos os valores do card passam a mostrar os centavos ("R$ 1.200,00"), para não parecer dois formatos de dinheiro na mesma coluna.

  A faixa do agente de IA some quando não há nada a dizer, e o título não reserva mais duas linhas: um lead sem contato, sem conversa e sem tags fica bem mais baixo que um completo.

  Não há migração nem ação do operador. Os dados já existiam no lead e na conversa; a atualização só passa a mostrá-los.

## [1.21.0] — 2026-10-28

### Alterado

- **O funil ganhou um desenho novo e a foto do cliente em cada card** O quadro do funil foi redesenhado: colunas e cards de cantos macios, uma faixa de cor no topo de cada coluna, o contador da coluna que desce ao mudar e o card que se levanta de leve ao passar o mouse. Onde antes havia uma barra fina de probabilidade, agora há um anel que se preenche. O arrastar continua o mesmo (mouse, toque e teclado), e a posição segue sendo gravada ao soltar.

  Cada card passa a mostrar o rosto do cliente, à esquerda do título: a foto de perfil do WhatsApp quando existe, e as iniciais dele quando não existe. Lead criado à mão, sem cliente ligado, mostra as iniciais do título do negócio. Cliente anonimizado nunca mostra foto, nome nem telefone: o dado deixa de sair do servidor, e não apenas de aparecer na tela.

  Não há migração nem ação do operador: a foto vem do mesmo arquivo que o Inbox já usa.

- **A lista de conversas do Inbox ficou parecida com a do WhatsApp** Cada conversa agora mostra a hora no jeito do WhatsApp (a hora de hoje, "Ontem", o dia da semana, depois a data), quem falou por último, o tipo da mensagem (um áudio aparece como "Áudio", com o ícone, e não mais como "[audio]") e os tiques da nossa mensagem: ✓ enviada, ✓✓ entregue, ✓✓ azul quando o cliente leu, relógio enquanto espera para sair e um aviso quando falhou. O tique muda sozinho quando a confirmação chega, sem recarregar a tela. A quantidade de não lidas virou um círculo verde, e a hora fica verde quando há mensagem nova.

  A busca virou uma pílula e as visões mais usadas (Fila, Minhas, Grupos e Não lidas) viraram botões à vista; o menu ▾ continua listando todas as visões, sem esconder nenhuma. As informações que só o CRM tem (posição na fila, setor, tags, atendente, número) ficam numa terceira linha pequena, que só aparece quando há o que dizer, e as tags ganharam a cor do marcador da empresa.

  A atualização aplica sozinha uma migração (0219) que guarda, em cada conversa, a direção, o tipo e o status da última mensagem. Conversas antigas são preenchidas na própria atualização; nada precisa ser feito pelo operador.

## [1.20.0] — 2026-10-28

### Adicionado

- **O áudio do cliente vira texto na conversa — e o agente passa a ouvir também com a chave da OpenRouter** Dois pedaços do mesmo problema: o sistema transcrevia áudio, mas quem atendia não via o texto, e quem
  usava a OpenRouter não tinha transcrição nenhuma.

  **A atendente lê o áudio sem ouvir.** Embaixo de cada áudio que o cliente manda aparece **Ver texto**.
  Um clique abre a transcrição (dá para selecionar e copiar); outro fecha. Enquanto o texto não fica
  pronto, a tela diz "Transcrevendo…", e o texto aparece sozinho, sem recarregar a página. Quando não dá
  para transcrever, ou o áudio não tem fala, a tela diz isso com todas as letras — o texto interno que o
  agente recebe nesses casos nunca aparece como se fosse o que o cliente falou. O áudio que a própria
  atendente grava não ganha texto: ela sabe o que disse.

  **O agente ouve sem uma chave OpenAI à parte.** Até aqui a transcrição só funcionava com uma chave da
  OpenAI, mesmo que a IA de conversa fosse outra. Numa instalação que escolheu a **OpenRouter** no
  instalador, o áudio ficava sem transcrição e o agente respondia como se não o tivesse recebido. Agora, sem
  chave OpenAI, o áudio é transcrito pela OpenRouter com a mesma chave que já atende a conversa (o mesmo
  Whisper). Quem já tem chave OpenAI continua exatamente como estava: nenhum áudio muda de caminho. Com
  Anthropic ou Google como IA de conversa ainda é preciso uma chave da OpenAI ou da OpenRouter — o Claude
  não ouve áudio —, e a tela "Agente de IA → Provedores" passou a dizer isso corretamente (antes prometia
  um serviço rodando na própria máquina, que o sistema nunca aceitou).

  Nada para fazer ao atualizar. O texto aparece nos áudios que chegarem a partir daí; áudios antigos, que
  nunca foram transcritos, seguem sem texto.

- **Dá para encaminhar mensagens para outras conversas, como no WhatsApp** Antes, para mandar a outro cliente (ou a um colega no WhatsApp) o que alguém tinha dito, era preciso copiar
  e colar — e áudio e foto não dava para levar. Agora:

  - **Começar.** Passe o mouse numa mensagem e clique na seta **Encaminhar**; no celular, **segure** a
    mensagem. A conversa entra em modo de seleção: cada mensagem ganha uma caixa, a que você escolheu já vem
    marcada, e dá para marcar até **5 mensagens** (texto, áudio, foto, vídeo, figurinha ou documento). A barra
    de baixo conta quantas estão marcadas. **Esc** (ou **Cancelar**) desiste — e o campo de envio volta com o
    que você estava digitando.
  - **Escolher para quem.** O diálogo mostra o que vai e deixa buscar por nome ou telefone; dá para marcar até
    **5 conversas**. Contato bloqueado não pode ser escolhido.
  - **Conferir antes de enviar.** O aviso diz de quem são as mensagens e para quem vão — "as mensagens são de
    Fulana e vão chegar ao WhatsApp de Beltrano". É o que uma pessoa disse chegando à conversa de outra, e o
    botão só liga com pelo menos um destino.
  - **O resultado, por conversa.** Mostra o que saiu e o que não saiu (conversa fechada, contato bloqueado,
    canal que recusou) — sem fingir que foi tudo. As mensagens saem na ordem em que foram ditas.
  - **Nada some do histórico.** A mensagem encaminhada aparece na conversa de destino com o rótulo
    **Encaminhada**, e cada encaminhamento fica na trilha de auditoria (quem, de qual conversa, para quais,
    quantas saíram) — **sem o conteúdo**.

  O que não dá para encaminhar: mensagem apagada, mensagem que nunca chegou a ser enviada, contato,
  localização e modelo. O arquivo (áudio, foto…) é **copiado** para a conversa de destino.

  Um limite que vale saber: quem recebe vê uma cópia comum da mensagem — o rótulo "Encaminhada" aparece só
  para a equipe, no CRM, e não no celular do cliente.

  Nada para fazer ao atualizar.

- **No funil, clicar no lead abre a conversa dele na metade da tela — dá para responder sem sair do quadro** Antes, clicar num card do funil abria uma gaveta estreita só com os dados do negócio e um link para o
  Inbox. Para responder um cliente, saía-se do funil, procurava-se a conversa e voltava-se — e o lugar no
  quadro se perdia a cada ida.

  Agora o clique abre a **conversa do lead na metade direita da tela**, na altura toda, e o título, os
  filtros e o quadro encolhem para a metade esquerda. É a mesma conversa do Inbox — o mesmo campo de envio,
  com áudio, anexo, modelos e nota interna, e as mesmas travas: a janela de 24h do canal oficial, o contato
  bloqueado, a conversa fechada. Duas abas no painel: **Conversa** (a que abre primeiro) e **Dados do lead**
  (linha do tempo e campos). Trocar de aba não apaga o que se estava digitando.

  - O quadro continua à vista e **arrastável** enquanto se conversa; clicar em outro lead troca a conversa.
    O card aberto fica destacado, para saber de quem é a conversa.
  - Lead sem conversa (criado à mão, ou contato que nunca escreveu) abre direto nos dados, e o painel diz
    que ainda não há conversa.
  - O **×** fecha o painel e devolve o quadro inteiro; "Abrir no Inbox" leva à tela cheia da conversa.
  - No celular (e em janelas estreitas) o painel cobre a tela inteira, com o × no alto.
  - Filtrar o quadro não fecha a conversa que está aberta.

  Nada para fazer ao atualizar.

- **Responder uma mensagem ficou mais como no WhatsApp — citar áudio e foto, tocar na citação e deslizar** O responder já existia (a seta ao passar o mouse na mensagem, a faixa acima do campo, a citação dentro da
  bolha). Três acabamentos que faltavam:

  - **A citação diz o que a mensagem é.** Responder a um áudio ou a uma foto mostrava "(sem texto)", como
    se a mensagem estivesse vazia. Agora a faixa e a bolha mostram o ícone e o nome do tipo — **Áudio**,
    **Foto**, **Vídeo**, **Figurinha**, **Documento**, **Contato**, **Localização** — ou a legenda, quando
    ela existe. Uma mensagem que o cliente apagou continua sem mostrar o conteúdo, também dentro das
    respostas que a citaram.
  - **Tocar na citação leva até a mensagem original.** A conversa rola até ela e a destaca por um instante,
    como no WhatsApp. (A citação só aparece quando a original está na parte da conversa já carregada.)
  - **Deslizar a mensagem para a direita responde** — no celular e em qualquer tela de toque. A bolha
    acompanha o dedo, uma seta aparece atrás dela, e soltar depois de passar do ponto abre a resposta.
    Rolar a conversa para cima e para baixo não responde por engano, e arrastar a barra do player de áudio
    continua sendo buscar no áudio.

  Nada para fazer ao atualizar.

### Corrigido

- **Com um aviso no topo (WhatsApp desconectado, modo impersonate), a página não passa mais do tamanho da tela** Quando aparecia a faixa vermelha de "WhatsApp está desconectado" — ou a amarela do modo impersonate —, a tela
  inteira ganhava uma rolagem de uns 47 pixels a mais. A faixa ocupava o seu espaço no topo e o resto do sistema
  continuava com a altura da tela inteira, então tudo terminava um pouco abaixo da borda de baixo: o fim de cada
  página, o campo de escrever mensagem do inbox e a barra de rolagem lateral do quadro do funil ficavam para
  além do que dava para ver, e a janela rolava para alcançá-los.

  Agora a faixa e o sistema dividem a tela: o sistema fica com o que sobrar embaixo da faixa, seja ela de uma linha
  (computador) ou de várias (celular, onde o texto quebra). Sem faixa, nada muda.

- **No celular, a barra de cima não embaralha mais — o seletor de organização, a busca e os avisos cabem cada um no seu lugar** Quem usa o sistema em mais de uma organização via, no celular, a barra de cima toda amontoada: o nome da organização
  passava por cima dos botões de buscar, de conversa da equipe e de avisos, e o texto e os ícones ficavam um sobre o
  outro. O defeito aparecia em todas as larguras de celular e também em tablet; para quem usa uma organização só,
  o botão de abrir o menu ficava espremido e, nos celulares mais estreitos, a busca encostava na marca.

  Agora a barra respeita o espaço: o botão do menu mantém o tamanho de toque, o nome da organização aparece
  (cortado com reticências quando é longo) e nada passa por cima de nada, de 320 pixels de largura até a tela grande.

  Quem usa marca própria (logo da empresa no canto da barra) com um logo largo também ganhou: no celular ele passava por
  cima do botão de buscar, e agora encolhe para caber.

  O que mudou de lugar para isso caber: **idioma e tema (claro/escuro)** deixaram a barra no celular e no tablet e agora
  ficam dentro do menu do usuário (toque no círculo com as suas iniciais). No computador continuam na barra, como
  sempre. E quem tem mais de uma organização, abaixo da tela grande, vê o nome da organização no lugar do selo da Elev
  — o selo volta nas telas largas.

- **No funil, cada coluna rola sozinha — e arrastar um card até o fim não leva mais a página junto** O quadro do funil tinha dois defeitos que apareciam juntos.

  **A página ia junto.** Dentro do quadro havia texto escondido (o aviso de "etapa de ganho" e "etapa de
  perda" para leitor de tela) e faixas de cards que escapavam do recorte do quadro e esticavam a janela
  inteira para o lado. Quem arrastava um card até o fim via a *página* rolar, não o quadro, e sobrava uma
  parte vazia. O quadro agora recorta o que é dele e a janela fica parada.

  **As colunas desciam todas juntas.** Os cards passavam da borda da coluna e quem rolava era o quadro
  inteiro. Agora o quadro ocupa só a altura que sobra na tela, o título e o total de cada coluna ficam
  parados em cima, e cada coluna rola a sua própria lista de cards — ver uma etapa comprida não mexe nas
  outras. Só a rolagem para os lados continua no quadro.

  Um limite que vale saber: durante o arraste a roda e o trackpad **laterais** ficam travados no quadro,
  porque a biblioteca de arrastar mede onde cada coluna está uma vez, ao levantar o card, e rolar para o
  lado no meio do gesto faz o card achar a coluna errada (medido: o mouse sobre "Em separação", a
  biblioteca dizendo "Aguardando pagamento"). Por isso arrastar para uma etapa que está fora da tela
  exige rolar o quadro antes de pegar o card; a roda lateral fora do arraste funciona como sempre.

## [1.19.0] — 2026-10-27

### Adicionado

- **Trocar o domínio de uma instalação que já está no ar, com volta automática se algo falhar** O kit ganhou o `trocar-dominio.sh`, para quem instalou no endereço provisório da hospedagem
  e quer passar para o domínio da empresa sem reinstalar.

  Ele confere **antes de escrever qualquer coisa** que o nome novo já aponta para a VPS (e que não
  tem um registro IPv6 que faria o certificado falhar). Depois guarda uma cópia do `.env`, troca o
  `DOMAIN` e as duas URLs públicas, recria os contêineres e espera o HTTPS novo responder e o app
  ficar saudável.
  **Se qualquer passo falhar, o `.env` volta ao de antes e o site segue no endereço anterior.**
  A mensagem diz isso, em vez de deixar o site caído.

  Também reescreve o cron que chama o app pelo endereço, que levaria o domínio velho para sempre.
  `--ensaio` só confere e não altera nada. O passo a passo, e o que fica fora da VPS (o Site URL do
  Supabase), está em `docs/runbooks/operacao-24h.md` §6.2.

### Alterado

- **O sistema ganhou a cara da Elev Studio — ícone, tipografia do site e cores que dizem o que significam** Quem abre o Elev CRM agora vê de quem ele é.

  A **tela de entrada** tem um painel de marca ao lado do formulário (o roxo, a grade fina e o ícone da
  Elev Studio, como nos posts da marca), e no celular o selo da marca fica acima do campo de e-mail.
  Na **barra superior** o ícone da Elev fica sempre ao lado do nome da organização, e o mesmo desenho
  vira o ícone da aba. A tipografia passa a ser a do site da Elev: IBM Plex Sans nos títulos e na marca,
  Source Sans 3 no texto corrido.

  As cores passaram a significar alguma coisa:

  - **Sucesso, atenção, erro e informação** ficaram mais vivas (verde, âmbar, vermelho e azul firmes),
    mantendo o mesmo contraste de antes — a razão de cada par segue acima do piso do design system.
  - **O tema escuro** troca o marrom-esverdeado pelo preto da Elev com um fio de violeta; o claro usa o
    off-white do site, para o cartão branco aparecer.
  - **Cada contato tem a sua cor** no rosto (quando não há foto), sempre a mesma, em todas as telas.
  - **Na fila do Inbox**, "Aguardando há …" ganha um relógio e muda de cor conforme o tempo — a mesma
    regra de faixas que o cabeçalho da conversa já usava, com o limite da organização.

  A cor de ação (roxo) vem da configuração da marca da instalação, como sempre: nada disso muda quem
  instala com outra cor. O que muda é o que vem de fábrica.

### Corrigido

- **A instalação num servidor novo terminava pela metade — dois defeitos do instalador, achados na primeira instalação real** Dois defeitos faziam o `install.sh` parar numa VPS recém-criada (Ubuntu 24.04), cada um
  num ponto diferente, e os dois aparecem só num servidor novo.

  **O primeiro administrador não era criado.** O instalador aplicava o schema e morria
  com `"language" is not a known variable`. O trecho que cria o dono monta o SQL com um
  bloco de texto sem aspas, e o bash executa qualquer coisa entre crases dentro dele,
  até em comentário. Um comentário escrevia `locale` entre crases: o bash rodou o comando
  `locale` e colou a saída dele (`LANG=…`, `LANGUAGE=…`) no meio do SQL. A suíte do kit
  ganhou um guarda que reprova crase sem escape em qualquer bloco de texto sem aspas dos
  scripts de instalação.

  **As automações paravam na primeira.** Numa conta que ainda não tem crontab nenhum (todo
  servidor novo), o `crontab -l` sai com erro, e isso derrubava o instalador logo depois de
  gravar a primeira linha: o CRM subia, mas o agente de atualização, o monitor e os backups
  nunca eram ligados — só aparecia o painel "a instalação parou". A suíte não via porque
  os cenários só olhavam o que era escrito antes. Agora há um teste que exige chegar ao fim
  numa conta sem crontab, e que rodar de novo não duplica nenhuma linha.

  Quem já tentou instalar e parou num desses pontos: atualize o kit e rode o `install.sh`
  de novo. Ele é idempotente e reaproveita o `.env` (o schema já aplicado não é refeito).

  Também no `instalar-remoto.sh`: o campo de chave não mostra o que você cola, e colar a
  mesma chave várias vezes por engano a mandava errada (o Supabase respondia 401 como se
  ela não existisse). Agora ele mostra quantos caracteres recebeu e recusa um valor que é
  o mesmo trecho repetido.

## [1.18.0] — 2026-10-27

### Adicionado

- **Uma instalação pode atender vários clientes — você abre cada um com o convite do dono, e o cadastro público fica fechado** Até aqui o `/signup` abria uma empresa nova para **qualquer pessoa** que
  confirmasse um e-mail. Numa instalação que atende vários clientes (uma VPS, um
  banco, cada cliente isolado dentro dela), isso é uma porta aberta: um estranho
  abre uma organização, gasta a cota de e-mail e de IA e pode conectar números de
  WhatsApp. E a criação de cliente pelo painel da plataforma (`/admin/tenants`)
  abria a organização **vazia**: o e-mail do responsável era descartado, e não
  havia como entregar o acesso sem mexer no banco.

  **Fechar o cadastro.** Ponha `CADASTRO_PUBLICO=false` no `.env` e reinicie o app
  (sem rebuild). Com ele, a tela `/signup` só aparece para quem chega por um
  convite, o link "Criar conta" some do login, e quem tentar criar conta por fora
  da tela (direto no Auth do Supabase) confirma o e-mail e
  **não ganha organização nenhuma**, caindo numa mensagem que explica o motivo.
  Quem já é membro de uma organização não é afetado: troca de e-mail e links de
  confirmação seguem como sempre. O padrão **não muda nada** para quem já instalou: sem a variável (ou com
  `true`), o cadastro continua aberto. Qualquer valor que não seja `true` ou vazio
  também fecha — errar a grafia (`falso`) não deixa o cadastro aberto em silêncio.

  **Abrir um cliente.** Em `/admin/tenants/new`, o e-mail do responsável agora
  gera um convite de **administrador** para a organização recém-criada. O e-mail
  sai pela marca da instalação; se o envio de e-mail não estiver configurado, a
  tela mostra o link para você entregar pelo canal que o cliente usa (o WhatsApp,
  por exemplo). O responsável cria a senha pelo link, com aquele mesmo e-mail, e
  entra direto na organização dele — sem nunca ter aberto uma própria.

  **O convite vale 24 horas.** Se o cliente demorou ou perdeu o e-mail, a ficha do
  tenant ganhou o botão **Convidar responsável**, que gera um convite novo. Ele só
  funciona para organizações ativas e o papel é sempre administrador.

  Se a criação do tenant der certo e o convite falhar, o tenant continua criado e a
  tela avisa — não é preciso (nem possível) criá-lo de novo.

- **Instale o CRM numa VPS a partir do seu computador, sem colar chaves em chat nem no histórico do servidor** Novo `hostgator-setup-kit/instalar-remoto.sh`: roda na **sua máquina**, pergunta a
  chave e a senha sem eco e as envia à VPS pela entrada padrão do SSH. O segredo não
  vira argumento de comando (então não aparece em `ps`), não vai para o histórico do
  shell e não passa por ninguém.

  Ele fecha o cadastro público (`CADASTRO_PUBLICO=false`), liga a telemetria em `off`,
  confere se o nome do CRM aponta para a VPS (sem isso o certificado HTTPS não sai) e
  **recusa sobrescrever um `.env` que já existe** — ele guarda as chaves que cifram
  dados do banco. Depois acompanha o `install.sh` até o fim, apaga `OWNER_PASSWORD` do
  `.env` da VPS e confere o endereço por HTTPS.

  `--ensaio` valida tudo o que você digitou e mostra o que seria enviado (chaves
  mascaradas) sem conectar em nada. Veja `docs/runbooks/operacao-24h.md`.

### Corrigido

- **O preparar-host.sh --ssh-so-chave agora desliga a senha do SSH de verdade — e confere pelo valor que o servidor usa** Na 1.17.0, `preparar-host.sh --ssh-so-chave` dizia "SSH só com chave" mas, em
  servidores de nuvem (Hostinger e qualquer imagem com cloud-init),
  **a senha continuava ligada**. O servidor lê os arquivos de `/etc/ssh/sshd_config.d/` em
  ordem e vale o primeiro valor de cada diretiva; essas imagens trazem um
  `50-cloud-init.conf` com `PasswordAuthentication yes`, e o arquivo do kit
  (`99-elevcrm.conf`) vinha depois dele e perdia. O script confirmava o sucesso
  olhando o arquivo que ele mesmo gravou, e não o que o servidor usa.

  Agora o arquivo se chama `00-elevcrm.conf` (vem antes de todos), o script apaga
  o `99-elevcrm.conf` que a 1.17.0 deixou, e só anuncia sucesso depois de
  conferir com `sshd -T` que o servidor recusa senha. Se outro arquivo ainda
  mandar mais alto, o script desfaz a mudança e avisa qual arquivo conferir, em
  vez de dizer que deu certo.

  **Quem já rodou a 1.17.0 com `--ssh-so-chave`:** rode de novo
  `bash hostgator-setup-kit/preparar-host.sh --ssh-so-chave` depois de atualizar.
  Para conferir agora, sem atualizar: `sshd -T | grep passwordauthentication`
  precisa responder `no`.

## [1.17.0] — 2026-10-26

### Adicionado

- **Integração com o Despacho Certo — cadastre o cliente sem sair da conversa, e receba a OS e a placa como marcadores** Quem usa o **Despacho Certo** pode ligar os dois sistemas em Configurações →
  Canais → Despacho Certo. Com a integração ligada, o cabeçalho de cada conversa
  ganha um botão **Cadastrar**, ao lado de Assumir.

  **O cadastro.** O botão abre o formulário de cliente do Despacho Certo — os
  mesmos campos que ele pede: nome, telefone, CPF/CNPJ, e-mail, observações,
  placa e pessoa física ou jurídica — já preenchido com o nome e o telefone de
  quem está falando. Ao salvar, o cliente nasce **lá**, e a conversa passa a
  mostrar o nome do cadastro com link para a ficha. Se aquele telefone (ou
  documento) já for cliente, nada é duplicado: o contato é vinculado ao cadastro
  que existe, e a tela diz de quem se trata.

  **A OS volta como marcador.** Quando uma ordem de serviço é aberta no Despacho
  Certo para esse cliente, o contato e todas as conversas dele recebem dois
  marcadores: o da OS (`OS 1234`) e o da placa (`ABC1D23`). Uma OS com várias
  placas marca todas; a mesma OS atualizada várias vezes não repete nada.

  Nada muda para quem não usa o Despacho Certo: sem a integração ligada, o botão
  não existe e nenhuma tela do CRM menciona o assunto.

- **O lembrete de consulta sai por WhatsApp — e deixa rastro quando não sai** Falta de paciente é o prejuízo número um de uma clínica, e a tela de marcar já
  avisava que "fulano não receberá o lembrete" sem nunca mandar lembrete a
  ninguém. Agora manda.

  **Como ligar.** Em Configurações → Agenda → Tipos de agendamento, cada tipo
  ganha o lembrete: ligar, quanto tempo antes (de 2 horas a 3 dias) e qual
  modelo de mensagem aprovado usar. Ele nasce **desligado** em todos os tipos —
  nada muda para quem não liga.

  **O que o sistema decide sozinho.** Só manda no horário de cortesia (das 7h às
  22h, no fuso do compromisso). Não manda para quem pediu para não receber
  mensagens, nem para quem marcou depois do momento em que o aviso sairia (quem
  marca em cima da hora já sabe). Se o compromisso é remarcado, o lembrete é
  refeito para o horário novo. Cada compromisso recebe um lembrete só, e o motivo
  de não ter saído fica escrito nele.

  **Canal oficial da Meta.** Fora da janela de 24 horas o WhatsApp oficial só
  aceita modelo aprovado. O lembrete usa o modelo que você escolheu (as variáveis
  `nome`, `data`, `hora`, `servico`, `profissional`, `local` e `clinica` são
  preenchidas sozinhas); se o tipo está ligado e não há modelo utilizável, a
  Central de avisos mostra um aviso por tipo, e não um por paciente.

  **Quando falha.** Depois de três tentativas a equipe vê na Central de avisos
  "Um lembrete de consulta não chegou ao paciente".

  **A IA não promete o que o sistema não cumpre.** Ao marcar ou remarcar, a IA
  recebe do sistema se o lembrete será mesmo enviado e só então o promete ao
  paciente. O playbook global de agendamento foi atualizado para isso (versão 3),
  e a atualização o aplica sozinha.

  O passo a passo, os estados de cada lembrete e como diagnosticar estão em
  `docs/runbooks/lembrete-de-consulta.md`.

- **Operação 24 horas — o servidor avisa quando algo está errado, e o backup (do banco e dos arquivos dos pacientes) sai da VPS** Cinco peças novas no kit de instalação, todas opcionais — nada muda para quem
  não as liga.

  **monitor.sh.** Roda a cada 5 minutos e confere o Docker, cada serviço, a saúde
  do app, disco, memória, certificado HTTPS, reinício pendente e a idade do
  último backup. Avisa um monitor externo (`HEARTBEAT_URL` no `.env`, só
  `https://`): tudo bem, ele pinga; problema, ele pinga `<URL>/fail` com o
  motivo; **silêncio**, o próprio monitor externo alerta — que é a única forma de
  perceber uma VPS inteira fora do ar.

  **backup-fora.sh.** Leva o banco, o `.env` (as chaves que decifram o que o
  banco guarda cifrado) e as sessões de WhatsApp para um armazenamento
  **fora do servidor**, cifrado com `age`: nada em texto aberto, nem em disco
  temporário.
  Só a chave pública fica na VPS. O `--teste` confere o destino e avisa se a
  chave de envio consegue apagar o que enviou. Liga com `BACKUP_FORA_DESTINO` e
  `BACKUP_AGE_RECIPIENT` no `.env`.

  **backup-midia.sh.** Leva as **fotos, áudios e documentos dos pacientes** (o
  Storage do Supabase) para fora, cifrados (conteúdo e nomes), de forma
  incremental. O backup do banco não os inclui: o Supabase restaura a lista dos
  arquivos, não os arquivos. É `copy`, nunca `sync` — o Storage não tem
  versionamento, então o que foi apagado na origem continua no backup. Liga com
  `BACKUP_MIDIA_ORIGEM`, `BACKUP_MIDIA_DESTINO` e `BACKUP_MIDIA_SENHA`.

  **testar-restauracao.sh.** Prova que o backup restaura: baixa o mais recente,
  confere o hash de cada arquivo, decifra e carrega num Postgres descartável, e
  compara o número de tabelas com o banco vivo. Também abre a mídia com a senha e
  baixa uma amostra. Termina com **BACKUP PROVADO** ou com o motivo de não ter
  provado. Rode todo mês.

  **preparar-host.sh.** Prepara um servidor novo: firewall (liberando antes a
  porta do SSH em que você está conectado), bloqueio de tentativas de invasão,
  atualizações de segurança sem reinício automático, swap e relógio. O
  `--dry-run` mostra o plano sem mudar nada.

  O `install.sh` e o `update.sh` ligam os crons do monitor e dos backups quando o
  `.env` tem o que eles precisam. O passo a passo, a rotina e o que ainda **não**
  está coberto (a volta dos arquivos para dentro do Storage do Supabase, o tempo
  de reconstrução de uma VPS) estão em `docs/runbooks/operacao-24h.md`.

### Corrigido

- **Aba aberta durante uma atualização se recupera sozinha — e a tela de erro diz o que aconteceu** Quando o sistema é atualizado com uma aba aberta, o próximo clique nessa aba
  pedia um pedaço de código que não existe mais e caía em "Algo deu errado", com
  um ID de suporte que, numa instalação sem Sentry, não leva a nada — e "Tentar
  de novo" não resolvia. Agora a aba reconhece o caso e recarrega sozinha (no
  máximo uma vez por minuto, para nunca entrar em laço); se ainda assim voltar, a
  tela explica que o sistema foi atualizado e oferece "Recarregar". Nada do que
  você fez se perde: é o mesmo F5 de sempre.

  E a tela de erro genérica passou a mostrar, além do ID, a mensagem do erro —
  para quem opera a instalação saber o que aconteceu sem depender de um serviço
  externo.

- **Conexões deixa de dizer "Verificado" quando o WhatsApp recusou a verificação** O card de um número em Conexões carimbava "Verificado <hora>" mesmo quando o
  transporte do WhatsApp tinha recusado a pergunta — chave de API errada (401)
  ou serviço fora do ar. O status mostrado era o último conhecido, e a tela não
  dizia isso: um número podia aparecer "Conectado · Verificado agora" enquanto
  nenhuma mensagem saía, e só o "Reconectar" entregava o erro. Agora, quando a
  verificação falha, o card mostra "Não verificado" com o motivo (chave recusada
  ou serviço sem resposta) no lugar da hora; quando volta a passar, a hora volta.

- **Cookie grande não derruba mais o login (HTTP 431)** Quando o navegador mandava cookies demais junto com a requisição — o CRM num
  subdomínio recebe todos os cookies do domínio da empresa (site, analytics,
  chat), além do próprio token de sessão —, o servidor recusava antes de o
  sistema ver a requisição: tela cinza do navegador com "HTTP ERROR 431", sem
  nada no log, e "Tentar de novo" não resolvia. O limite do servidor dobrou
  (de 16 KB para 32 KB de cabeçalho), e uma instalação atualizada recebe isso
  sem mexer em nada. Se ainda assim acontecer, limpar os cookies do domínio
  resolve na hora.

- **Responder em um grupo volta a funcionar — a conversa do grupo é achada pela chave do grupo** O envio para um grupo falhava com "Contato sem telefone para envio WhatsApp".
  Medido numa instalação real: **9 grupos tinham duas conversas cada** — uma com a
  chave do grupo e quase vazia, outra sem a chave e com a história inteira. O
  destino de um grupo só existe na chave dele, e a segunda mensagem de cada grupo
  criava uma conversa nova em vez de achar a primeira.

  A correção faz a chave do grupo entrar na busca da conversa: a partir desta
  versão, as mensagens novas de um grupo vão sempre para a conversa certa, na
  entrada e na saída (inclusive o que o dono escreve pelo celular), e importar
  grupos de novo não duplica nada. A atualização aplica a mudança de banco
  sozinha.

  As conversas duplicadas que já existiam **continuam existindo**: esta versão
  não mexe em dados. As mensagens novas passam a ir para a conversa que tem a
  chave, e a fusão do que ficou para trás é um reparo à parte.

- **A foto do contato volta a aparecer — na lista de conversas, no cabeçalho, na tabela de contatos e nos grupos** A foto não aparecia por três motivos independentes, e os três foram corrigidos.

  **A tela.** Cada lista montava o avatar por conta própria, e só a ficha do
  contato sabia pedir a imagem. Agora a lista de conversas, o cabeçalho e a
  tabela de contatos usam o mesmo componente, então as três mostram a foto (ou as
  iniciais, quando não há) do mesmo jeito.

  **O endereço novo do WhatsApp.** O WhatsApp passou a endereçar parte dos
  contatos por um identificador opaco em vez do número, e para esses a foto pedida
  pelo número voltava vazia — o sistema concluía "esta pessoa não tem foto" e
  desistia por sete dias. A foto agora é pedida pela identidade que o WhatsApp usa
  hoje. Numa instalação real, 28 dos 30 contatos que estavam sem foto passaram a
  ter.

  **Os grupos.** A varredura de fotos não enxergava grupo nenhum (grupo não tem o
  identificador de pessoa). Numa instalação real, 8 dos 12 grupos ganharam foto
  na primeira passada; os outros 4 não têm imagem definida.

  As fotos aparecem em até alguns minutos depois da atualização: o relógio que as
  busca roda a cada 10 minutos.

- **O healthcheck.sh declarava "saudável" um app com o banco fora** O diagnóstico do kit procurava `"status":"ok"` no JSON cru da rota de saúde.
  `ok` é o vocabulário dos checks individuais, então o do Redis casava e o app
  inteiro saía "✓ saudável" mesmo com o banco fora do ar. Agora o diagnóstico lê o
  status geral (`healthy`, `degraded` ou `unhealthy`) — o mesmo critério que o
  instalador e o atualizador já usavam — e passa a mostrar também o estado do
  monitor e dos backups.

- **O convite de equipe recusa nascer sem segredo em produção** O token do convite de equipe é assinado com o segredo da instalação
  (`INTERNAL_SECRET`). Se o segredo faltasse, o código caía num valor fixo de
  desenvolvimento — uma string que está no repositório público, ou seja, um
  convite que qualquer pessoa poderia forjar. Na prática isso nunca acontecia
  numa instalação normal, porque o sistema já se recusa a subir em produção sem
  esse segredo; mas a última linha de defesa não pode depender da primeira.
  Agora, em produção, sem segredo, o convite falha alto em vez de sair assinado
  com o valor conhecido. Instalações feitas pelo instalador não mudam em nada:
  ele sempre gerou o segredo.

## [1.16.0] — 2026-09-12

### Adicionado

- **Chat interno — a equipe conversa entre si sem sair do CRM** Um ícone de chat na barra superior, ao lado da busca, abre o
  **chat da equipe**: um painel com os canais à esquerda e a conversa à direita,
  como o WhatsApp da equipe — só que dentro do CRM, sem misturar com as
  conversas dos clientes.

  Os canais:

  - **Geral** — toda a equipe.
  - **Um por setor** — quem está no setor e a gestão. Nasce sozinho quando o
    setor é criado.
  - **Conversa direta** — você e uma pessoa. "Conversa direta" na lista, escolha
    com quem, e pronto; o mesmo par nunca vira duas conversas.

  A mensagem do colega aparece na hora, sem recarregar. Com o painel fechado, um
  aviso mostra quem escreveu e o começo do texto, com "Abrir" para ir direto ao
  canal. O ícone na barra mostra quantas mensagens você ainda não viu; abrir o
  canal zera a contagem dele.

  Quem vê o quê é regra do banco, não da tela: um atendente que não está no
  setor financeiro não vê o canal do financeiro, e a conversa direta entre duas
  pessoas é só delas — nem o gestor lê. O histórico fica guardado.

  Só texto nesta primeira versão: sem anexos, sem menções, sem reações. Contas
  de leitura (viewer) não participam do chat.

- **Mensagens prontas com parâmetros, preenchidos numa janelinha na hora de usar** Uma resposta rápida pode ter lacunas: **{{numero_pedido}}**, **{{valor}}**,
  **{{data_entrega}}** — qualquer nome entre chaves duplas vira um campo. Na hora
  de usar a mensagem no inbox, abre uma janelinha com um campo por lacuna, na
  ordem em que aparecem no texto, e uma prévia de como a mensagem vai sair. "Usar
  mensagem" põe o texto pronto no campo de escrever; o envio continua sendo o
  botão de sempre, para dar uma última olhada antes de chegar no cliente.

  Três lacunas chegam preenchidas sozinhas: **{{nome}}** e **{{primeiro_nome}}**
  (do cadastro do contato) e **{{atendente}}** (quem está logado). Elas aparecem
  na janelinha já com valor e podem ser corrigidas ali. Se o contato não tem nome
  no cadastro, a janelinha pergunta — antes, "Olá {{nome}}" ia assim mesmo para
  o cliente.

  Mensagem sem lacuna livre entra direto no campo, como sempre entrou.

  No cadastro da mensagem (Configurações → Atendimento → Respostas rápidas) há
  botões para inserir as lacunas automáticas no ponto do cursor, um campo para
  criar uma lacuna nova, e uma linha que mostra o que a mensagem vai pedir. A
  lista mostra as lacunas de cada mensagem.

  No campo de escrever do inbox há um botão ⚡ (o mesmo símbolo que o WhatsApp
  Business usa) que abre a lista de mensagens prontas — o atalho "/" no começo
  do texto continua funcionando.

  Para começar uma conversa com um contato que ainda não escreveu, o caminho é o
  de antes: Contatos → "Iniciar conversa no Inbox" → escolher a mensagem pronta.

- **Setores — a conversa vai para um grupo de pessoas, e o cliente escolhe qual no primeiro contato** Uma loja de informática tem assistência, financeiro e recepção. Agora o CRM
  tem isso também: **setores**. Em Configurações → Organização → Setores você
  cria os setores, dá uma cor a cada um e diz quem atende em cada um. Uma pessoa
  pode estar em mais de um setor.

  **Quem está num setor vê a fila do setor.** Um atendente da assistência vê as
  conversas da assistência e as que ainda não têm setor; não vê as do
  financeiro. Gestores e administradores continuam vendo tudo, e quem não está
  em setor nenhum também. As mensagens seguem a mesma regra da conversa.

  **O menu de primeiro contato.** Ligue-o na mesma tela e, quando alguém escrever
  pela primeira vez, o sistema responde com a saudação e a lista numerada
  (1 - Assistência, 2 - Financeiro, 3 - Recepção). O cliente responde com o
  número ou com o nome — sem acento, com erro de digitação, "quero o 2", tudo
  vale — e a conversa vai para o setor. Se não der para entender, o sistema
  lembra uma vez; depois, a conversa cai no setor padrão que você escolher (ou
  fica na fila geral). Enquanto o menu está no ar, o atendimento automático não
  responde: primeiro o setor, depois o atendimento. A saudação, o lembrete e a
  confirmação são seus para escrever, e a tela mostra a prévia de como o cliente
  vai receber.

  **Transferir entre setores.** No cabeçalho da conversa, "Opções → Transferir
  para setor…". A conversa vai para a fila do setor escolhido — quem era o
  responsável deixa de ser — e o fio ganha a linha "Fulano transferiu para o
  setor Financeiro". A escolha do cliente no menu também aparece ali.

  **No inbox:** a etiqueta colorida do setor em cada conversa e um filtro "Todos
  os setores" ao lado dos outros. O rodízio de atendimento, quando ligado,
  passa a sortear só entre as pessoas do setor da conversa.

  Nada muda para quem não criar setor nenhum.

### Alterado

- **O menu lateral saiu; a navegação sobe para a barra e a conversa ganha a tela inteira** O menu lateral foi removido. Ele carregava vinte links em seis grupos e ocupava
  240 pixels de toda tela — inclusive do inbox, que é onde o atendente passa o
  dia. Sem ele, a conversa vai de borda a borda: em um monitor de 1280 pixels, a
  área de mensagens quase dobra.

  A navegação passou a ter duas portas, e só duas:

  - **As abas na barra superior**, ao lado da busca: **Inbox**, **Contatos**,
    **Funis**, **Agenda** e **IA**. São as telas de uso diário, nessa ordem — a
    ordem do WhatsApp, de onde vem quem usa isto. Em telas menores que 1024
    pixels as abas viram ícones; abaixo de 768, uma gaveta.
  - **Configurações**, pela engrenagem ao lado da busca. Ela deixou de ser "só a
    sua conta e a sua empresa" e virou o **inventário do sistema inteiro**:
    Atendimento, CRM, Agente de IA, Canais, Análise e Organização, cada grupo
    uma seção, cada tela um cartão com a frase que diz para que serve. Tudo que
    não é aba está ali — e continua no atalho de busca (⌘K / Ctrl+K), que já
    varria o mesmo registro.

  O que mudou de lugar, para quem já sabia o caminho antigo:

  - **Conexões**, **Webhooks**, **Nuvemshop**, **Desempenho**, **Audit Log**,
    **Radar**, **Respostas rápidas**, **Produtos**, **Etapas do funil** e
    **Marcadores** eram itens do menu; agora estão em Configurações, no grupo de
    sempre.
  - **Agentes**, **Follow-ups** e **Roteadores** eram itens do menu; a aba
    **IA** abre a vitrine com eles e com as outras dez telas de IA.
  - A **versão instalada** e o aviso de **"Nova versão"** (só para o dono do
    servidor) saíram do rodapé do menu e foram para o menu do avatar, no canto
    direito — com um ponto pulsando sobre o avatar quando há versão nova.
  - A **bolinha de saúde das conexões** ficava ao lado de "Conexões" no menu;
    agora fica sobre a engrenagem de Configurações, para quem é admin.

  Nada muda de endereço: todo link salvo continua abrindo a mesma tela. A
  preferência "menu recolhido" deixa de existir, porque não há mais menu para
  recolher.

## [1.15.0] — 2026-09-07

### Adicionado

- **A conversa avisa quem assumiu** Duas pessoas com a mesma conversa aberta é o normal num time, e nada na tela
  dizia que alguém já tinha assumido — quem chegava depois respondia por cima do
  colega. Agora aparece uma linha no meio da conversa: *"Fulano assumiu esta
  conversa"*, junto com transferências, liberações e a passagem do automático para
  uma pessoa. Ela chega sozinha, sem recarregar a página.

  O aviso é discreto de propósito — cinza e centrado, como o "Fulano entrou no
  grupo" do WhatsApp. Se tivesse o mesmo destaque da nota interna, uma conversa
  com quatro trocas de responsável viraria uma parede amarela e a nota de verdade,
  escrita por alguém, perderia a atenção que tem hoje.

  Quando quem agiu foi você, a linha diz **"Você"** em vez do seu nome.

- **Instagram Direct — a base pronta, a conexão em breve** O canal já existe no sistema, ao lado do WhatsApp: a caixa de entrada, os
  marcadores, a fila e as regras de silêncio da IA vão funcionar para ele sem nada
  de novo. A aba **Instagram** em Conexões mostra o que falta.

  **Ainda não dá para conectar**, e o que falta não depende deste sistema: a conta
  precisa ser Profissional e ligada a uma Página do Facebook, e a Meta precisa
  aprovar o aplicativo para ler e responder mensagens (App Review), às vezes com
  verificação da empresa por documento. Esses passos levam de dias a semanas.
  Assim que a aprovação sair, a tela ganha o botão de conectar.

- **Marcadores com cor, criados pelo gerente** Os marcadores de conversa existiam e dava para filtrar por eles, mas **não havia tela para criar nenhum** — só quem tivesse acesso ao banco conseguia definir o
  vocabulário da empresa. Agora tem: **Funis › Marcadores**, onde o gerente cria,
  renomeia, escolhe uma cor entre oito e vê **quantas conversas carregam cada marcador**.

  Quem atende continua aplicando marcador na conversa como sempre; criar o
  vocabulário oficial é do gerente, e a diferença importa: é ela que faz a
  contagem significar alguma coisa em vez de dividir "urgente" em quatro grafias.

  A tela mostra também uma lista que não existia em lugar nenhum: **"Em uso, mas fora da lista"** — os marcadores que alguém digitou direto na conversa e que não
  estão no vocabulário. São eles que quebram o filtro e dividem a contagem sem
  aparecer. Um clique promove qualquer um deles a oficial.

- **O onboarding pergunta primeiro se você quer a IA** Quem chegava para cadastrar a empresa caía direto na configuração do atendente
  de IA, mesmo querendo só o CRM. Agora a primeira tela oferece dois caminhos:
  **começar com o atendente de IA** (o caminho de sempre, com a configuração e o
  teste do agente) ou **começar só com o CRM** — negócio, WhatsApp, funil e
  equipe, deixando a IA para depois.

  Quem escolhe só o CRM não perde nada: os passos da IA continuam disponíveis
  quando quiser ligá-la, e o resumo do onboarding para de cobrar o que você
  decidiu não usar agora.

- **Os grupos de WhatsApp aparecem no CRM** Até agora toda mensagem de grupo era descartada na entrada, e o grupo nem
  existia no sistema. Agora ele vira conversa como qualquer outra, com uma visão
  **Grupos** própria na caixa de entrada — separada de propósito: um grupo de 40
  pessoas produz dezenas de mensagens por hora e empurraria para fora da primeira
  página justamente o cliente que está esperando resposta.

  Dentro do grupo, cada mensagem mostra **quem escreveu**, como no WhatsApp. E o
  que você digita no grupo pelo próprio celular também aparece aqui — sem isso, o
  CRM mostraria meia conversa, o que é pior do que nenhuma porque parece completa.

  Para os grupos que você **já participa** e que estão parados, há o botão
  **"Importar grupos do WhatsApp"** dentro da visão Grupos. Ele também é quem traz
  o nome de cada um: a mensagem de grupo carrega o nome de quem escreveu, e não o
  assunto do grupo. Dá para rodar quantas vezes quiser — reimportar conserta nomes
  e renomeia os grupos que mudaram de assunto no WhatsApp.

  Na primeira importação o WhatsApp pode ficar alguns segundos reconectando: é a
  conexão recebendo a configuração que passa a entregar mensagem de grupo.
  Acontece uma vez só.

  **A IA continua calada em grupo**, como já era: o agente ignora grupos por
  padrão, e isso segue configurável na tela dele.

  A importação **não traz histórico**: o grupo entra vazio e passa a receber o que
  chegar dali em diante.

### Alterado

- **A área de conversa ficou com a cara do WhatsApp** Quem atende passa o dia entre o WhatsApp Web e o CRM, e a diferença visual entre
  os dois custava tempo. A conversa agora tem fundo com textura discreta, balões
  com rabinho, mensagens seguidas da mesma pessoa agrupadas e a hora junto do
  texto — o mesmo desenho que a mão já conhece.

  A cor dos balões enviados continua sendo **a cor da sua marca**, não o verde do
  WhatsApp: a tela fica familiar sem deixar de ser sua.

- **As ações da conversa moraram num menu "Opções"** O topo da conversa tinha cinco botões concorrendo pelo mesmo espaço e o nome do
  contato espremido no meio. Agora **Assumir** (ou **Liberar**) fica à vista,
  porque é a ação do dia a dia, e o resto — transferir, lembrar depois, devolver ao
  automático, pausar o automático, arquivar — mora num menu **Opções**.

  As visões da caixa de entrada (Fila, Minhas, Todas, Automático, Arquivadas)
  também viraram um menu, com a visão atual e a contagem dela sempre visíveis no
  botão. A lista de conversas ganhou a largura que as abas ocupavam.

  **"Fechar" agora se chama "Arquivar"**, e a aba "Fechadas" virou "Arquivadas" —
  a conversa nunca foi apagada, e o nome antigo sugeria o contrário.

- **Os atalhos de uma tecla saíram da caixa de entrada** Apertar **E** com o foco fora do campo de texto abria a pergunta "fechar
  conversa?". O mesmo valia para **A** (assumir) e **R** (focar a resposta): eram
  atalhos de uma letra só, sem tecla modificadora, e na caixa de entrada a mão fica
  o tempo todo entre a lista e o campo de escrever. Clicar numa conversa tira o
  foco do campo, e a tecla seguinte virava comando.

  Saíram todos, e com eles a janela de ajuda que os listava.

  **Enter e Shift+Enter continuam** — eles não são atalho, são o comportamento do
  campo de escrever, como em qualquer aplicativo de conversa. A busca (Ctrl+K) e a
  troca de tema também ficam: exigem tecla modificadora e não disparam sozinhas
  enquanto alguém trabalha.

## [1.14.0] — 2026-09-04

### Adicionado

- **A IA pode ser limitada a atender só leads de origem conhecida** Num número de WhatsApp que também é usado para falar com clientes, fornecedores
  e contatos pessoais, a IA respondia todo mundo assim que um agente era
  publicado. Agora dá para ligar, por canal, o modo "só atende quem eu autorizei":
  a IA fica em silêncio por padrão e só assume a conversa quando o lead veio de
  uma origem elegível — uma submissão nova de formulário, uma campanha
  identificada, ou uma liberação manual pela tela. Histórico antigo, existência do
  contato, conversa anterior ou reinício de um worker nunca autorizam sozinhos.

  Esse limite vale para TODOS os caminhos de resposta automática — o motor do
  agente, o follow-up, o texto fixo de fluxo, o worker de resposta legado e a
  passagem para humano por sentimento. Não há atalho: nenhum deles envia mensagem
  de IA para uma conversa não autorizada.

  Além disso, e independentemente desse modo: quando você responde um cliente à
  mão pelo próprio WhatsApp (celular, ou outra plataforma na mesma conta), a IA
  para naquela conversa para não responder junto.
  **Essa pausa dura uma hora, e se renova a cada mensagem sua.**
  Enquanto você estiver atendendo, a IA continua calada; quando você para, a hora
  corre e ela volta a atender aquela conversa sozinha. Você não precisa lembrar de
  religar nada.

  Se quiser a IA de volta antes da hora, é o botão "devolver ao automático" na
  conversa. E se quiser que ela fique parada por tempo indeterminado, é o mesmo de
  sempre: assumir a conversa pela tela — aí ela só volta quando você devolver.
  Nenhuma dessas coisas apaga a origem do lead.

  Quem não ligar o modo "só atende quem eu autorizei" mantém o comportamento de
  antes para todo o resto.

- **Importar leads de uma planilha** A lista de clientes que já está no Excel agora entra no funil sem digitação. Em
  **Funis**, o botão "Importar planilha" pede um arquivo CSV e cria um negócio por
  linha, na primeira etapa do funil escolhido.

  O importador reconhece os cabeçalhos usuais — nome, telefone, e-mail, valor,
  origem, tags, observação — em português, com ou sem acento, e aceita o
  ponto-e-vírgula que o Excel brasileiro usa. Valor escrito como "R$ 1.200,00"
  entra certo.

  Quando a planilha traz telefone, o contato é criado junto e ligado ao negócio —
  e o mesmo número repetido em várias linhas vira um contato só, não vários.

  Nada é aceito no escuro: ao terminar, a tela mostra quantos negócios entraram,
  quantos contatos foram criados, quais colunas o importador não reconheceu e
  quais linhas foram recusadas, com o motivo e o número da linha como você a vê na
  planilha. Uma linha com erro não derruba as outras.

  Há uma planilha modelo para baixar, para quem prefere começar do formato certo.

  Isto veio da contribuição de James, da Clínica Centro do Sorriso
  (**@clinicacentrodosorrisosc-code**).

### Corrigido

- **A chave da OpenRouter passa a ser conferida de verdade antes de a tela dizer que está validada** Ao cadastrar uma chave da OpenRouter em **Agente de IA › Credenciais**, o sistema conferia
  a chave contra o catálogo de modelos do provedor — um endereço que responde a
  qualquer um, com chave errada ou sem chave nenhuma. Na prática, qualquer texto
  colado ali era gravado como credencial validada, e o cartão passava a mostrar
  "Validada" com o final da chave ao lado.

  O erro só aparecia depois, na primeira mensagem que o agente tentava responder,
  e aparecia como "User not found." — um texto que não fala em chave nem em
  credencial. Quem procurava a causa olhava o modelo, o provedor, o próprio
  atendimento; a tela, enquanto isso, afirmava que a peça quebrada estava boa.

  Agora a prova é feita contra o endereço que exige a credencial. O catálogo
  continua sendo lido em seguida, porque é dele que sai a lista de modelos que a
  tela mostra — ali ele é dado, não prova. E catálogo fora do ar não recusa mais
  uma chave que já provou ser válida: seria trocar um erro de credencial por um de
  indisponibilidade, e mandar quem opera caçar defeito na chave certa.

  Uma ressalva sobre em que versão isto entrou: a correção já está no ar desde a
  **1.13.0**. O que chega atrasado é esta nota — a mudança foi publicada sem ela,
  e por isso não apareceu na lista daquela versão.

  Chave boa continua sendo aceita do mesmo jeito, e não há passo de atualização.
  A única coisa que vale conferir é o que foi cadastrado antes: se a sua chave da
  OpenRouter é anterior à 1.13.0 e o atendimento falha sem motivo aparente, abra
  **Agente de IA › Credenciais** e use o botão de revalidar — as setas em círculo, no
  cartão da credencial. A resposta que ele dá agora é real.

  Isto veio da contribuição de **@Elevstudio-Dev**.

- **O aviso de erro da importação de planilha volta ao raio de borda do produto** A caixa de aviso da tela de importar leads estava com o canto arredondado pela
  metade — 4px em vez dos 8px que o resto do produto usa. É pequeno e é visível:
  ela fica ao lado de outros blocos com o raio certo.

  A causa é da migração para o Tailwind 4, que mudou o significado de `rounded`
  puro. Quem escreveu a tela usou o nome que valia antes.

- **A troca de senha pela linha de comando volta a encontrar o usuário** Quem perde o acesso a uma instalação sem SMTP — o estado normal de um self-host
  recém-instalado — só tem um caminho de volta: o `reset-password.sh` do kit. Ele
  não funcionava para **ninguém**. Não era intermitente nem dependia do e-mail:
  qualquer endereço, existente ou não, recebia a mesma resposta seca de "usuário
  não encontrado", e a pessoa ficava trancada do lado de fora do próprio sistema.

  A causa era uma consulta escrita na sintaxe errada. O script pedia ao servidor de
  autenticação um filtro no formato do banco (`email.eq.<endereço>`), e esse
  servidor não fala esse formato — ele usa a expressão inteira como texto de busca.
  Como nenhum e-mail contém o pedaço `email.eq.`, a busca não achava nada, sempre.

  Agora a consulta vai no formato que o servidor entende. E, como a busca dele é por
  trecho do endereço, o script passou a exigir o e-mail **inteiro** antes de aceitar
  o resultado: pedir `ana@empresa.com` também traz `mariana@empresa.com`, e entregar
  a pessoa errada a um comando que TROCA SENHA seria pior que não achar ninguém. Na
  dúvida ele não devolve nada — quem chama vê "não encontrado", que é ruim mas se
  resolve; a senha de outra pessoa trocada, não.

  Quem opera uma VPS não precisa fazer nada além de atualizar. Nenhuma configuração
  muda, nenhum arquivo precisa ser editado à mão.

- **Anonimizar um contato retoma de onde parou, em vez de dizer que já foi** A anonimização de um contato remove os dados pessoais em três lugares: o
  cadastro do contato, os títulos dos negócios dele e o histórico de atividades.
  Se a operação era interrompida no meio — o navegador desistindo, o servidor
  reiniciando —, o primeiro lugar ficava pronto e os outros dois não.

  E não havia como terminar: clicar em "Anonimizar" de novo respondia **"já anonimizado"**
  e não fazia mais nada. O contato ficava para sempre com nome de
  cliente visível dentro dos negócios e do histórico — que é exatamente o dado que
  a anonimização existe para remover, e que a lei dá prazo para remover.

  Pior: nesse estado a tela **não mostra botão nenhum** — assim que o contato
  consta como anonimizado, o botão dá lugar a um aviso. Não havia como pedir a
  retomada nem sabendo que ela era necessária.

  Agora a verificação diária do sistema encontra sozinha as anonimizações que
  ficaram pela metade e termina o serviço, sem ninguém precisar procurar contato
  por contato. Como a lei dá prazo, esse conserto não podia depender de alguém
  lembrar de clicar. Rodar de novo num contato já inteiro não escreve nada, e o
  registro de auditoria mostra o que foi realmente feito, em qual contato e em que
  dia — separado da execução original, para a data em que o titular exerceu o
  direito não ser sobrescrita.

- **A proteção de envio volta a aceitar a data de hoje** Em **Conexões › Proteção de envio**, informar hoje em "este número é usado
  desde" era recusado durante a manhã inteira: até as 9h no relógio de quem
  opera no Brasil, salvar devolvia *"Campos inválidos."* e não gravava nada — nem
  a janela de horário, nem o intervalo entre envios, nem o teto diário que você
  tinha acabado de mudar na mesma tela.

  O motivo: o campo pergunta um DIA, mas a verificação o comparava com a hora
  exata em Londres. Um dia não tem hora — ele começa em horários diferentes em
  cada parte do mundo —, e por isso "hoje" só era aceito depois do meio-dia
  londrino. Agora a verificação compara dias com dias, e só recusa a data que
  ainda não chegou em canto nenhum do planeta.

  O calendário do campo também parou de oferecer o dia errado: depois das 21h ele
  mostrava amanhã como escolha possível.

  Data futura continua recusada, e data antiga continua sendo o caso normal — é
  informando a data antiga que um número usado há meses deixa de ser tratado como
  recém-criado e sai do teto de 20 envios por dia.

- **O painel de IA para de avisar que um modelo não enxerga imagens quando ele enxerga** Duas informações erradas no painel de provedores, e as duas faziam quem opera
  tomar decisão contra o que o sistema realmente faz.

  **A primeira:** o painel avisava que um modelo "não enxerga imagens" e que fotos
  e comprovantes do cliente seriam ignorados — sobre modelos que enxergam, e num
  sistema onde a leitura estava funcionando. Na mesma instalação em que o aviso
  aparecia, o print que o cliente enviou virou descrição correta para o atendente.

  O painel lia uma tabela de catálogo; o atendimento lia outra coisa. Agora os
  dois respondem pela mesma fonte, e o painel não pode mais discordar do que
  acontece de verdade. Onde o sistema não conhece o modelo — o seu, ou um de um
  serviço próprio —, o catálogo continua sendo a resposta, e a falta de informação
  continua sendo dita como falta de informação, não como "não funciona".

  **A segunda:** quem usa a OpenRouter tinha o problema INVERTIDO — e ele é pior,
  porque não tem sintoma. Ali o sistema não sabia dizer se um modelo enxerga: ele
  olhava só o começo do nome. Como `openai/gpt-4o` enxerga e `openai/gpt-3.5-turbo`
  não, e os dois começam igual, um palpite pelo começo do nome erra metade das
  vezes — e a OpenRouter já informa a resposta certa, modelo por modelo, quando o
  catálogo é sincronizado na instalação.

  O efeito prático era duplo. O painel deixava de avisar quando o aviso era
  verdadeiro, então quem opera achava que o comprovante do cliente estava sendo
  lido e não estava. E o atendimento chegava a enviar a imagem para um modelo que
  não a aceita, o que fazia a resposta daquela mensagem falhar. Agora, quando a
  OpenRouter informa a capacidade, é ela que vale — e quando não informa, o
  sistema volta a dizer que não sabe, em vez de afirmar.

  **A terceira:** o ponto "Ouvir o áudio do cliente" mostrava um modelo de
  conversa, com "usando o padrão da organização" — ao lado do próprio texto do
  ponto, que diz que a transcrição usa o padrão da OpenAI. A mesma tela afirmava
  duas coisas incompatíveis, e modelo de conversa não transcreve áudio.

  Agora ele mostra o que de fato transcreve. Trocar o modelo de conversa nunca
  mudou nada ali; o que muda é a tela parar de sugerir que mudaria.

  Para quem opera uma instalação, nada muda no dia a dia: nenhuma configuração
  nova, nenhum passo de atualização. O que muda é que o painel volta a descrever
  o sistema que está rodando.

- **Salvar o rascunho de um agente para de escrever por cima de um rascunho antigo** Na tela de um agente, "Salvar rascunho" podia gravar numa versão **diferente**
  da que estava aberta na tela — e apagar, no caminho, um rascunho antigo que a
  própria tela prometia estar guardado.

  O estado que produzia isso é comum e tem um gatilho conhecido: quem tinha
  trabalho em andamento num rascunho e usou o botão **Reverter**, na aba
  Histórico. Reverter cria uma versão nova e a publica na hora; o rascunho que
  existia fica, a partir dali, "atrás" da versão publicada. A tela sabe disso e
  avisa, no selo ao lado do nome do agente: *"o rascunho v5 é anterior a esta
  versão e foi superado por ela — ele continua no Histórico."*

  Só que o servidor não sabia. Ele procurava "o rascunho de maior número" e
  gravava ali. Duas consequências, nenhuma delas com mensagem de erro:

  - **O trabalho parecia sumir.** O aviso verde dizia "Rascunho v5 salvo.", a
    página recarregava, e a tela voltava a mostrar o texto anterior — porque ela
    não reabre um rascunho superado, e o botão de publicar também não o oferece.
    Quem estava editando via "salvo" e nada mudando, sem ter o que fazer a
    respeito.
  - **O Histórico perdia conteúdo, em silêncio.** Aquele rascunho v5 é um
    retrato: a linha dele no Histórico existe para mostrar o que estava escrito
    ali. Regravá-lo trocava esse conteúdo por um texto que ninguém rascunhou
    naquele momento, sem aviso e sem volta.

  Agora o servidor decide em qual versão escrever pela **mesma regra** que a tela
  usa para decidir qual versão abrir. Quando o rascunho existente está superado,
  a gravação nasce numa versão nova — que é a que a tela reabre e o botão publica
  — e o rascunho antigo fica intacto no Histórico, como estava prometido.

  Junto vem um cuidado que não aparece na tela mas decide o resultado: quem é a
  versão publicada passa a ser sempre o **ponteiro que o atendimento executa**, e
  não o rótulo "publicada" gravado na linha da versão. Os dois já se contradizem
  em instalações reais, e a resposta otimista era a errada.

  Para quem opera uma instalação, nada muda no dia a dia: nenhuma configuração
  nova, nenhum passo de atualização, nenhuma mudança no banco. O que muda é que
  "salvei" volta a significar "está salvo onde você está vendo".

- **Os e-mails de acesso deixam de apontar para um endereço que não existe** Numa instalação feita pelo caminho documentado, os e-mails de recuperação de
  senha, de confirmação de cadastro e de aceite de convite chegavam com um link
  para `localhost:3000` — um endereço que só existe na máquina de quem programa.
  O e-mail chegava, a pessoa clicava, e o navegador dizia que a página não existe.
  Na prática, **ninguém conseguia redefinir a própria senha.**

  O endereço certo mora no painel do Supabase, e o instalador já sabia configurá-lo
  sozinho — só que precisava de um token que ele nunca pedia. O aviso existia, mas
  saía no meio de um registro de dez minutos, logo antes de uma tela verde dizendo
  "Instalação concluída". Ninguém voltava para ler.

  Agora o instalador pergunta esse token. Ele é opcional e **não fica salvo** —
  abre a conta inteira do Supabase, então é usado uma vez e descartado, e nem
  sequer entra no rascunho que guarda suas respostas para o caso de a instalação
  ser interrompida. Por isso, se você recomeçar uma instalação, ele é a única
  pergunta que volta a ser feita; a tela diz isso na hora, e apertar Enter pula.

  Quem preferir pular continua podendo: a instalação termina repetindo o passo que
  falta, com o seu domínio já preenchido, em vez de deixar a descoberta para o dia
  em que alguém esquecer a senha. E quando o passo automático roda mas o endereço
  não fica como este sistema precisa — porque o seu projeto já tinha outro
  endereço escolhido, por exemplo —, ele passou a dizer isso em vez de terminar
  com um "pronto" verde.

  **Se você já tinha instalado antes desta versão**, a próxima atualização mostra
  esse mesmo passo uma vez, com o seu domínio preenchido, e não repete depois.

### Do projeto de origem

Esta versão traz junto a 1.13.0 do Elev CRM, o projeto do qual o Elev CRM
deriva — 229 mudanças de código. Os itens abaixo estão em uma linha cada; a
explicação longa de cada um está no CHANGELOG daquele projeto.

**Alterado**


- O CRM instala em Postgres 15, não só em 17.

**Corrigido**


- A busca do Inbox passa a achar pelo nome e pelo telefone do cliente.
- A inteligência artificial não se cala mais por três horas depois de responder.
- A proteção de envio volta a salvar sem a data do número.
- A atualização volta a chegar quando alguém aprova outra coisa durante o fechamento da versão.
- Áudio que demora para transcrever não faz mais o agente dizer "não entendi".
- Uma instabilidade passageira do provedor de IA deixa de matar o atendimento na primeira rajada.
- O endereço interno do seu servidor deixa de aparecer na página pública de saúde.
- Instalar pelo canal padrão não mistura mais versões entre os serviços.
- Loja com catálogo grande volta a achar o próprio produto.
- Fechar um negócio parou de avisar duas vezes, e o card não some mais numa coluna arquivada.
- O atendente de IA passa a enxergar os compromissos já marcados do cliente.
- O agente para de dizer que o cliente não tem nada marcado quando tem.
- O agente para de repetir uma pergunta que o cliente já respondeu.
- Os avisos coloridos do sistema voltam a ter cor.
- Um fluxo de retorno publicado não abre mais vazio na tela.
- O limiar de sentimento passa a vir do agente que atende aquela conversa.
- O nome, a descrição e a ordem do agente passam a ser salvos de verdade.
- "Quero 2 iPhone 15" volta a encontrar o iPhone 15.
- O prompt que você salva passa a ser o que o agente realmente executa.
- Título de novidade com aspas no meio chega inteiro à tela de atualização.
- Um WhatsApp fora do ar deixa de pendurar a tela até o navegador desistir.
- Planilha exportada do Excel com acento entra inteira, sem virar caractere estranho.
- Quem não é administrador volta a ver a lista de credenciais de IA.
- A tela de chaves de IA explica o que deu errado e mostra quantos modelos a chave alcança.

## [1.13.0] — 2026-09-04

### ⚠️ Requer atenção

- **Nada a fazer à mão.** O conserto do tempo real é uma mudança de política no
  banco, e o `update.sh` reaplica o `baseline.sql` — ela entra sozinha. Se você
  aplica o schema por fora, garanta que este release passou pelo banco antes de
  concluir que a atualização terminou.

### Corrigido

- **O Inbox voltou a mostrar a mensagem do cliente chegando.** Este é o motivo
  desta versão. A entrega em tempo real estava morta e mentindo: o canal
  respondia "conectado", não havia erro na tela nem no navegador, e a mensagem
  só aparecia depois de atualizar a página. Quem atende via a conversa parada
  enquanto o cliente esperava resposta.

  A causa estava no banco. O Realtime decide quem recebe cada mudança avaliando
  a regra de acesso da tabela **com o papel de cada assinante conectado**. As
  regras valiam também para o papel anônimo — e as funções de acesso são
  negadas a ele de propósito. Para esse assinante a função não devolvia "não":
  ela levantava erro. E um erro ali derruba a entrega **do lote inteiro**,
  inclusive para quem estava autenticado e tinha todo o direito de receber.

  Um assinante anônimo existe em toda instalação, porque o navegador se conecta
  antes de o login chegar ao socket. Um só bastava para calar todo mundo.
  Medido: 75 erros no registro do Realtime e uma jornada de teste falhando 5 de
  6 vezes; depois do conserto, 3 de 3 e nenhum erro novo.

- **Chave de IA recusada agora diz o que houve e o que fazer.** A tela mostrava
  o código cru — `auth_failed_401` — e nada mais. Agora diz se o problema é a
  chave, o limite de uso, o provedor fora do ar ou a rede do servidor, com o
  link para gerar outra chave naquele provedor. O motivo técnico continua na
  tela, ao lado, para quem for investigar.

- **Publicar um fluxo de follow-up não perde mais o clique.** O aviso de
  "rascunho salvo" aparecia por cima do botão e engolia o toque seguinte, sem
  nada explicando por que o botão "não funcionou". Publicar salva calado agora;
  o botão Salvar continua avisando.

- **Treze avisos falavam português com a interface em espanhol.** Quatro deles
  já tinham tradução escrita e nunca ligada.

### Adicionado

- **O cabeçalho da conversa mostra rosto, telefone e há quanto tempo o cliente
  espera.** O contador só aparece quando a bola está do nosso lado: some quando
  alguém já respondeu, quando o cliente nunca escreveu, e quando a conversa foi
  encerrada.
- **O limite de primeira resposta é por organização**, em
  `organizations.settings.sla.primeira_resposta_minutos`. Sem configuração, 15
  minutos.
- **Assumir a conversa passa a dar dono ao negócio**, quando há um só negócio
  aberto — antes ficava "sem responsável" mesmo depois de assumir.
- **Criar negócio à mão avisa quando aquele contato já tem um aberto**, em vez
  de deixar dois cards duplicados no funil.
- **A instalação nasce com a marca configurada.** Quem instala e aperta Enter
  na pergunta do nome recebe a marca do produto, não a do projeto de origem.

## [1.12.1] — 2026-09-03

Primeira versão publicada pela Elev Studio, a partir da 1.12.0.

### ⚠️ Requer atenção

- **As imagens passam a vir de `ghcr.io/elevstudio-dev`.** Quem tiver uma
  instalação anterior apontando para o namespace antigo precisa atualizar as
  três linhas `APP_IMAGE`, `WORKER_IMAGE` e `SCHEDULER_IMAGE` do `.env`. Em
  instalação nova o `install.sh` já grava o valor certo e não há nada a fazer.

### Corrigido

- **A credencial da OpenRouter voltou a ser conferida de verdade.** A validação
  batia em `/api/v1/models`, que é público: respondia 200 sem header nenhum, e
  por isso qualquer texto era gravado como chave válida. A tela dizia "validada"
  e a falha só aparecia quando um cliente escrevia, como `User not found.` — uma
  mensagem que não fala em credencial. Agora a prova é `/api/v1/key`, que exige
  a chave, e uma chave morta é recusada na hora de salvar.

- **O build de E2E parou de morrer sem dizer o motivo** quando o `.env.local` não
  traz `NEXT_PUBLIC_SUPABASE_URL` — o caso de quem só configurou a marca.

- **A suíte parou de reprovar em instalação com marca própria.** Três testes
  liam `APP_NAME` do ambiente, então trocar o nome do sistema deixava o
  `pnpm test:unit` vermelho sem nada estar quebrado.

### Adicionado

- **Probabilidade apostada pelo vendedor** (`commit_probability_pct`, 0 a 100) no
  negócio, ao lado da que a IA calcula. As duas discordarem é o sinal útil.
  Negócio sem aposta fica de fora da previsão ponderada e volta contado à parte,
  em vez de entrar como zero.

## [1.12.0] — 2026-09-02

### Adicionado

- **Catálogo de produtos próprio — com o preço que a IA responde ao cliente** Quem vende produto agora tem onde cadastrar o que vende. Antes, o único catálogo
  do sistema era o espelho de uma loja Nuvemshop: quem não usa Nuvemshop — a loja
  de rua, o showroom, quem vende pelo WhatsApp e só — não tinha lugar nenhum para
  pôr preço, e o agente de IA respondia "vou confirmar com a equipe" para a
  pergunta mais comum que existe, que é "quanto custa".

  Há uma tela nova em **Produtos**, no menu do CRM. Dá para cadastrar um a um, e dá
  para **importar a planilha que a loja já tem** — o arquivo do Excel, com os
  nomes de coluna que ela já usa (`código` ou `sku`, `preço` ou `valor`,
  `estoque` ou `qtd`). Reimportar a mesma planilha com preços novos **atualiza** os
  produtos em vez de duplicar, que é o gesto real de quando o custo muda.

  A importação recusa em vez de adivinhar. Uma linha com preço que não dá para ler
  não entra, e o relatório diz qual linha e qual foi o texto encontrado — um chute
  aqui vira preço errado dito a um cliente três dias depois. As linhas boas entram
  mesmo assim: uma planilha de 300 itens não morre inteira por causa da linha 7.

  Para a IA, a diferença é maior do que parece. A busca dela entende o cliente que
  escreve "ifone 15 128" e devolve exatamente o modelo de 128GB — nunca o de
  256GB, mesmo sendo quase o mesmo texto, porque é aí que o preço sai errado. E
  quando dois produtos casam igualmente bem, ela **pergunta** em vez de escolher.

  Só quem é gerente ou administrador altera preço; quem atende lê. Nada muda para
  quem já usa a integração com Nuvemshop — aquele catálogo continua onde estava.

### Corrigido

- **O segundo material que você ensina ao agente volta a funcionar** Ensinar mais de um documento ao mesmo assistente não funcionava, e **não havia como perceber**:
  o primeiro material era lido normalmente, e do segundo em
  diante a tela mostrava "pronto" enquanto o conteúdo nunca ficava disponível para
  a busca. O assistente respondia "não encontrei isso" sobre uma coisa que estava
  escrita num arquivo que você subiu — e nenhum aviso aparecia em lugar nenhum.

  Medido numa instalação real: cinco documentos enviados para o mesmo assistente,
  um funcionou, quatro ficaram parados. Os cinco apareciam como concluídos.

  A causa era interna: a numeração das versões do acervo passou a contar por
  documento, mas a regra do banco continuava contando por assistente — então o
  segundo documento sempre esbarrava no primeiro. Não era intermitente; nunca
  funcionava.

  Agora cada material tem a própria contagem, e os materiais antigos continuam
  válidos como estavam. Se você já subiu documentos que ficaram parados, basta
  reenviá-los depois de atualizar.

  Para quem opera uma instalação, nada muda no dia a dia: nenhuma configuração
  nova, nenhum passo de atualização.

- **O preço da planilha deixa de entrar dez vezes maior no catálogo** O catálogo de produtos aceita uma planilha para a loja não ter de cadastrar item
  por item. A leitura do preço tinha um erro de escala nas duas formas mais comuns
  de uma planilha brasileira chegar.

  **Um centavo escrito com um dígito só.** Quando a célula está formatada como
  número e mostra `1.299,90`, o Excel grava `1299,9` no arquivo — ele corta o zero
  do fim. O sistema lia esse único dígito como separador de milhar e gravava
  **R$ 12.999,00** no lugar de R$ 1.299,90. Dez vezes o preço, sem recusar a linha
  e sem avisar ninguém — e é esse preço que o atendimento automático responderia ao
  cliente.

  **Uma observação escrita ao lado do preço.** Quem escreve `R$ 5.499,00 (promo até
  10)` na mesma célula via os dígitos da observação grudarem no valor, e o produto
  entrava a R$ 54.990.010,00.

  Agora um ou dois dígitos depois da vírgula são sempre centavos — grupo de milhar
  tem sempre três, então um grupo menor não pode ser outra coisa. E célula com
  qualquer texto junto do número passa a ser **recusada**, com a linha apontada no
  relatório e a instrução de como escrever, em vez de virar um número plausível que
  ninguém confere numa lista de 300 itens.

  Para quem opera, nada muda: nenhuma configuração nova, nenhum passo de
  atualização. E nenhum catálogo precisa ser corrigido — o conserto sai na mesma
  versão que traz a importação de planilha, então nenhuma loja chegou a importar
  com o preço errado.

- **O atendimento automático não responde mais por cima de uma conversa entregue a uma pessoa** Quando a IA decide que um caso precisa de gente — cliente irritado, suspeita de
  pedido de descadastro, termo delicado —, ela entrega a conversa e silencia o
  atendimento automático até alguém resolver. A tela mostrava esse estado
  corretamente ("Automático pausado"), mas um segundo motor de resposta, que ainda
  atende instalações sem agente publicado, continuava respondendo assim mesmo.

  O resultado aparecia como o pior tipo de contradição: o painel dizia que uma
  pessoa ia assumir, o cliente recebia mensagem de robô, e ninguém do time ficava
  sabendo. A causa era uma comparação de datas que nunca dava certo para o valor
  "para sempre" que o produto usa nesses casos — a proteção existia no código e
  nunca chegava a agir.

  Agora os dois motores usam a mesma regra, a mesma que move a tela. Para quem
  opera, nada muda no dia a dia: nenhuma configuração nova, nenhum passo de
  atualização. O que muda é que "entreguei para uma pessoa" passa a valer de fato.

## [1.11.1] — 2026-08-31

### Corrigido

- **A Fila mostra quem realmente espera uma pessoa, e a aba do automático deixa de ficar vazia** A Inbox dizia quem estava no comando de cada conversa olhando um campo que o
  atendimento automático nunca consulta. O efeito era grande e silencioso: a aba
  **Fila** listava como "aguardando atendente" conversas que o robô estava
  respondendo naquele instante, e a aba do automático ficava quase vazia mesmo com
  ele atendendo a maior parte da caixa. Numa instalação real, medido: a Fila
  mostrava 83 conversas, a aba do automático mostrava 2, e o robô atendia 47.

  Quem via isso concluía a coisa errada em qualquer direção — ou que havia uma
  montanha de gente esperando, ou que a IA tinha parado de trabalhar.

  Agora as duas abas perguntam a mesma coisa que o motor: quem responde a próxima
  mensagem deste cliente. A Fila passa a listar só o que precisa de uma pessoa de
  verdade — conversas que a IA escalou, contatos travados para atendimento humano —
  e a aba do automático mostra o que ele está de fato conduzindo.

  **O número da Fila vai encolher bastante no primeiro acesso depois de atualizar.**
  Isso é o número certo aparecendo, não trabalho sumindo.

  A mesma correção alcança o "você é o Nº da fila" que o cliente ouve pelo WhatsApp,
  a numeração na tela e o painel de espera do gerente — os três passam a contar a
  mesma fila. Antes eles podiam divergir entre si.

  Para quem opera: nada a fazer. Nenhuma configuração nova, nenhum passo de
  atualização, nenhum dado alterado — só a leitura de quem está no comando.

- **Reclamar de cobrança errada não bloqueia mais o cliente** Quem escrevia "não me mande mais boletos" — ou "no me manden más cobros
  duplicados" — era tratado como se tivesse pedido para sair, e parava de ser
  atendido. É o oposto do que a pessoa quis dizer: ela está reclamando de uma
  cobrança e quer continuar falando com você.

  A regra olhava só o verbo ("mandar"), que é o mesmo de "não me mande mais
  mensagens". Agora ela olha também o que vem depois: quando o objeto é uma
  cobrança, uma fatura, um pedido ou um produto, deixa de ser pedido de saída.

  Pedir para sair de verdade continua funcionando igual, nas duas línguas.

- **O atendente de IA volta a achar horário quando consulta a agenda** Numa clínica, o atendente de IA tentou marcar um procedimento e não conseguiu —
  duas vezes seguidas. Ele fez tudo certo: descobriu o tipo de atendimento,
  resolveu a data que a pessoa pediu e foi consultar os horários. Mesmo assim
  respondeu que a equipe precisava confirmar, e abriu um chamado interno.

  A causa não era a agenda nem o atendente. Quando a IA não tem um dado opcional
  para preencher — no caso, qual profissional atenderia —, alguns modelos escrevem
  um código vazio em vez de simplesmente não mandar o campo. O sistema aceitava
  esse código como se fosse um profissional de verdade, procurava a agenda de
  alguém que não existe, e concluía que não havia horário publicado. Nenhum erro
  aparecia em lugar nenhum: a consulta era registrada como bem-sucedida.

  O sistema agora reconhece esses códigos vazios e os ignora, voltando a usar o
  profissional configurado no tipo de atendimento. Isso valia para dezenas de
  lugares além da agenda — inclusive a busca no acervo de conhecimento, em que o
  efeito era o atendente responder "não sei" com o material publicado ao lado, e o
  cadastro de negócios, em que um responsável inexistente ficava gravado e sumia
  dos filtros por dono.

## [1.11.0] — 2026-08-31

### Adicionado

- **Marcar ou confirmar um agendamento move o lead no funil sozinho** Antes, marcar ou confirmar um horário na agenda não mexia no card do negócio: a
  equipe precisava arrastar o lead manualmente para "Agendamento solicitado" ou
  "Agendado" (ou como quer que a organização tenha nomeado essas etapas).

  Agora, quando um agendamento nasce pendente de confirmação, o lead se move para
  a etapa do funil marcada com o slug `agendamento-solicitado`; quando o
  agendamento é confirmado, ele se move para a etapa `agendado`. É opt-in: quem
  não criou essas etapas no funil não vê nenhuma mudança de comportamento. Cancelar
  ou faltar a um compromisso não move o lead — o negócio pode ter outro horário
  remarcado, e quem decide que ele esfriou continua sendo o agente de IA ou uma
  pessoa da equipe.

- **O atendente de IA passa a marcar consulta pela conversa** Quem instalou e ligou a agenda tinha um atendente de IA que consultava horário e
  não fechava nada: o paciente pedia "quinta às 14h" e a resposta era sempre "vou
  confirmar com a equipe". Faltavam duas coisas, e nenhuma delas era o modelo.

  A primeira: ele não sabia que dia era hoje. Nenhuma informação sobre a data
  chegava até ele, então não tinha como transformar "quinta que vem" ou "amanhã de
  manhã" num horário de verdade. Agora todo atendimento começa sabendo a data, a
  hora e o dia da semana, no fuso que você escolheu nas configurações da empresa.

  A segunda: ele não tinha como descobrir o que a sua empresa atende. Consulta,
  retorno, avaliação, procedimento — a lista está no sistema, e ele não conseguia
  lê-la; tinha que adivinhar o nome exato e errava. Agora existe uma capacidade
  nova, "Ver o que a empresa atende", que mostra a ele os tipos de atendimento com
  a duração de cada um.

  Junto vieram outras duas: confirmar um horário quando a pessoa avisa que vem, e
  registrar depois se ela foi atendida ou não apareceu. E a lista de horários
  livres passou a sair em português — "sexta-feira 04/09 às 14:00" em vez de um
  código de data —, com um número menor de opções por vez, o que também deixa a
  resposta mais rápida.

  O sistema também passou a recusar um registro que antes aceitava calado: marcar
  "faltou" num compromisso que ainda nem começou. Isso devolvia o horário para
  outra pessoa enquanto o cliente original ainda estava contando com ele.

  **As capacidades novas não entram sozinhas nos agentes que já existem.** Para o
  seu atendente usá-las, abra *O que o agente pode fazer*, ligue o pacote
  **Vender** de novo e publique. Agente criado a partir de agora já nasce com elas.

### Corrigido

- **O canal Zernio volta a enviar em quem configurou a partir do arquivo de exemplo** Quem conectou o canal Zernio numa instalação montada a partir do arquivo de
  exemplo não conseguia enviar mensagem nenhuma por ele. As duas credenciais
  estavam certas, o canal aparecia configurado, e o envio falhava assim mesmo —
  tanto para quem deixou as credenciais na configuração quanto para quem as
  cadastrou pela tela.

  A causa estava no endereço do provedor. O arquivo de exemplo traz essa linha
  vazia, e o comentário ao lado dela promete que vazio usa o endereço de produção
  do provedor — a linha só existe para quem precisa apontar o sistema a um
  ambiente de homologação. Não era o que acontecia: o vazio era tratado como se
  fosse um endereço de verdade, e o sistema tentava falar com um lugar que não
  existe.

  Agora vazio significa o que o arquivo sempre disse que significava. Quem
  preencheu a linha para apontar para homologação continua sendo respeitado, e
  espaço sobrando em volta do endereço deixa de atrapalhar.

  Ninguém precisa mexer em nada. Instalações que já enviavam seguem iguais, e as
  que estavam com esse envio quebrado voltam a funcionar sozinhas.

- **Quem pede para sair em espanhol passa a ser atendido** Pedir para sair em espanhol só funcionava numa forma: a palavra sozinha, ou
  "no quiero recibir". As formas que as pessoas realmente escrevem — "deja de
  escribirme", "no quiero más mensajes", "dame de baja" — não casavam padrão
  nenhum, e o pedido se perdia em silêncio.

  O sinal que faz o robô parar de responder e chamar uma pessoa (o nível
  "ambíguo", usado quando o pedido não é claro o bastante para bloquear
  sozinho) também não existia em espanhol: nenhuma frase daquele idioma
  chegava a ativá-lo, então esse cliente nunca era escalado.

  De passagem, corrige um caso em português que só apareceu ao testar os dois
  idiomas juntos: "pare de mandar o pedido nesse endereço" bloqueava um
  cliente que só queria mudar a entrega.

- **O relógio interno do assistente deixa de depender da versão do banco** Quando uma conexão de WhatsApp entra em espera, o sistema marca a fila com uma
  data "infinita" — é assim que ele segura o atendimento até alguém resolver o
  aviso. O cálculo de quanto falta para a próxima tarefa fazia uma conta com essa
  data que **só funciona no Postgres 17**; em Postgres 15 ou 16 o banco recusa a
  conta e o relógio do assistente para.

  Isso nunca afetou quem seguiu a versão recomendada. Passa a importar agora que a
  instalação aceita bancos mais antigos — e é exatamente onde apareceria: numa
  máquina nova, com uma conexão em espera, sem nada na tela explicando.

  A proteção já existia, mas na ordem errada: ela limitava o resultado da conta,
  e a conta estourava antes. Agora limita a data antes de calcular.

## [1.10.2] — 2026-08-30

### Corrigido

- **Quando a IA fica calada, agora dá para ver por quê** Três consertos que atacam o mesmo problema: o sistema fazia a coisa certa em
  silêncio, e de fora parecia quebrado.

  **A ficha de proteção de envio parou de congelar o padrão do dia.** O botão
  "Enviar aos domingos" era o único controle daquela ficha que não sabia dizer
  "não mexi": ele gravava sempre o valor que estava na tela, e o valor na tela,
  sem escolha própria, era o padrão vigente. Quem abriu a ficha para declarar o
  aquecimento do número acabou congelando o padrão daquele dia — e, quando o
  produto passou a liberar domingo, essa instalação ficou para trás com uma
  escolha que ninguém fez. Agora só um valor DIFERENTE do padrão vira escolha.
  Quem desligou o domingo de propósito continua com ele desligado.

  **A espera pela janela de envio virou aviso na Central.** Quando o número está
  fora do horário de envio, as respostas ficam na fila e saem na abertura — isso
  não mudou. O que mudou é que agora existe um aviso dizendo que estão esperando,
  a partir de quando saem e o que fazer. Um aviso por número, e ele se resolve
  sozinho quando o horário reabre.

  **A aba "Execuções" de um agente mostra o que ele realmente fez.** Ela lia uma
  tabela que nenhum motor em uso escreve, e por isso dizia "Nenhuma execução
  ainda" mesmo com o agente respondendo. Passou a ler o registro vivo. Execuções
  anteriores a esta versão não aparecem ali — para o histórico completo, use
  IA › Execuções.

## [1.10.1] — 2026-08-28

### Corrigido

- **A Central de atendimento abre mais rápido quando a equipe é grande** Cada vez que a Central era aberta, o sistema perguntava o nome de cada pessoa
  da equipe que aparecia na página — uma pergunta separada para cada uma, toda
  vez, mesmo quando o nome nem ia ser mostrado na tela.

  Numa equipe pequena isso passava despercebido. Numa equipe grande, não: o
  tempo medido era de cerca de 350 milissegundos com dez pessoas atendendo, e de
  mais de um segundo com cinquenta — só para descobrir nomes que o sistema já
  poderia ter guardado.

  Agora o nome de quem atende fica guardado junto com a conversa, e é atualizado
  sozinho sempre que o atendimento troca de mãos. A Central abre no mesmo tempo
  com uma pessoa ou com cinquenta.

  Nada a fazer: a atualização do banco acontece sozinha quando você roda a
  atualização normal, e os nomes de quem já estava atendendo são preenchidos na
  hora.

- **Quem administra duas empresas entra sempre na mesma** Quem participa de mais de uma empresa na mesma instalação podia entrar numa ou na
  outra sem critério, ao acessar o sistema sem uma escolha anterior guardada — no
  primeiro acesso, numa sessão nova ou depois de a preferência expirar. O sistema
  não tinha regra para decidir qual delas abrir. Agora abre sempre a mais antiga, e
  a escolha feita no seletor de empresa continua valendo por cima disso. Quem tem
  uma empresa só não vê diferença.

- **Agenda sem responsável configurado: o aviso agora diz onde resolver** Numa instalação nova, ou quando um novo tipo de agendamento aponta para alguém
  que ainda não cadastrou horário de atendimento, tentar ver ou marcar um horário
  mostrava "Invalid input: expected object, received undefined" — frase correta
  para quem lê o código e inútil para quem opera a clínica.

  Agora a mensagem diz o que realmente falta e onde resolver: "A disponibilidade
  deste responsável ainda não foi configurada. Configure em Equipe →
  Atendimento." Continua sendo a mesma recusa de antes (nenhum horário é
  oferecido enquanto isso não for configurado) — só a explicação ficou legível.

  Quem já tinha disponibilidade cadastrada não percebe nenhuma diferença.

- **Quem publica o sistema com a própria marca passa a checar a atualização no lugar certo** Se você mantém uma cópia própria do projeto e publica as imagens do sistema com
  o seu próprio endereço, o comando de atualização olhava para o endereço do
  projeto original — e não para o seu — quando a configuração do servidor não
  dizia explicitamente qual imagem usar. Ele então comparava a versão instalada
  com a de outra pessoa, e podia anunciar que havia atualização quando não havia,
  ou o contrário.

  O endereço agora é lido de um ponto único do próprio kit, o mesmo que o resto
  da instalação usa. Quem opera com o projeto original não percebe diferença: o
  endereço lido é exatamente o que já estava escrito antes.

- **Quatro consertos que a versão anterior anunciou e não trouxe chegam agora** A lista de mudanças da versão 1.10.0 anunciou quatro consertos que não estavam
  dentro dela. Foi um erro nosso de ordem: os textos que descrevem os consertos
  entraram no projeto antes do código deles, e a versão foi fechada no meio.

  Se você atualizou para a 1.10.0 esperando alguma destas quatro coisas, elas
  chegam agora:

  - **A instalação nova não obriga mais a verificação em duas etapas.**
    Quem instalava pelo instalador automático era parado por uma tela de
    verificação em duas etapas logo depois do primeiro acesso, sem nunca ter
    sido avisado disso.
  - **Quando a inteligência artificial falha ao responder, o erro deixa de sumir.**
    A falha ficava só no registro técnico do servidor e não chegava a ninguém.
  - **O instalador para de confundir comentário com valor de configuração.**
    No arquivo de exemplo da VPS, um comentário escrito na mesma linha do valor
    era lido como parte do valor.
  - **Uma rede a mais contra vazamento entre empresas.**
    Esta é sobre as próximas versões, não sobre a sua instalação de hoje: uma
    tabela nova que seja criada sem a proteção que separa os dados de cada
    empresa passa a ser recusada na nossa conferência, antes de virar uma
    atualização que chega até você.

  Nada a fazer além de atualizar normalmente. Quem instalar do zero a partir
  desta versão nunca viu o problema.

- **O que você marca no Google passa a aparecer na agenda do CRM** Compromissos criados direto no Google Agenda já bloqueavam o horário — ninguém
  conseguia marcar por cima —, mas não apareciam na tela: a agenda parecia vazia e
  o horário indisponível ao mesmo tempo. Agora eles aparecem como faixa de
  ocupação, com visual próprio e sem clique, porque não são compromissos do CRM:
  não têm cliente, tipo nem responsável, e remarcá-los teria de ser feito no
  Google.

  A faixa mostra apenas o horário ocupado, **não o nome do evento**. A agenda
  conectada é pessoal de quem atende, e esta tela é vista por outras pessoas da
  empresa — o título de um compromisso particular não deve aparecer aí.

- **Os compromissos do CRM voltam a aparecer no Google Agenda** Quem conectou o Google Agenda não via os compromissos marcados no CRM chegarem
  lá — nenhum, nunca. O sistema tentava a cada cinco minutos e o Google recusava
  todas as vezes, porque o pedido usava a operação de "alterar um evento
  existente" para criar um evento que ainda não existia. Agora ele cria com a
  operação certa e só altera o que já está lá. Os compromissos pendentes sobem na
  primeira rodada após a atualização, sem duplicar os que porventura já existam.

  A falha também deixou de ser silenciosa: quando o Google recusar, o motivo passa
  a aparecer no registro do sistema, e não só numa coluna interna que ninguém abre.

## [1.10.0] — 2026-08-28

### Adicionado

- **O sistema inteiro em espanhol, com o idioma trocável em três lugares** Quem instala na América Latina agora escolhe o idioma **na própria instalação**,
  e o sistema abre em espanhol para todo mundo da empresa — inclusive para quem
  for convidado depois e nunca abriu o próprio perfil.

  Antes, o espanhol existia pela metade: só as telas do dia a dia estavam
  traduzidas, e o resto aparecia em português para quem tinha escolhido espanhol.
  Agora a tradução cobre Agenda, Desempenho, Radar, Respostas rápidas, IA e o
  painel de administração, com um teste automático que reprova qualquer texto novo
  que apareça sem tradução.

  O idioma se troca em três lugares, na ordem em que se costuma precisar deles:

  - **No topo de qualquer tela** — o botão `PT`/`ES` ao lado do controle de tema.
    Um clique, sem procurar nada. É onde recorre quem abriu o sistema num idioma
    que não lê.
  - **Na instalação** — o `install.sh` pergunta, e a resposta define o idioma da
    empresa inteira.
  - **Em Configurações** — no seu perfil (só para você) ou em Organização (para
    todo mundo que entrar sem preferência própria).

  Também está consertado um controle que não fazia nada: o seletor de Idioma em
  Configurações › Organização era gravado no banco e nunca era lido. Quem o
  mudasse não via diferença nenhuma. Agora ele vale para toda pessoa da empresa
  que não tenha escolhido um idioma seu.

  **As datas também acompanham o idioma.** "quinta-feira, 3 de março" vira
  "jueves, 3 de marzo" — não sobrou aquele meio-termo em que a tela fala espanhol
  e a data insiste no português.

  Duas exceções, de propósito: os **e-mails** que o sistema envia seguem em
  português (quem recebe um convite ainda não tem conta, então não há preferência
  de idioma para consultar), e o **relatório de LGPD** também — ele responde a uma
  lei brasileira, e mudar a forma dele conforme quem apertou o botão seria errado.

  ---

  A tradução para espanhol é, em boa parte, contribuição de **@JowaniOrantes**, que
  abriu três frentes de trabalho por conta própria: as áreas de IA e administração
  (#352), o módulo de Agenda (#379) e as correções que vieram do QA visual dele.
  São 57 commits e mais de 460 entradas de dicionário que este release não teria
  sem esse trabalho.

### Corrigido

- **Pausar um agente de IA agora o cala de verdade** Pausar o único agente publicado da organização fazia um agente que a tela
  chamava de "Rascunho" voltar a responder no WhatsApp pelo caminho antigo de
  resposta — com o texto do cadastro, sem as ferramentas nem os limites da versão
  publicada.

  Junto disso, a tela passou a dizer a mesma coisa que o motor faz: o seletor de
  dono de negócio deixou de esconder agentes publicados (e de oferecer os
  pausados), e o selo da Inbox só diz "Automático" quando existe mesmo alguém para
  atender.

- **Instalação nova não obriga mais a verificação em duas etapas logo de cara** Quem instalava pelo instalador automático caía, logo depois do primeiro acesso,
  numa tela obrigatória pedindo para cadastrar a verificação em duas etapas — um
  passo que o assistente de instalação nunca anunciou. A verificação é opcional
  desde a versão 1.0 e se liga em Configurações › Segurança, mas o instalador não
  acompanhou essa decisão e deixava o valor obrigatório.

  Quem já instalou e já configurou a verificação não é afetado: nada é desligado
  de quem já tem. A mudança vale só para instalações novas, que passam a nascer
  como sempre foi a intenção — com a escolha nas mãos de quem administra.

- **O mesmo celular escrito das duas formas passa a cair sempre no mesmo cadastro** Quando um celular ainda existia gravado nas duas formas — com e sem o nono
  dígito —, o sistema podia escolher qualquer uma das duas ao reencontrar a
  pessoa. Na prática isso aparecia no pior momento: a resposta do cliente entrava
  no cadastro errado, o follow-up não a reconhecia como resposta, e a mesma
  pergunta era enviada de novo.

  Agora a escolha é sempre a mesma e é sempre a forma com o nono dígito, que é a
  que o CRM guarda e mostra. Você não precisa fazer nada.

- **Quando a IA falha ao responder, o erro deixa de sumir** A peça que faz a IA responder às conversas registrava as próprias falhas apenas
  num log que ninguém lê. Se ela parava de responder por um erro, não havia sinal
  em lugar nenhum — só o silêncio no WhatsApp do cliente. Agora esse erro é
  enviado ao serviço de monitoramento, o mesmo que o resto do sistema já usava.

  Quem opera não precisa fazer nada, e nenhum dado de conversa é enviado: o
  sistema já limpa o conteúdo antes de mandar.

- **O instalador para de confundir comentário com valor de configuração** No arquivo de exemplo que serve de base para a configuração da VPS, as
  explicações ficavam na mesma linha dos valores. O instalador lê esse arquivo
  linha a linha e tratava a explicação como parte do valor — então uma senha, um
  endereço ou uma chave podiam chegar ao servidor com um texto extra colado no
  fim, e o erro só aparecia depois, num lugar sem relação com a causa.

  As explicações passaram para a linha de cima. Quem já tem o servidor rodando não
  precisa refazer nada; a mudança protege quem instala do zero a partir de agora.

- **Quem baixa o projeto no Windows consegue rodar os testes** Isto é do nosso processo de desenvolvimento, não do sistema que você usa. Quem
  baixava o projeto no Windows não conseguia rodar a bateria de testes do banco:
  o sistema operacional alterava os arquivos de banco de dados na cópia, e uma
  conferência de integridade recusava tudo antes de o primeiro teste rodar.

  Para quem opera uma VPS nada muda — o servidor sempre rodou em Linux, onde a
  alteração não acontece.

- **O relógio externo do follow-up passou a ser testado de ponta a ponta** Quem roda o sistema numa hospedagem sem agendador próprio — o plano gratuito da
  Vercel é o caso comum — depende de um serviço de cron externo bater de tempos em
  tempos para os follow-ups andarem. Esse caminho tinha runbook e nunca tinha sido
  exercitado: se ele parasse de funcionar, ninguém receberia erro, e os follow-ups
  simplesmente ficariam parados.

  Agora um teste automático dispara a batida de fora, como o cron real faz, e
  confere que o follow-up de fato anda — e que uma batida sem a chave certa é
  recusada sem mexer em nada. Você não precisa fazer nada: nada mudou no
  comportamento, só passou a existir uma rede que avisa se ele quebrar.

- **Uma rede a mais contra vazamento entre empresas** O sistema separa os dados de cada empresa por uma regra no banco, e essa regra
  precisa ser ligada tabela por tabela. Faltava uma verificação automática que
  recusasse uma tabela nova sem essa proteção — a conferência dependia de alguém
  lembrar. Agora ela é feita a cada mudança, e o que já existe está registrado
  como dívida conhecida, para a lista só diminuir.

  Nada muda para quem opera: é uma proteção contra um erro futuro, não a correção
  de um vazamento existente.

## [1.9.1] — 2026-08-28

### Corrigido

- **O Google Agenda conectado passa a aparecer como conectado** Quem conectava o Google Agenda continuava vendo o botão "Conectar Google" na
  tela, como se nada tivesse acontecido — e ao clicar em desconectar recebia um
  erro dizendo que não havia agenda conectada. Os compromissos marcados no CRM
  também nunca chegavam ao Google Agenda, em silêncio.

  A conexão sempre foi gravada corretamente; o que estava errado era o nome pelo
  qual três partes do sistema a procuravam, e por isso nenhuma delas a encontrava.
  Agora a tela mostra a conta conectada, desconectar funciona, e os compromissos
  sobem para o Google na primeira rodada seguinte. Quem já conectou não precisa
  reconectar: a conexão está lá e passa a ser vista.

- **A lista de horários volta a rolar ao marcar um compromisso** Ao escolher o dia, os últimos horários ficavam abaixo da borda da tela sem
  nenhuma forma de alcançá-los — nem rolando a página, nem a própria lista. Quem
  precisava de um horário do fim da tarde não conseguia marcar. Agora a lista rola
  sozinha, com o calendário e os dados do atendimento parados ao lado, e em telas
  menores o painel inteiro rola.

- **As verificações automáticas do projeto voltaram a caber no tempo** Isto é do nosso processo de desenvolvimento, não do sistema que você usa: a
  bateria de testes que roda antes de cada mudança tinha crescido a ponto de
  estourar o tempo limite e ser cancelada no meio. Ela passou a rodar em duas
  frentes ao mesmo tempo, o que a devolveu para dentro do limite com folga. Para
  quem opera uma VPS nada muda — só a chance de uma correção demorar mais a sair
  porque a verificação foi cancelada por tempo.

- **Áreas de administração passam a exigir a verificação em duas etapas** Quatorze telas e ações de administração conferiam apenas o papel de quem
  acessava, sem cobrar a verificação em duas etapas de quem a tem ativada. Entre
  elas estavam as que conectam o número oficial do WhatsApp, as que trocam a
  credencial do provedor de inteligência artificial e as que alteram os limites de
  segurança do agente — justamente as que mais importam.

  Quem já usa o sistema não precisa fazer nada, e quem não ativou a verificação
  continua entrando como antes. A mudança é que, para quem a tem ativada, ela
  passa a valer também nesses lugares.

- **Trocar para uma organização ainda não configurada deixava você preso** Quem participa de mais de uma organização podia trocar pelo seletor no topo e
  cair no assistente de configuração da organização nova — o que está certo, ela
  não foi configurada ainda. **O que estava errado é que não havia como sair de lá.**
  O seletor de organização some junto com o resto do sistema nessa tela, e sobravam
  só os links de Termos e Privacidade e um botão "Continuar" desabilitado. A saída
  era fechar o navegador e limpar os dados do site.

  Agora o assistente mostra, no topo, o caminho de volta para as outras
  organizações de que você participa — um clique e você está de volta onde estava
  trabalhando.

  Nada muda para quem administra uma organização só: o botão não aparece, porque
  não há para onde voltar.

- **Voltar da autorização do Google não pede login de novo** Ao conectar o Google Agenda, o navegador voltava e caía na tela de login — o que
  se lia como "o sistema me deslogou". A sessão nunca foi encerrada: o navegador é
  que, por segurança, não apresenta a credencial numa página aberta a partir de
  outro site, e a volta do Google era exatamente isso. Agora o retorno passa por
  uma página intermediária do próprio sistema, e a pessoa cai direto na Agenda,
  ainda conectada. Quem já usava não precisa fazer nada.

## [1.9.0] — 2026-08-28

### Adicionado

- **A agenda virou agenda — clicar num horário marca, arrastar um card remarca** A grade da Agenda mostrava a semana e não aceitava nada: clicar num espaço vazio
  não fazia nada, e arrastar um compromisso não fazia nada. Para marcar era preciso
  sair da grade, abrir "Novo agendamento" e escolher a data de novo no
  mini-calendário — mesmo tendo acabado de apontar para o horário na tela.

  Agora a grade responde:

  - **Clicar num horário livre abre a marcação já naquele horário.** Os horários
    que aceitam clique são exatamente os que você publicou em Equipe › Atendimento
    — os mesmos que o agente de IA oferece ao cliente. A tela não inventa horário:
    se não está publicado, não é clicável.
  - **Horário que não aceita marcação diz por quê**, em vez de ficar apagado sem
    explicação: "você ainda não publicou seus horários", "já há um compromisso
    neste horário", "fora dos horários que você publicou".
  - **Arrastar um compromisso para outro horário remarca**, com uma confirmação
    antes — quem foi atendido recebe aviso da mudança, então o gesto não consuma
    sozinho. Soltar fora dos horários publicados é recusado com o motivo, e o
    compromisso volta para onde estava; se o servidor recusar, ele volta também.
  - **Quem usa teclado remarca do mesmo jeito**: com o compromisso em foco,
    `Alt + ↑/↓` salta de vaga em vaga, `Alt + ←/→` muda de dia, `Enter` confirma e
    `Esc` desfaz.

  Nada muda no que já estava marcado, e nada precisa ser configurado para isto
  funcionar — se a sua equipe já publicou os horários de atendimento, a grade já
  está clicável.

### Corrigido

- **Conectar a agenda do Google passa a concluir de verdade** Quem clicava em conectar a conta do Google era levado à tela de autorização,
  autorizava, e voltava para uma página de erro — a conexão nunca se completava.
  Não era problema da conta nem da instalação: a volta da tela de autorização era
  recusada pelo sistema antes de chegar ao lugar certo, em qualquer instalação.
  Se você tentou conectar e desistiu, tente de novo: agora vai até o fim.

  A mesma recusa acontecia na volta da conexão com a Nuvemshop, e também foi
  corrigida.

  Para conectar o Google, quem administra a instalação continua precisando
  cadastrar as credenciais em Administração › Google e registrar o endereço de
  retorno no console do Google — exatamente o endereço que a própria tela mostra,
  terminando em /api/v1/agenda/google/callback. Sem esse endereço registrado, o
  Google recusa a autorização antes de o sistema ser chamado.

- **A coluna de horários volta a caber na tela ao marcar um compromisso** Ao escolher o dia, a lista de horários aparecia cortada pela borda direita e
  saía da tela — não dava para escolher horário nenhum, e nem diminuir o zoom nem
  rolar a página resolvia. As três colunas do painel somavam mais largura do que a
  janela onde ele abre, e o excedente era cortado sem barra de rolagem. Agora o
  painel abre mais largo quando a tela permite, e em telas menores a lista de
  horários aparece embaixo do calendário em vez de ao lado.

- **O botão "Ver na agenda" passa a levar até o compromisso marcado** Depois de marcar, o botão "Ver na agenda" da confirmação não fazia nada: o clique
  caía no vazio. Agora ele fecha o painel e leva a agenda até o dia do compromisso
  — inclusive quando ele foi marcado para outra semana, que era o caso em que
  mesmo fechar o painel não teria adiantado, porque a agenda continuaria mostrando
  a semana atual.

## [1.8.0] — 2026-08-27

### Adicionado

- **A tela diz quem consulta cada material** Um documento que nenhum assistente lê aparece marcado como tal: acervo que ninguém consulta
  é dinheiro gasto sem efeito, e isso era invisível.

- **Avisos de mensagem e de CRM chegam com a aba fechada** Antes, quem minimizava ou fechava a aba parava de ver aviso de mensagem nova e
  de movimento no funil — voltava e descobria tudo de uma vez. Agora o navegador
  mostra o aviso na bandeja do sistema mesmo com o site fechado, e clicar nele
  abre a conversa certa.

  Cada pessoa liga isso em Configurações › Notificações, e o navegador pede
  permissão uma vez. **Nada muda para quem não ligar.**

  Para a instalação inteira poder mandar esses avisos, quem administra a VPS
  gera um par de chaves uma única vez (`npx web-push generate-vapid-keys`) e o
  coloca no `.env`, em `VAPID_PUBLIC_KEY` e `VAPID_PRIVATE_KEY`.
  **Sem essas chaves o produto continua funcionando exatamente como antes**, com
  os avisos aparecendo só enquanto o site está aberto.

- **As credenciais do Google Agenda passam a ser cadastradas pela tela** Para ligar a sincronização com o Google Agenda era preciso acessar o servidor por
  linha de comando, editar um arquivo de configuração e reiniciar o sistema. Quem
  administra a instalação agora faz isso em Admin › Google Agenda: cola o ID e a
  chave do aplicativo, e o endereço de retorno já vem pronto para copiar no painel
  do Google.

  A chave é guardada cifrada e nunca mais aparece na tela — só é possível
  substituí-la. Quem já tem as credenciais no arquivo de configuração não precisa
  fazer nada: elas continuam valendo, e o que for salvo pela tela passa a valer no
  lugar delas. Ao trocar uma credencial já em uso, quem tinha conectado a agenda
  precisa conectar de novo — é o Google que invalida as autorizações antigas, e a
  tela avisa antes.

- **Dá para ver o que o agente aprendeu de cada material** O botão "Ver o que ele aprendeu" mostra os trechos exatos que ele procura antes de
  responder. Quando ele erra sobre um assunto, é ali que se descobre o porquê — antes a tela
  mostrava só um número.

- **Enviar arquivo passou a funcionar** PDF, Markdown ou texto, até 20 MB — ou cole o texto direto na tela, se preferir. Antes só
  existia o formato pergunta/resposta; quem tentava subir um PDF não tinha por onde.

- **O material do seu negócio agora é da empresa, e cada assistente escolhe o que lê** Antes, o que o agente sabia pertencia a UM assistente: dois times com o mesmo manual de
  trocas precisavam cadastrá-lo duas vezes, indexá-lo duas vezes e pagar por ele duas vezes.
  Agora o acervo é da organização — em **IA › Conhecimento** — e na tela de cada assistente há
  uma seção **"O que ele consulta antes de responder"**, onde você marca o que aquele
  assistente pode ler. O mesmo documento serve a quantos assistentes você quiser.

- **O follow-up anda mesmo em hospedagem sem agendador** Em ambientes que não têm agendador de verdade — o plano gratuito da Vercel é o
  caso comum — os follow-ups e as tarefas de bastidor só andavam quando alguém
  abria o sistema. Um lead que respondia de madrugada ficava esperando.

  Agora existe uma batida de relógio que pode vir de fora: um serviço gratuito de
  cron chama uma vez a cada poucos minutos e o sistema faz o que estava pendente.
  O passo a passo está no runbook do relógio.

  **Quem roda numa VPS com o agendador normal não precisa fazer nada** — ali o
  relógio já existia e continua igual.

### Alterado

- **O agente de IA passa a caber 25 capacidades, e alcança as de agenda** Quem já tinha o agente com a lista cheia lia "20 de 20 capacidades ligadas.
  Limite atingido." e não conseguia ligar as capacidades de agenda — ver horários
  livres, marcar, remarcar, desmarcar —, que aparecem na lista mas ficavam
  desabilitadas. O limite passou de 20 para 25.

  Isso não muda nada no que já está configurado: nenhum agente perde capacidade, e
  quem não estava no limite não vê diferença. Quem estava agora consegue ligar mais
  uma jornada. Agentes criados antes da Agenda não recebem as capacidades novas
  sozinhos — a lista de cada versão é uma foto congelada; é preciso abrir
  "O que o agente pode fazer" e ligá-las.

### Corrigido

- **A Agenda passa a dizer por que os dias estão travados** O calendário abria com o mês inteiro sem clique e nada explicando. Havia estados
  em que nem o aviso aparecia: numa instalação nova, em que ninguém publicou a
  jornada de atendimento, a consulta falhava e a tela concluía que estava tudo
  certo; e avançar dois meses levava a um período que a busca nunca cobriu, também
  em silêncio. Agora o bloco de aviso e os dias apagados saem da mesma conta,
  cada dia diz a causa ao passar o mouse e para quem usa leitor de tela, e o botão
  de avançar mês não leva mais a um período vazio por construção.

- **A tela de marcar mostra o local e o fuso reais, e dá para registrar o desfecho** Ao marcar um horário, o painel dizia "Presencial · Sala 2" e "horários no fuso
  America/Sao_Paulo" para todo mundo — texto de exemplo que nunca era trocado pelo
  que estava configurado no tipo de agendamento. Quem atende em outro fuso via a
  hora errada anunciada. Agora ele mostra o local que você cadastrou e o fuso de
  verdade, e some com a linha quando não há o que mostrar, em vez de inventar.

  No histórico, os botões "Realizado" e "Faltou" ficavam sempre cinzas, dizendo que
  estariam disponíveis quando a agenda estivesse conectada ao Google — o que nunca
  teve relação. Agora funcionam. Marcar "Faltou" devolve o horário para outra
  pessoa poder pegar.

- **Compromissos marcados no CRM passam a aparecer no Google Agenda** Quem conectou o Google Agenda não via os compromissos do CRM chegarem lá — nunca,
  em instalação nenhuma. A tarefa que faz esse envio pedia os pendentes ao banco de
  um jeito que o banco recusava, e ela falhava a cada cinco minutos desde que o
  módulo saiu, deixando só um aviso no registro técnico. Agora ela pede certo, e o
  que já está marcado sobe na primeira rodada depois da atualização. Não é preciso
  reconectar nada nem mexer em arquivo: a atualização já traz a mudança do banco.

- **A tela de Notificações passa a dizer o que falta para o aviso chegar com a aba fechada** A tela dizia que o aviso por Push "já funciona", sem conferir se esta instalação
  tinha como enviá-lo. Quem ligava a opção via o navegador pedir permissão,
  concedia, e depois não recebia nada com a aba fechada — sem nenhuma pista do
  motivo, e sem como descobrir o que fazer.

  Agora, quando faltam as chaves do Web Push, a própria tela avisa que os avisos
  só aparecem com o site aberto e mostra o comando para gerar o par de chaves e
  onde colocá-lo. Quando as chaves já estão no lugar, ela anuncia que o aviso
  chega também com a aba fechada e para de pedir configuração.

  **Você não precisa fazer nada.** A opção de Push continua podendo ser ligada dos
  dois jeitos: mesmo sem as chaves, o aviso na bandeja do sistema já funciona
  enquanto o Elev CRM está aberto numa aba.

- **A Agenda passa a mostrar só a organização que está selecionada** Quem administra mais de uma empresa na mesma instalação via a Agenda somando as
  duas: os tipos de agendamento apareciam repetidos, e clicar em metade deles
  respondia que o tipo não foi encontrado. Nada estava duplicado no banco — a tela
  é que mostrava as duas empresas juntas. Agora ela mostra só a que está
  selecionada no alto da página, e trocar de empresa troca a lista. O mesmo valia
  ao abrir um contato, um lead ou um funil pelo endereço direto. Para quem tem uma
  empresa só, nada muda.

- **Arquivar um material não liberava o espaço** Arquivada, a fonte continuava ocupando o lugar e não dava para criar outra do mesmo tipo —
  nunca mais, sem mensagem que explicasse.

- **Cadastrar a chave da OpenAI pela tela não ligava a base de conhecimento** O produto dizia, em duas telas, que a OpenAI é necessária "para indexar o seu material" — e
  o motor só olhava para a chave do arquivo de configuração da instalação. Quem cadastrou a
  chave em IA › Credenciais e viu o material parado estava vendo esse defeito. Agora a chave
  sai da sua organização, e a tela de conhecimento **diz qual está valendo**.

- **O mesmo celular com e sem o nono dígito deixa de virar dois contatos** `+55 32 8479-3302` e `+55 32 98479-3302` são a mesma pessoa, e o CRM tratava as
  duas grafias como contatos diferentes. O efeito aparecia no pior momento: a
  resposta do cliente entrava no cadastro errado, o follow-up não a reconhecia
  como resposta, e a mesma pergunta era enviada de novo.

  Agora o CRM guarda e mostra sempre a forma com o nono dígito, encontra a pessoa
  pelas duas grafias na entrada, e **junta os pares duplicados que já existiam**
  na sua base ao atualizar. Fixo e número estrangeiro não mudam. O envio ao
  WhatsApp continua tentando as duas grafias, como antes.

  E a resposta do lead passa a acordar o follow-up: quem responde antes do prazo
  não fica esperando o relógio para seguir no fluxo.

- **Conversas marcadas como aproveitáveis eram perdidas** A rotina que as prepara gravava zero trechos por um erro de configuração do banco, e mesmo
  assim as marcava como aproveitadas — o que as tirava da fila para sempre.

- **Duplicar um assistente perdia o escopo dele** A cópia nascia sem os funis em que o original mexia — e teria nascido sem os materiais
  também. Criar assistente pela API tinha o mesmo problema: o pedido era aceito e metade dos
  campos, descartada.

- **O botão de aviso na tela de Notificações não aparece mais ligável para depois se desligar sozinho** Quem tem as notificações bloqueadas no próprio navegador via, por um instante,
  o botão de Push disponível — e ele se desabilitava sozinho logo em seguida. Um
  clique naquele intervalo não fazia nada, porque a resposta do navegador já
  estava dada.

  A tela passa a consultar o navegador antes de desenhar o botão, em vez de
  desenhá-lo primeiro e corrigir depois. Você não precisa fazer nada.

- **O agente descartava paráfrases** O corte de semelhança usado no atendimento era mais rígido do que o calibrado com medição:
  "posso trocar se não servir?" era jogado fora mesmo com a resposta escrita no seu material.
  Agora os três lugares que decidiam isso usam o mesmo valor.

- **O aviso de "publique seus horários" agora leva até onde se publica** Quem abria a Agenda numa instalação nova encontrava o aviso de que ainda não
  havia horários publicados — e nenhuma indicação de onde publicá-los. A tela
  sempre existiu, em Equipe › Atendimento, mas se anunciava como "status, carga e
  capacidade" e nada ali dizia "horários". Agora o aviso é um link direto para ela,
  já com a aba certa aberta, e a seção diz para que serve. Nada precisa ser
  reconfigurado: quem já publicou a jornada continua com ela.

- **O conhecimento cadastrado ia parar no assistente errado** Se a sua organização tem mais de um assistente, todo material cadastrado era preparado
  para o *primeiro* deles — sempre. O segundo assistente nunca aprendia nada, sem erro, sem
  aviso, sem nada na tela. E a tela de conhecimento só existia para o assistente que veio
  com a instalação: qualquer assistente criado por você era invisível ali.
  Depois de atualizar, o que cada assistente já lia continua valendo. Mas o material que
  você tinha cadastrado para um assistente que não é o da instalação nunca chegou a ser
  aprendido de verdade — ele aparece no acervo e precisa de um "Preparar de novo" para
  virar consulta. Vale conferir, em cada assistente, o que ele consulta.

- **Preparar um material derrubava o outro** Enquanto havia um único índice por assistente, a rotina de conversas e a de perguntas
  frequentes competiam: a que rodasse por último apagava o acervo da outra, em silêncio. Cada
  material passa a ter o índice dele.

- **A página do projeto passa a anunciar a versão certa sozinha** Quem chega pelo GitHub via a versão anterior anunciada como a mais recente,
  mesmo depois de a nova sair, porque só a etiqueta da versão era criada
  automaticamente e o anúncio na página dependia de alguém publicar à mão. Agora
  os dois saem juntos. Para quem já roda numa VPS nada muda: a atualização sempre
  usou a etiqueta, não o anúncio.

- **Segurança: qualquer pessoa da equipe podia apagar a base de conhecimento** As quatro tabelas do acervo aceitavam escrita de qualquer papel, inclusive o mais restrito,
  por fora das telas do produto. Agora exigem gerente ou administrador, como as telas sempre
  exigiram.

- **Sem chave, o material ficava parado para sempre e ninguém era avisado** Ele nascia como "pronto", nada acontecia, e cadastrar a chave depois não recuperava o que
  ficou para trás. Agora o material mostra **"Esperando a chave"**, um aviso abre na Central,
  a própria tela de conhecimento oferece cadastrar a chave ali mesmo — e a preparação recomeça
  sozinha quando ela chega. Nada do que você enviou é perdido.

- **Tipo de agendamento novo já nasce com um responsável** Quem criava um tipo de agendamento — "Call Estratégica", "Retorno de 15 minutos"
  — recebia de volta o aviso "sem responsável, não aparece para marcar", sem ter
  deixado de preencher nada: a tela é que criava o tipo sem dono. Agora ele nasce
  com quem está criando, e continua sendo possível escolher "Definir depois" de
  propósito. Nesse caso o aviso virou um atalho: clicar nele abre onde se define o
  responsável. O seletor também passou a mostrar o nome das pessoas em vez de um
  pedaço do identificador, e agora é possível remover o responsável depois de
  definido — o que a tela já oferecia e o sistema ignorava.

## [1.7.0] — 2026-08-27

### Adicionado

- **Agenda: marcar, remarcar e cancelar compromissos pela tela** O sistema ganhou uma Agenda. Dá para criar tipos de compromisso, ver a grade da
  semana, marcar um horário e remarcar ou cancelar pela própria tela, com o motivo
  registrado. A IA também consegue consultar os horários livres e marcar durante o
  atendimento, sem ninguém sair da conversa.

  Quem usa Google Agenda pode conectar a sua conta em Configurações, e os
  compromissos passam a aparecer nos dois lados. Isso é opcional: sem conectar, a
  Agenda funciona igual, e quem não mexer em nada não precisa fazer coisa alguma
  depois de atualizar.

### Corrigido

- **A versão só é publicada pelo caminho da release** Uma correção no nosso próprio processo de publicação, feita antes de causar
  problema: o sistema que cria a versão decidia apenas por haver um número novo
  escrito no histórico de mudanças. Bastava alguém escrever esse número junto de
  outra alteração para a versão sair sozinha, sem passar pela aprovação. Agora ele
  exige também a marca de que aquilo foi de fato um fechamento de versão.

- **A tela de atualização mostra tudo o que mudou desde a sua versão** Antes ela mostrava só o texto da versão mais nova. Quem pulava versões — por
  exemplo, quem estava na 1.4.0 e atualizava direto para a 1.6.0 — nunca via o que
  tinha mudado no meio do caminho, e isso incluía os avisos de coisas que exigiam
  a sua ação. Agora a tela lista todas as versões entre a sua e a nova, com os
  avisos reunidos no topo e cada um dizendo de que versão veio.

## [1.6.0] — 2026-08-26

### Adicionado

- **Formulários do Respondi entram como lead, com as respostas na ficha.** Antes, quem ligava
  um formulário do Respondi ao CRM recebia um erro e **nenhum lead era criado** — o webhook
  chegava com as respostas dentro de uma estrutura que o CRM não sabia ler, e a captação era
  recusada inteira. Agora o nome, o telefone, o e-mail e cada pergunta respondida chegam na
  ficha do contato, e o lead nasce no funil como qualquer outro. **Telefone sem código de
  país é lido como brasileiro** (`(11) 99999-8888` vira `+5511999998888`, a mesma regra que o
  WhatsApp já usava); número de fora do Brasil precisa vir com o `+` e o código do país.
- **Quem recusa contato no formulário aparece na linha do tempo.** Se a pessoa marcou que
  **não** aceita receber mensagens, isso vira um evento visível na ficha dela — em vez de a
  equipe descobrir o silêncio depois, sem saber por quê. Recusa é informação, não ausência
  de informação.
- **Todo lead que chega pelo formulário do Respondi já entra triado.** Cada envio é lido na
  hora e ganha, na ficha, uma classe (A, B, C ou D) calculada a partir da pontuação do próprio
  formulário — e, quando falta a pontuação, o valor honesto **"não avaliado"**, nunca uma
  classe chutada. Quem não tem telefone utilizável ou recusou o contato entra marcado como
  **desqualificado**, com o motivo. E o que **precisa de olho humano** — nome que parece spam,
  o mesmo telefone chegando com outro nome, ou um valor de investimento que contradiz o outro —
  fica sinalizado como **aguardando revisão**, sem travar nada: o lead entra no funil do mesmo
  jeito e continua elegível para o primeiro contato. Tudo isso aparece na linha do tempo da
  ficha, então dá para ver **por que** um lead foi parar onde foi parar.

### Corrigido

- **A IA avisa o cliente antes de chamar uma pessoa — antes ela saía de campo calada.**
  Quando o atendimento automático parava e a conversa ia para a fila humana, o cliente
  não recebia mensagem nenhuma: ele falava, e ninguém respondia. Acontecia nos dois
  caminhos que param a IA, e o pior deles era o silencioso — a IA tinha acabado de
  **perguntar o e-mail do cliente**, o sistema detectou insatisfação na mensagem dele e
  desligou o automático; o cliente respondeu a pergunta e ela caiu no vazio. Agora, em
  qualquer um dos caminhos, sai uma mensagem antes do silêncio, e ela é honesta com o
  estado da sua equipe: com gente disponível ela convida a aguardar; sem ninguém livre
  no momento, diz que o pedido ficou registrado; e numa instalação que ainda não
  configurou atendente nenhum, **não promete contato**. Quem pediu para **parar** de
  receber mensagens recebe a confirmação da parada, não uma oferta de atendente.
- **Quem vai assumir a conversa agora sabe se o cliente foi avisado.** O aviso na Central
  passou a dizer, em uma linha, se a pessoa do outro lado já sabe que alguém está vindo —
  é o que muda a primeira frase que o atendente digita.
- **Conversa parada por insatisfação detectada agora abre aviso na Central.** Esse caminho
  devolvia a conversa à fila e calava a IA sem avisar ninguém: o cliente sem resposta e a
  equipe sem sinal de que havia alguém esperando. Agora ele abre o mesmo aviso que os
  outros caminhos já abriam, e sem duplicar quando dois motivos disparam na mesma conversa.
- **O agente voltou a ouvir os áudios que chegam.** Quem mandava um áudio ouvia de volta
  "não consigo ouvir mensagens de voz" — e a transcrição ficava pronta no sistema meio
  minuto depois, sem ninguém para usá-la. A causa era de ritmo: as tarefas de bastidor
  (baixar o áudio, transcrever, tratar mídia) só eram acordadas uma vez por minuto, e a
  resposta ao cliente não espera tanto. Medido numa instalação real: a cadeia levava de
  103 a 188 segundos, e passou a levar 18. A transcrição em si sempre levou 4 segundos —
  o resto era fila. Nada para você fazer: vale assim que atualizar.
- **A caixa de conversas voltou a se atualizar sozinha — antes só recarregando a página.**
  A mensagem do cliente chegava, ficava guardada certinho, e a tela continuava parada: quem
  estava com a conversa aberta, olhando, não via nada até apertar F5. Valia também para o
  funil, o histórico do contato e as telas da IA. A causa veio de fora — uma peça de terceiros
  que o sistema usa mudou de comportamento numa atualização, e o aviso de "chegou coisa nova"
  passou a ser recusado em silêncio, sem erro em lugar nenhum. Agora a tela recebe de novo na
  hora, e ela também se recupera sozinha: se a conexão em tempo real cair, a lista e a
  conversa voltam a se sincronizar em pouco tempo em vez de ficar congeladas num passado que
  parece presente. Nada para você fazer — vale assim que atualizar.
- **A automação parou de dizer "Sucesso" para mensagem que ela nem tentou mandar.** Quando o
  envio era pulado — contato sem telefone, contato bloqueado, contato que recusou receber
  mensagens — a execução aparecia na aba Atividade como bem-sucedida. Pior que o defeito que a
  versão passada corrigiu: aquele pelo menos tinha tentado. Agora aparece como **Falhou**, com
  a razão.
- **Quem recusa receber mensagens no formulário para de receber automação.** A recusa já ficava
  visível na linha do tempo, mas nada no motor a lia — as automações de WhatsApp saíam do
  mesmo jeito. Agora a recusa fica registrada na ficha da pessoa e as duas ações de envio
  automático (mensagem escrita por você e mensagem escrita pela IA) a respeitam. Vale também
  quando a pessoa **já era seu contato** e mudou de ideia num envio novo. **Quem nunca
  respondeu à pergunta continua recebendo normalmente** — não perguntar não é a mesma coisa
  que ouvir "não".

### Alterado

**O Tailwind passou da versão 3 para a 4.** Para quem roda numa VPS, não muda nada:
nenhuma variável nova, nenhum passo manual, o `update.sh` segue igual. O que muda é a
aparência de algumas telas — e para melhor, na maioria dos casos:

- **Avisos e destaques que não apareciam passam a aparecer.** O jeito antigo de escrever
  "esta cor com 10% de opacidade" era descartado em silêncio quando a cor vinha do tema —
  então o fundo rosado do aviso de erro, a borda avermelhada do campo inválido e vários
  realces de seleção simplesmente não pintavam. São 62 marcações assim, em 252 lugares,
  que agora mostram o que sempre deveriam ter mostrado.
- **O respiro entre o rótulo e o campo do formulário foi mantido.** A nova versão mudou de
  que lado o espaço é aplicado, e isso colava o rótulo no campo em todo formulário do
  sistema. Corrigido antes de sair.

### Corrigido

- A lista de opções de um `<select>` nativo perdeu 2px de recuo interno. Efeito visual
  não confirmado — o menu é desenhado pelo sistema operacional, não pelo navegador.

## [1.5.0] — 2026-08-25

O histórico de quem chega pelos seus formulários agora existe — inclusive de quem **não**
entrou. As automações passam a poder responder com uma mensagem escrita pela IA a partir do
que a pessoa preencheu. E a automação parou de marcar "Sucesso" para mensagem que nunca
chegou ao cliente.

O Inbox passa a dizer **quem manda em cada conversa** — e o conserto principal não é de tela:
clicar "Assumir" não parava o atendimento automático, então os dois respondiam o mesmo cliente.

### ⚠️ Requer atenção

**O horário em que as automações mandam mensagem passa a ser o seu, e não o do servidor.**
A proteção de horário da automação era medida pelo relógio da máquina, que roda em UTC —
então a faixa "7h às 22h" era, na prática, **4h às 19h de Brasília**. Duas consequências
que você talvez tenha visto sem saber a causa: uma automação disparada às 19h30 não saía e
ficava esperando até as 4h da manhã seguinte; e uma disparada de madrugada saía, mandando
mensagem para o cliente às 5h. Agora vale o seu fuso, e **vale a faixa que você configurou
em Conexões › Proteção de envio** — a mesma que a IA já respeitava. Se você apertou ou
ampliou esse horário achando que só mexia com a IA, confira: agora ele também rege as
automações. Quem nunca mexeu fica com 7h às 22h no **horário de Brasília**. Se o seu negócio fica em outro
fuso, escolha o seu em **Conexões › Proteção de envio**, no campo "Fuso horário da janela" — e
confira conexão por conexão, porque essa escolha é de cada número, não da instalação inteira.

**Assumir uma conversa agora PARA o atendimento automático nela. Antes não parava, e os dois
respondiam o mesmo cliente.** Quem clicava "Assumir" no Inbox ganhava a conversa na tela, mas o
automático continuava respondendo por baixo — ele só ficava quieto por 5 minutos depois que o
atendente mandava uma mensagem, e voltava a falar sozinho em seguida. Agora assumir e transferir
silenciam o automático naquela conversa, e **"Liberar" ou "Fechar" desfazem o silêncio que a
pessoa pôs**. Há uma exceção que importa: quando foi o próprio automático que passou o caso
para uma pessoa, "Liberar" e "Fechar" **não** o trazem de volta — ali quem devolve é o botão
**"Devolver ao automático"**, no topo da conversa. É justamente o caso das conversas que
aparecem na aba "Fila" (veja o aviso abaixo). Se a sua
equipe se acostumou a assumir a conversa e deixar a IA responder junto, esse hábito muda aqui.

**A distribuição por rodízio NÃO cala o automático** — distribuir é escolher quem cuida se precisar,
não tomar a conversa. Só o clique de uma pessoa silencia.

**A aba "Fila" vai mostrar mais conversas do que mostrava, e o número do badge pode subir de uma
vez.** Não é conversa nova: são as que a IA já tinha passado para uma pessoa e que não apareciam em
aba nenhuma. Se o número saltar depois de atualizar, é isso — e vale olhar, porque são pessoas
esperando resposta há mais tempo do que você imaginava.

Esta versão **mexe no banco de dados**. O `update.sh` aplica sozinho; não há passo
manual — são tabelas e estados novos: o histórico de captação, o estado de espera das
automações e o registro de quem está no comando de cada conversa.

**Se você está vindo da 1.4.0, os dois avisos abaixo são da 1.4.1 e valem para você.** A tela de
atualização mostra só a seção da versão que você está instalando, então eles vão repetidos aqui
para não passarem em branco. Se você já atualizou para a 1.4.1, já os leu — pule.

- **A IA passa a atender aos domingos, e antes não atendia.** O padrão de fábrica da janela
  anti-banimento mudou na 1.4.0: domingo era dia mudo e passou a ser dia normal (a faixa de
  horário continua a mesma). Se o seu negócio depende de silêncio no domingo, desligue em
  **Conexões › Proteção de envio**, na chave "Enviar aos domingos", por canal. Quem já tinha
  mexido ali teve a escolha respeitada. **Novidade desta versão:** essa chave passou a valer
  também para as automações — desligá-la faz o lead que preencher seu formulário no domingo
  só ser abordado na segunda de manhã.
- **Duas conexões oficiais do WhatsApp com a mesma conta da Meta: fica com o identificador a
  conexão MAIS RECENTE**, e a mais antiga recebe o sufixo `-conflito-`. Nada foi apagado. A 1.4.0
  disse o contrário — se você apagou a conexão SEM o sufixo por causa daquela frase, era a que
  estava funcionando; reconecte o número em Conexões.

### Adicionado

- **"Leads recebidos", em Webhooks: quem chegou pelo formulário, com o que preencheu.**
  Até aqui, o formulário do seu site entregava o lead e não sobrava registro nenhum de como
  ele chegou. Agora há uma aba com a lista: nome, data e hora, de qual formulário veio, a
  página em que a pessoa estava, o endereço de internet dela e as etiquetas de campanha
  (`utm_source` e companhia). Clicando na linha, todos os campos do formulário como ela
  preencheu, e um atalho para o lead no funil. Dá para filtrar por busca, por origem, por
  resultado e por período.
  **E aparece também quem NÃO entrou.** Um formulário cujos campos o CRM não reconhece era
  recusado em silêncio: quem colou o endereço no site só sabia que "não chegou nada", sem
  ter onde olhar. Agora a tentativa aparece na lista como *Não entrou*, com o motivo escrito
  em português e os campos crus do jeito que vieram — que é o que permite consertar o
  formulário em vez de adivinhar.
- **Nas automações, no "então": "Mensagem escrita pela IA".**
  Antes só dava para mandar um texto pronto com `{{nome}}` e `{{telefone}}`. Se o seu
  formulário pergunta o segmento, o tamanho da equipe e a maior dificuldade de hoje, quem
  tem 3 funcionários e quem tem 300 recebiam a mesma frase. Agora você escolhe um agente já
  **publicado**, escolhe o número, e escreve no campo *"O que a IA deve fazer com esses
  dados"* — por exemplo, "cite a dificuldade que ela citou e ofereça uma conversa de 15
  minutos". A IA recebe as respostas do formulário e essa sua instrução, e sabe que é a
  primeira mensagem de alguém que acabou de preencher e não está esperando resposta. É o
  mesmo desenho da instrução de um passo de follow-up.
  Quem envia continua sendo a automação — com horário de envio, descadastro e espaçamento
  entre mensagens valendo igual. A IA escreve o texto; ela não fala com ninguém por conta
  própria.

### Corrigido

- **A automação dizia "Sucesso" para mensagem que não chegou ao cliente.** Era o relato que
  originou boa parte desta entrega: automação ligada, lead entrando pelo formulário, a aba
  Atividade mostrando um "Sucesso" verde — e nenhuma mensagem no celular de ninguém. A
  automação só sabia perguntar se tinha dado erro de programa; ela não olhava se a mensagem
  de fato saiu. Agora ela olha: quando o envio falha, o resultado aparece como falha, com o
  motivo em português ("Não conseguimos falar com o serviço de WhatsApp. Confira se ele está
  no ar."), e um aviso é aberto na **Central de avisos** — o menu "Alertas", dentro de IA › Acompanhar o
  agente — **nomeando a regra que falhou**,
  porque um erro que só existe numa aba que ninguém abre é um erro invisível.
- **A automação que estava só esperando o horário parecia não ter rodado.** Ao adiar um
  envio, ela não gravava nada: "não apareceu nada na Atividade" e "a automação não funcionou"
  eram a mesma tela. Agora a espera é um estado visível na aba Atividade — **Aguardando envio** —, com o motivo ao
  lado. Nem sempre é o relógio: o mesmo estado aparece quando o número de WhatsApp está
  desconectado, e aí o que resolve é reconectar em Conexões, não esperar.
- **O agente ficava mudo quando o provedor dele era diferente do provedor padrão da
  organização.** Quem publicou o agente numa IA (por exemplo OpenAI) enquanto a organização
  continuava configurada em outra (Anthropic) tinha TODA mensagem de WhatsApp engolida: a
  conversa ficava sem resposta, sem erro visível na tela do agente. Por baixo, um verificador
  interno saía com o endereço de uma IA e o nome de modelo da outra, tomava "modelo inexistente"
  e derrubava o atendimento inteiro antes de o agente falar. Não era preciso mexer em nada para
  cair nisso — bastava a combinação. O rastro sempre esteve em **IA › Execuções** e o aviso em
  **Central de avisos** ("Job descartado após esgotar tentativas"); o que faltava era o
  atendimento acontecer.
- **O papel Operador mandava o modelo escolhido para o provedor errado**, pela mesma razão, e
  o campo "Modelo do Operador" deixado em branco não fazia o que a tela prometia: ele diz *"A
  mesma que conversa"* e usava o modelo padrão da organização. Agora vazio herda de verdade o
  modelo do Conversador.
- **O painel de Provedores de IA mostrava o modelo errado** nos pontos que herdam do agente
  (classificador de etapa, detector de manipulação, verificador de promessa, resumo de
  conversa, checkpoint, sugestão de resposta e a mensagem escrita pela IA nas automações):
  anunciava o padrão da organização enquanto o sistema usava o do agente. A coluna passa a
  mostrar o que de fato roda, e diz de quem herdou. **A "Mensagem escrita pela IA" desta
  mesma versão caía no primeiro item desta lista** — nas instalações com agente num provedor
  diferente do padrão da organização, ela não sairia.

- **A promessa da 1.4.0 sobre o limite de gasto agora é verdade.** Aquela versão disse que, quando o
  limite para a IA, "as conversas que estavam sendo atendidas vão para a fila de atendimento
  humano". Elas iam — mas a fila na tela não as mostrava: a aba, o contador e o painel do gerente
  procuravam um estado e a conversa escalada ficava em outro. Quem confiou no aviso e foi olhar a
  fila não encontrou nada lá. Vale para toda passagem para humano, não só a do limite.
- **O número da fila que o cliente ouve e o que a equipe vê eram contados de formas diferentes.** O
  "você é o Nº da fila" enviado pelo WhatsApp incluía as conversas escaladas; o número mostrado ao
  atendente não. Agora é a mesma conta dos dois lados.
- **Dava para saber quem atende uma conversa pela IA, mas não pela tela.** O nome do atendente
  chegava ao agente e não ao Inbox, que só tinha o código interno. O cabeçalho e a lista passam a
  mostrar **quem está no comando** — pessoa (com nome e iniciais) ou automático —, e o selo diz o
  **motivo** quando o automático está parado: alguém assumiu, está pausado para aquele cliente, ou
  volta sozinho em instantes.
- **Faltava o botão de desligar.** Havia "Devolver ao automático" e nada para pausá-lo — ele só
  parava por conta própria. Agora o mesmo lugar tem os dois lados.
- **Assumir, transferir e liberar não apareciam no histórico da conversa.** Passavam sem deixar
  rastro no painel lateral; o motivo escrito ao transferir ficava só no registro de auditoria, que
  o atendente não abre. Agora as quatro ações viram linha na atividade, **com o nome de quem fez** —
  antes toda ação humana aparecia como "Você/time".
- **Conversa encerrada deixava de dizer quem a atendeu**, justamente na aba "Fechadas".
- **Numa instalação sem nenhuma IA configurada, a tela dizia "Automático atendendo".** Não havia
  automático nenhum: eram conversas sem ninguém.
- **Quem não enxerga uma conversa conseguia ler o histórico de quem a atendeu.** Com a visibilidade
  restrita por atendente, o registro de troca de responsável não respeitava esse limite.

## [1.4.1] — 2026-08-25

O primeiro acesso passa a **perguntar como você já usa o seu número**, em vez de supor que
todo mundo conecta lendo um código no celular. Instalar numa máquina que já tem o CRM no ar
deixou de derrubar a instalação existente. E a seção da 1.4.0 descreveu errado duas mudanças
que chegam a todo mundo — uma delas invertida: como a tela de atualização lê o texto congelado
na versão, o conserto do texto só alcança você pela publicação de uma versão nova, que é esta.

### Adicionado

- **O primeiro acesso pergunta como você já usa o seu número, em vez de supor.** Existe mais
  de um jeito de ter WhatsApp para empresa, e cada um conecta de um jeito — mas o passo do
  telefone só sabia um: ele mostrava o código para ler no celular e pronto. Quem tem conta
  oficial na Meta, ou contrata o WhatsApp por uma empresa parceira, passava por ali sem nunca
  ser perguntado; o número entrava cadastrado do jeito errado e a pessoa só descobria depois,
  em outra tela, com o funcionário já montado por cima. Agora o passo abre com a pergunta e
  três respostas: **ler um código com o celular** (que é como quase todo mundo faz e segue
  sendo o caminho mais curto), **conta oficial na Meta**, ou **provedor parceiro** — e cada
  uma leva ao formulário certo, ali mesmo, sem sair do passo a passo. Escolher errado não
  tranca nada: dá para voltar e trocar. E nada é criado enquanto você não escolhe — antes, o
  número era cadastrado como "por código" só de você chegar na tela.
- **Quem escolhe a conta oficial é avisado ANTES de ir buscar as credenciais.** Esse caminho
  precisa de duas configurações no servidor que a instalação não cria sozinha, e sem elas o
  número **envia mas nunca recebe** — sem erro em lugar nenhum, que é o pior jeito de falhar.
  A tela diz isso antes de você abrir o painel da Meta, e aponta o caminho que funciona hoje.

### ⚠️ Requer atenção

**A IA passa a atender aos domingos, e antes não atendia. A 1.4.0 fez essa mudança e não
avisou.** O padrão de fábrica da janela anti-banimento mudou: domingo era dia mudo e passou a
ser dia normal (a faixa de horário continua a mesma). Quem nunca mexeu nessa configuração —
que é a maioria — recebeu a mudança na atualização, sem escolher. Se o seu negócio depende de
silêncio no domingo, desligue em **Conexões › Proteção de envio › "Enviar aos domingos"**, por
canal. Se você já tinha mexido ali, a sua escolha foi respeitada e nada mudou.

**Se você tem duas conexões oficiais do WhatsApp com a mesma conta da Meta, a 1.4.0 disse o
contrário do que acontece — confira antes de apagar qualquer uma.** O texto dizia que a
atualização "mantém a mais antiga". É o inverso: **fica com o identificador a conexão MAIS
RECENTE** (criá-la exigiu provar posse da conta na tela), e é a **mais antiga** que recebe o
sufixo `-conflito-`. Nada foi apagado. A conexão com o identificador limpo é a que continua
recebendo; a marcada como conflito aparece como falha na verificação de saúde, e isso é
esperado. **Se você apagou a conexão sem o sufixo por causa daquela frase, é a que estava
funcionando** — reconecte o número pela tela de Conexões.

Fora isso, nada exige ação sua. Não há mudança de banco de dados nesta versão.

### Corrigido

- **Instalar numa VPS que já tem o CRM no ar não derruba mais a instalação existente.**
  O instalador confundia a instalação de outra pasta com ele mesmo sendo rodado de novo e
  subia por cima: o site seguia no ar, mas passando a usar o banco da pasta nova — e o
  primeiro sintoma era a senha "parar de funcionar". Agora ele para antes de tocar em
  nada, diz em que pasta está a instalação que já existe e ensina como atualizá-la. Isso
  vale em qualquer arranjo de servidor — inclusive nas VPS em que o painel da hospedagem
  (Hostinger, Coolify, Dokploy) é quem atende as portas, e nas pastas que já tinham
  concluído uma instalação antes, onde a checagem anterior se desligava sozinha.
- **`salir` sozinho não descadastrava.** A 1.4.0 anunciou que "`baja`, `salir` e
  `no quiero recibir` descadastram"; medido com a função real, `baja` e `no quiero recibir`
  funcionavam e `salir` não — a palavra estava fora da lista. `salir` é o `sair` em espanhol,
  que já estava lá desde sempre. Continua valendo só a palavra **sozinha**: "voy a salir
  ahora" tem três palavras e não bloqueia ninguém.
- **A importação de planilha assume Brasil, e isso não estava escrito em lugar nenhum.**
  Telefone sem código de país entra como brasileiro: `(11) 99999-8888` vira
  `+5511999998888` — a mesma regra que o WhatsApp já usava ao receber mensagem. Se a sua
  planilha tem números de fora do Brasil, escreva-os com o `+` e o código do país (`+351…`),
  que aí são respeitados como estão. O comportamento não mudou; o que faltava era a frase.
- **Um controle citado pelo nome errado.** A 1.4.0 mandava procurar "Parar a IA no limite" na
  tela de orçamento de IA. O rótulo real mostra o seu número: "Parar a IA ao chegar em
  US$ 50,00". Nada mudou na tela — mudou a descrição.

## [1.4.0] — 2026-08-24

Esta versão muda o primeiro acesso. Instalar deixou de ser "configurar uma IA" e passou a ser **montar um funcionário e vê-lo atender antes de terminar**: você diz como ele se chama, o jeito dele falar e as regras da casa, monta o quadro de clientes do **seu** ramo — não o de loja virtual que todo mundo ganhava igual — e, no último passo, conversa com ele como se fosse um cliente. Nada sai pelo WhatsApp; você só confere que ele funciona antes de confiar nele. Junto disso, seis causas diferentes que deixavam uma IA publicada **muda** foram medidas num servidor real e consertadas uma a uma; o sistema passou a ser usável no celular; e você pode pôr o seu nome, o seu logo e a sua cor em tudo — pela tela, sem linha de comando.

### ⚠️ Requer atenção

**Desta vez, rodar o `update.sh` UMA vez basta — a instrução da 1.3.0 não vale mais.** A
versão anterior pedia duas execuções porque a primeira deixava o processo que faz a IA
atender "solto": acompanhando o desenvolvimento em vez de ficar parado na sua versão, como o
resto do sistema. Isso acabou. A atualização agora fixa as três partes do sistema na mesma
versão de uma vez só, e se ainda assim alguma ficar solta — é o caso de quem está vindo de
uma versão anterior à 1.3.0 — o próprio sistema fecha essa ponta sozinho em até 5 minutos,
sem você fazer nada. Rodar duas vezes por hábito não estraga nada: a segunda vez responde
"você já está na versão mais recente" e não toca em nada.

**Antes de ligar a parada automática da IA, confira o número do seu limite.** Ele sempre foi
em dólar, e a tela dizia real (está explicado acima). Quem escreveu "50" pensando em reais
tem, na verdade, um limite de US$ 50 — cerca de cinco vezes maior do que imaginava. Seu
limite não foi alterado; o que mudou é a tela finalmente dizer a verdade. Como a parada
automática nasce desligada em todo mundo, dá tempo de olhar o número com calma antes de
armá-la.

Fora isso, nada exige ação sua. O arquivo de configuração criado na sua instalação continua
valendo como está: tudo que é novo nesta versão já vem com um valor padrão, e a própria
atualização acrescenta o que faltar. O banco de dados também passa a se limpar sozinho a
partir daqui, jogando fora registro técnico velho que ninguém lê — conversa, contato,
mensagem e histórico de atendimento não são tocados, e não há nada para você configurar.

**Se você tem DUAS conexões oficiais do WhatsApp com a mesma conta da Meta, uma delas vai
mudar de nome.** Era possível cadastrar a mesma conta duas vezes — numa agência com dois
clientes, ou num número que trocou de empresa — e, enquanto isso durou, as mensagens
recebidas eram descartadas em silêncio para as **duas**. A atualização mantém a mais antiga e
marca a outra como conflito, acrescentando `-conflito-` ao identificador dela. **Nada é
apagado**: se você encontrar uma conexão com esse nome, é essa a razão — confira qual das duas
deve continuar e apague a que sobra.

**Se você usou o botão "Configurar Catálogo" na tela de conhecimento, confira o que ficou
gravado.** Ele salvava o que você escrevia como se fosse uma pergunta e resposta, não um
catálogo — então o conteúdo está lá, mas na gaveta errada. Vale reabrir e refazer.

**Se o seu sistema ainda chama a sua empresa de "Minha Empresa", troque em Configurações.** A
instalação cria a empresa com esse nome provisório, e o primeiro acesso trazia esse texto já
escrito no campo — quem seguiu adiante sem apagar ficou com ele. Agora o campo vem vazio, mas
quem já passou por ali precisa corrigir à mão.

### Adicionado

- **Instalar deixou de ser "configurar um sistema": agora você monta um funcionário e o vê
  atender antes de terminar.** O passo a passo do primeiro acesso foi de 4 para 6 etapas e
  mudou de assunto. Ele abre mostrando o que a sua instalação já trouxe pronta — servidor e
  banco de pé, qual inteligência artificial foi contratada, se o WhatsApp está pronto para
  parear —, em vez de um formulário em branco. O antigo "Configurar IA" virou **"Treine seu
  funcionário"**: como ele se chama, o jeito dele falar e — o campo que faltava — as regras
  da casa (horário de atendimento, o que nunca prometer, como chamar o cliente). Ali mesmo a
  chave da inteligência artificial é testada de verdade: não "a chave foi aceita", que um
  provedor responde até com a conta zerada, mas uma resposta real, que é a única coisa que
  prova que há crédito. Se a instalação veio sem chave, o campo para colar a sua está nessa
  tela, um clique antes de o funcionário nascer com ela. Entrou o passo **"Onde ele
  organiza"**, que monta o quadro de clientes do **seu ramo**: uma clínica termina com "Quer
  agendar" e "Consulta marcada", em vez do quadro de loja virtual — "Carrinho abandonado",
  "Em separação", "Enviado" — que toda instalação ganhava igual, sem nunca ter sido
  perguntada em que ramo entrou. Você pode renomear, remover e acrescentar colunas antes de
  gravar. E entrou o passo **"Ver ele atender"**: você escreve como se fosse um cliente e lê
  a resposta dele antes de terminar, sem nada sair pelo WhatsApp e sem criar conversa nenhuma
  — antes, o último clique despejava você numa caixa de conversas vazia, depois de montar um
  funcionário que você nunca tinha visto fazer nada. O funcionário que nasce dali também é
  outro: deixou de ser um respondedor de perguntas e já vem sabendo mexer no CRM sozinho —
  procurar o cliente, anotar o que ele informou, criar a oportunidade no funil e mover o
  cliente de etapa —, apontado para o funil certo e sabendo dizer o que o seu negócio faz. E,
  no fim, em vez de te largar numa tela vazia, o sistema se apresenta: as seis partes
  principais, cada uma com uma frase sobre o que ela faz por você.
- **Ponha o seu nome, o seu logo e a sua cor no sistema — pela tela, sem linha de comando e
  sem reiniciar nada.** Em *Administração › Marca*, quem é dono da instalação troca o nome do
  sistema, escolhe a cor da marca e sobe o arquivo do logo (PNG ou JPG, até 512 KB). Salvou,
  recarregou: a barra lateral, os botões, o destaque que aparece ao redor do campo em que você
  está digitando, o título da aba e o ícone do navegador já estão repintados. Até esta versão,
  a única forma de trocar a marca era editar um arquivo no servidor por linha de comando e
  reiniciar o sistema inteiro — e quem editava o código para conseguir isso perdia a mudança
  na atualização seguinte, quase sempre sem perceber. A cor não é aplicada crua: o sistema
  deriva onze tons dela e mostra onde cada coisa vai pousar antes de você salvar; se a cor
  escolhida deixaria o texto do botão ilegível no tema escuro, ele anda os degraus necessários
  sozinho. Nada de escolher amarelo e descobrir depois que o botão ficou branco no branco. E
  cada empresa dentro da mesma instalação pode ter a própria marca, em *Configurações ›
  Marca*, sem depender de quem instalou o sistema: o que ela deixa em branco é herdado da
  instalação.
- **A sua marca sai da tela e alcança o resto do produto.** O ícone da aba do navegador (que
  simplesmente não existia — a aba ficava sem ícone nenhum), o nome que aparece no aplicativo
  autenticador de quem liga a verificação em duas etapas, o nome do remetente dos e-mails e,
  principalmente, os e-mails de confirmação de conta e de recuperação de senha — que até aqui
  chegavam ao seu cliente com o nome do nosso produto, no primeiro contato dele com o sistema.
  O instalador também passou a perguntar a cor da marca: antes ele perguntava só o nome e
  entregava o verde do nosso produto em toda tela e em todo e-mail de acesso, então quem
  instalava para um cliente entregava a marca dele pintada com a cor de outro. Uma ressalva
  que vale conhecer: os e-mails de acesso são lidos de fora do CRM, então trocar a cor pela
  tela depois **não** reescreve esses e-mails — é a resposta dada ao instalador que faz as
  duas pontas nascerem iguais. Uma exceção é deliberada: **o relatório de dados pessoais em
  PDF nunca leva a sua marca.** Ele nomeia a empresa que responde legalmente pelos dados,
  porque é um documento que atende a um direito do titular — pôr ali o nome de quem só
  hospeda inverteria quem responde pelo quê.
- **Dá para usar o sistema pelo celular.** A barra lateral fixa era a única navegação
  existente e nunca sumia: num celular comum ela empurrava o conteúdo para fora da tela, e não
  havia botão nenhum para escondê-la. Agora ela vira uma gaveta que abre pelo topo e fecha
  sozinha ao trocar de tela, e todo botão ganha um alvo de toque de dedo no celular, voltando
  ao tamanho compacto no computador, onde quem aciona é o mouse. Junto veio uma varredura por
  todo o sistema atrás do que empurrava a tela para o lado: os cabeçalhos das páginas, a lista
  de funis, a barra de seleção em massa do quadro de vendas, campos de busca de largura fixa,
  tabelas soltas e os rodapés de "Pular/Continuar" do cadastro inicial. E a página inteira
  nunca mais desliza de lado: quando algo é largo demais — uma tabela, o quadro de vendas —, é
  só aquela parte que rola, e o resto da tela fica parado.
- **A verificação em duas etapas virou escolha, e não uma porta trancada na primeira tela.**
  O botão "Começar a usar" entregava o dono da instalação num bloqueador de tela cheia
  pedindo um aplicativo autenticador — um passo extra que o próprio wizard nunca anunciou,
  bem na hora de finalmente ver o produto funcionando. Agora quem administra decide se ela é
  obrigatória, em Configurações › Segurança, e o padrão é não exigir. Quem já usa a
  verificação continua protegido exatamente como está.
- **O produto passou a falar a sua língua: "Pipeline" e "Kanban" saíram da tela.** Eram cinco
  nomes para a mesma coisa, e três apareciam juntos na mesma tela. Agora o menu tem **Funis**
  (onde você abre o funil) e **Etapas do funil** (onde você configura o que cada coluna
  significa). Nas telas do primeiro acesso, o mesmo: o passo do WhatsApp parou de mostrar
  códigos internos como "Sessão: org_f3d61bc0" e "Status: INIT", e o passo do time deixou de
  listar "viewer, agent, manager, admin" em inglês.
- **Dá para responder "em cima" de uma mensagem, e enviar o contato de alguém, como no
  WhatsApp.** Passe o mouse (ou toque, no celular) sobre a mensagem, escolha *Responder*, e
  ela aparece citada logo acima do campo de texto — com um × para desistir. O cliente recebe a
  sua resposta pendurada na mensagem original, do jeito que ele já conversa no WhatsApp.
  Funciona nas duas formas de conectar o número, e o botão aparece também no celular — antes
  de sair, ele só existia para quem tem mouse, ou seja, sumia justamente onde a maior parte do
  atendimento acontece. Trocar de conversa limpa a citação sozinho, para nenhuma frase sair
  citando a mensagem de outro cliente. E no "+" ao lado do campo de mensagem existe agora a
  opção *Contato*: escolha alguém da sua base ou digite nome e telefone na hora, e chega no
  WhatsApp do cliente como cartão de contato de verdade — ele salva ou chama a pessoa com um
  toque. Quando um cartão de contato chega para você, ele fica clicável dentro do CRM: um
  toque abre a conversa com aquela pessoa, criando o contato se ainda não existir. O telefone
  é conferido antes de sair, para o cartão não levar um número que não existe no WhatsApp (o
  caso clássico do nono dígito).
- **Importar contatos de uma planilha.** Botão *Importar* na tela de Contatos: você sobe um
  arquivo CSV — o que qualquer Excel ou Google Planilhas exporta — e ele entra com nome,
  telefone, e-mail, CPF, aniversário e etiquetas. Os títulos das colunas podem estar em
  português (`nome`, `telefone`, `celular`, `aniversário`, `etiquetas`), e o separador pode
  ser vírgula ou ponto-e-vírgula, que é o que o Excel em português usa. Cada linha tem
  desfecho próprio na tela: importada, já existia, ou recusada com o motivo escrito — uma
  linha errada não derruba a planilha inteira. Até 500 linhas por vez. Arquivo `.xlsx` é
  recusado com a instrução de exportar como CSV, em vez de importar pela metade.
- **De qual anúncio o contato veio.** Quando alguém chega pelo botão "Enviar mensagem" de um
  anúncio do Facebook ou do Instagram, o CRM guarda a campanha e o anúncio na ficha do
  contato, e o negócio nasce etiquetado como vindo de anúncio. É gravado no primeiro contato e
  nunca reescrito depois — o primeiro toque é o que conta. Compartilhar um post normal, sem
  impulsão, não é confundido com anúncio pago. Anúncios do Google ainda não são identificados.
- **O atendimento automático volta a funcionar no domingo.** Até agora a IA ficava calada o
  domingo inteiro, e quem escrevia no domingo só era respondido na segunda-feira. A regra
  existia para reduzir risco de bloqueio, mas o que protege disso é o ritmo de envio, não o
  dia da semana — o custo caía sobre o seu cliente, à toa. Agora o domingo é liberado por
  padrão. A janela da noite continua valendo (nada sai entre 22h e 7h) e, se você faz
  prospecção ativa e prefere não incomodar no fim de semana, dá para desligar o domingo em
  Conexões › **Proteção de envio**, número por número — a chave se chama "Enviar aos
  domingos".
- **O limite de gasto com IA passa a valer de verdade — e nasce desligado.** Até agora a tela
  de Uso de IA › Orçamento deixava você escrever um limite mensal, mas quem barrava a chamada
  olhava para outro lugar: nenhuma instalação estava protegida, e a tela dizia que estava.
  Agora o número que você digita é o número que decide. Para que ligar isso não corte o
  atendimento de ninguém por engano, a proteção **começa desligada em todo mundo** e só liga
  em três passos, na tela: *Só acompanhar* → *Me avisar* → *Parar a IA no limite*. Não dá para
  pular direto para a parada, e quando você a arma ela **só começa a valer 72 horas depois**
  (dá para renunciar a essa espera marcando a caixa). **Você não precisa fazer nada** — quem
  não abrir essa tela continua exatamente como está hoje.
- **Quando o limite para a IA, ninguém fica sem resposta.** As conversas que estavam sendo
  atendidas vão para a fila de atendimento humano, com um aviso na Central de avisos
  explicando o que aconteceu. Cada uma volta ao automático pelo botão "Devolver ao automático"
  no cabeçalho da conversa. Aumentar o limite evita paradas novas, mas não devolve sozinho as
  conversas que já pararam. E, antes de qualquer parada, um aviso na Central de avisos aparece
  quando o gasto passa do ponto que você escolheu — ele se apaga sozinho quando o gasto volta
  para baixo do limite ou o mês vira.
- **O banco de dados passou a se limpar sozinho, todo dia.** Três arquivos internos cresciam
  para sempre e nunca eram podados: o arquivo bruto de tudo o que o WhatsApp envia, a fila de
  tarefas da IA e o registro de auditoria. Numa instalação real, o arquivo do WhatsApp sozinho
  era **86% do banco inteiro** — 468 MB de um total de 545 MB, contra menos de 10 MB de
  mensagens, contatos e leads somados. E o plano gratuito do Supabase acaba em 500 MB, que é
  onde vive a maior parte de quem instala. Agora, a cada dia: o conteúdo pesado dos eventos do
  WhatsApp é esvaziado depois de 7 dias e a linha some depois de 90 (o resumo continua lá,
  para investigar problema antigo); a fila de tarefas já concluídas é apagada depois de 90
  dias; e a auditoria segue a validade definida no arquivo de configuração da sua instalação,
  com 5 anos de padrão e um piso de 90 dias que não dá para furar. Nada que ainda tem dono é
  tocado: tarefa esperando, tarefa rodando agora e tarefa que falhou e virou aviso na Central
  de avisos ficam onde estão. **Você não precisa configurar nada** — já vem ligado com esses
  valores.
- **O agente de atualização passa a fixar sozinho a versão que ficou solta**, em até 5
  minutos, sem você fazer nada — ele grava a versão que já está rodando. O que ele **nunca**
  faz é mexer numa configuração que você escreveu à mão: se você escolheu acompanhar um canal
  de propósito, ele respeita e só avisa.

  Se você veio da 1.3.0 e rodou o `update.sh` uma vez só, é ele que termina o serviço a partir
  desta versão — a instrução de "rodar duas vezes" deixa de ser necessária daqui em diante.
- **Da lista de Contatos direto para a conversa.** Na lista de Contatos e na ficha de cada
  pessoa há agora um botão que leva direto para a conversa dela no Inbox, sem precisar
  procurá-la na lista de conversas.
- **Dá para instalar numa VPS que já tem painel (CloudPanel e similares).** Antes, o
  instalador tentava subir o próprio servidor web nas portas 80 e 443, que já estavam
  ocupadas pelo painel, e a instalação parava ali. Agora existe um passo a passo oficial para
  esse caso, na documentação do projeto, em `docs/runbooks/cloudpanel.md` — contribuição de um
  usuário da comunidade.
- **Quem usa a OpenRouter parou de ter o próprio consumo creditado ao site de outra pessoa.**
  Uma versão anterior levava, fixo dentro do sistema, o endereço de um site de terceiro — e o
  consumo de todo mundo ficava atribuído a um lugar que não é seu. Isso saiu. Se você quiser
  aparecer com o seu próprio nome no painel da OpenRouter, há dois campos no arquivo de
  configuração da instalação (`OPENROUTER_APP_URL` e `OPENROUTER_APP_TITLE`), os dois
  opcionais e vazios por padrão: deixando em branco, nada é enviado junto com as chamadas.

### Corrigido

- **Seis causas diferentes deixavam uma IA publicada muda — e nenhuma aparecia como erro.** Medidas
  uma a uma num servidor real, com o dono dizendo "a IA não responde": em todas, a tela dizia "IA
  atendendo" e a mensagem não chegava.
- **Número de WhatsApp recém-conectado: a IA não respondia a ninguém.** Todo número novo entra com
  uma trava de segurança nos primeiros dias, para não ser banido — e a trava segurava também as
  RESPOSTAS a quem escrevia para você. O cliente mandava "Oi" e passavam horas. Agora ela segura só
  o que o sistema começa sozinho; responder quem escreveu nunca é retido, e as conversas paradas por
  essa causa voltam à fila sozinhas.
- **Uma regra de distribuição vazia sequestrava o atendimento inteiro.** Dá para ligar uma regra em
  dois cliques e não colocar ninguém nela — e aí toda conversa ia para um atendente genérico, sem as
  suas instruções, morrendo em silêncio enquanto o agente certo esperava do outro lado. Agora isso
  não tira a conversa de quem já atendia.
- **Quem escrevia depois das 22h nunca era respondido — nem no dia seguinte.** Fora da faixa em que
  o sistema pode enviar (7h às 22h), a resposta era perdida: o atendimento era dado como concluído e
  nada saía. Agora ela é adiada e entregue quando o horário abre. No mesmo caminho, o **horário de
  funcionamento que você configurava não era lido por ninguém** (medido: 8h às 18h, de segunda a
  sexta, com o agente respondendo às 21:55 de uma terça), e a **retomada de quem sumiu morria em 25
  minutos**, dando o contato como perdido antes das 23h. Agora a espera aguenta a noite inteira e a
  mensagem sai pela manhã.
- **A tela do agente anunciava uma coisa e o motor rodava outra.** O cartão mostrava a inteligência
  escolhida no dia da criação, não a publicada; a mesma tela dizia "Publicado" e "Rascunho" ao mesmo
  tempo, e a resposta tranquilizadora era a errada; e **arquivar um agente antigo não arquivava
  nada** — ele seguia recebendo conversas. Agora as telas mostram quem realmente atende.
- **O que você configurava no agente não chegava ao atendimento.** "Abri o agente e o prompt sumiu"
  era comum: um rascunho antigo vencia a versão publicada, e a tela deixava publicar texto vazio por
  cima do texto bom. O editor **cortava o fim das instruções coladas, sem avisar** — um agente
  atendeu clientes de verdade com as instruções cortadas no meio de uma frase. O **tamanho de
  histórico que você escolhia não valia** (a tela oferecia até 8.000 e o motor usava 1.000), e
  **nada limitava mensagens seguidas**: o funcionário disparava até 8 sem o cliente responder. Agora
  vale o que você configurou, e há um teto por atendimento (3 por padrão).
- **Quem instalou escolhendo a OpenRouter tinha um funcionário que morria em toda mensagem.** Ela é
  a primeira opção do instalador e estava quebrada em quatro pontos: a chave sumia; o agente do
  primeiro acesso nascia pedindo uma chave da Anthropic que você nunca teve; o botão de testar
  recusava justamente o provedor em uso; e o seletor de inteligência abria em branco, trocando o seu
  provedor no primeiro salvamento. Junto, **"sem saldo" aparecia como erro sem nome nem conserto** —
  a chave estava sem crédito e o dono caçou defeito por horas no sistema para um problema de fatura.
  Agora a tela nomeia falta de saldo ou de limite, e quando falta chave ou modelo o agente fica em
  **rascunho honesto** em vez de nascer com selo de "Publicado" e ficar mudo.
- **"Tem como parar a dor?" bloqueava o paciente para sempre — e quem respondia "BAJA" em espanhol
  continuava recebendo.** A regra que reconhece pedido de sair da lista caçava a palavra em qualquer
  posição da frase. Medido numa clínica em uso real: "tem como parar a dor?" e "posso sair antes das
  15h?" bloqueavam o contato, que sumia sem ninguém saber — e o mesmo erro deixava passar "não quero
  mais receber", que é pedido claro. Do outro lado, os modelos em espanhol terminam com "Respondé
  BAJA para no recibir más" e o CRM só entendia português e inglês: o caminho mais curto para uma
  denúncia de spam. Agora só bloqueia a palavra sozinha ou o pedido inequívoco, e `baja`, `salir` e
  `no quiero recibir` descadastram.
- **Tropeços do primeiro acesso.** O aceite de termos era obrigatório e apontava para duas páginas
  que não existiam; elas agora existem e nomeiam **quem instalou** como responsável pelos dados. O
  sistema chamava sua empresa de "Minha Empresa" até você recarregar a página. E a tela do WhatsApp
  mandava escanear "o código abaixo" quando **não havia código nenhum**, ou dizia "Preparando o
  código…" para sempre; agora o código aparece e cada situação responde "e agora?", com botão de
  tentar de novo.
- **A caixa de conversas contava história errada.** O contador de pendentes só subia — responder não
  abaixava nada — e uma conversa com **uma** mensagem nova podia mostrar 6. Agora responder zera,
  abrir marca como lida, e os contadores errados são recalculados na atualização. A coluna *Última
  atividade* dos Contatos ficava parada, e mensagens novas só apareciam recarregando a página —
  agora a tela se reconecta sozinha e recupera o que entrou nesse meio-tempo.
- **A conexão do WhatsApp não voltava sozinha depois de um reinício.** Reiniciar o servidor ou uma
  falta de memória deixava o número parado — nada entrava, nada saía — até alguém abrir Conexões e
  clicar em *Reconectar*, às vezes só no dia seguinte. Agora o sistema religa sozinho o número que
  apenas parou — mas não quando o WhatsApp recusou a conta nem quando o QR Code espera alguém com o
  celular na mão, porque aí insistir piora.
- **O WhatsApp ficou três dias fora do ar dizendo apenas "Não foi possível verificar a conexão".**
  Quando o WhatsApp recusa a credencial, nada entra e nada sai — mas o aviso era a mesma frase
  morna, em amarelo, de uma oscilação de rede. Foram três dias sem uma única mensagem, e o dono só
  descobriu ao tentar conectar um número novo. Agora credencial recusada abre aviso próprio, em
  vermelho, que diz o que fazer — e avisa que escanear o QR Code de novo **não** resolve. A causa
  daqueles três dias também foi consertada: **duas cópias da pasta de instalação na mesma máquina**
  trocavam as credenciais uma da outra; agora a atualização automática percebe isso e para antes de
  estragar. E os **avisos nomeavam o número errado** — o telefone era gravado no primeiro pareamento
  e nunca mais corrigido —, mandando o dono pegar o celular errado.
- **Seu número podia aparecer como conectado enquanto não entregava mais nada.** No caminho oficial
  do WhatsApp, bastava desconectar o aparelho do outro lado: o CRM seguia dizendo "conectado" e o
  atendimento morria calado. Agora a conferência pergunta se dá para enviar por aquele número AGORA
  — e "não consegui verificar" segue sendo tratado como não sei, nunca como queda.
- **O sistema parado gastava mais cota de banco de dados do que o plano gratuito permite.** Uma
  instalação sem nenhum contato e nenhuma conversa consumia **8,09 GB por mês contra uma cota de 5
  GB**, só porque o processo que faz a IA atender perguntava à fila quatro vezes por segundo se
  havia serviço. Agora ele pergunta quando falta pouco para a próxima tarefa vencer e dorme até lá,
  sem deixar o atendimento mais lento. No mesmo esforço: o WhatsApp parou de mandar avisos que o CRM
  já jogava fora, e as tarefas automáticas deixaram de registrar na auditoria quando não fizeram
  nada — num servidor real, **95% da auditoria** era rotina vazia, enterrando o que importa.
- **A versão publicada subia e morria em seguida, num ciclo sem fim.** Faltavam peças dentro do
  pacote pronto e o sistema não mostrava uma única tela — enquanto o painel do servidor dizia que
  estava tudo de pé, porque só conferia se ele atendia o telefone, não se havia alguém do outro
  lado. Agora cada versão é ligada e testada antes de ser publicada.
- **A atualização do banco podia falhar em silêncio e você nunca saber.** Partes de uma mudança não
  chegavam ao seu servidor, o erro era tratado como inofensivo e a tela dizia "atualização
  concluída". Agora, se falhar, você fica sabendo. O instalador também **acusava a sua chave quando
  o problema era a internet**, prendendo você num laço do qual não se saía digitando certo. E **quem
  tem Supabase próprio travava na primeira instalação**, tendo que editar arquivo à mão: agora
  existe um segundo endereço, **opcional**, só para a estrutura do banco — quem não preencher
  continua exatamente como está hoje.
- **Uma leva de correções que você não vai notar — e esse é o ponto.** Uma mensagem preparada de
  propósito podia congelar o sistema inteiro por segundos; agora é recusada na entrada. Falhas de
  segurança em programas de terceiros foram fechadas, e um diagnóstico interno que imprimia a chave
  do seu WhatsApp em texto puro agora mostra só um pedaço. Aviso do WhatsApp fora do formato
  esperado era descartado em silêncio, com a mensagem se perdendo enquanto o WhatsApp achava que
  tinha entregue. Telas apertadas ganharam espaço: a barra lateral não cobre mais a lista de
  conversas, no celular a lista e a conversa não brigam pelo mesmo pedaço de tela, e textos cortados
  sem jeito de ler o resto — eventos do contato, erros de integração, dados de LGPD — abrem por
  inteiro. PDFs da base de conhecimento perdiam os parágrafos e agora chegam como no original. E o
  logo, que demorava meio minuto para aparecer e **aparecia quebrado em toda instalação em Docker**,
  aparece na hora e no lugar.
- **⚠️ Requer atenção — o valor do orçamento de IA sempre foi em DÓLAR, e a tela dizia real.** Quem
  lia "R$ 50,00" tinha, na verdade, um limite de **US$ 50,00** — cerca de cinco vezes maior do que
  imaginava. Nada mudou no seu gasto nem no seu limite: mudou o que a tela confessa. O rótulo agora
  diz US$ nas telas de Uso de IA, Execuções, Evolução e nos painéis de administração. **Confira o
  número antes de ligar a parada automática**: se você escolheu "50" pensando em reais, o que está
  armado é cinco vezes isso.
- **O gasto exibido era o acumulado desde a instalação, não o do mês.** O contador nunca zerava, e
  com alguns meses de uso a tela comparava meses de gasto contra um limite mensal. Agora o número é
  o do mês corrente, e é o mesmo que decide se a IA para. Junto: o seletor "Ação ao atingir 100%"
  oferecia "Pausar" e "Desabilitar" sem que nada os distinguisse, e a escolha não tinha efeito
  nenhum — saiu da tela (quem quiser que a IA pare no limite usa "Parar a IA no limite"). E o alerta
  de "limite atingido" ficava aceso depois de o mês virar ou de você aumentar o limite; agora se
  apaga sozinho.

## [1.3.0] — 2026-08-13

Esta versão mexe em como o sistema **chega e se atualiza** no seu servidor. Em uso, três
coisas mudam para melhor: a instalação deixa de ter uma etapa que podia falhar por falta de
memória no meio (o servidor não compila mais nada — tudo vem pronto), fica bem mais rápida, e
o agente de IA passa a receber as correções de cada versão. A recomendação de servidor
**continua exatamente a mesma**: o que consome memória é operar o sistema no dia a dia — 7
serviços e cerca de 150 MB por número de WhatsApp conectado —, e isso não mudou nem um pouco.

### Corrigido

- **O agente de IA nunca recebia atualização.** O worker — o processo que faz o agente
  atender 24 horas por dia — era compilado dentro do seu servidor no dia da instalação, e
  nenhuma atualização o reconstruía. Na prática: você atualizava o CRM, o site mudava, e o
  agente continuava rodando exatamente o código do dia em que você instalou, para sempre.
  Correções e melhorias do agente não chegavam. Agora ele é uma imagem pronta, publicada
  junto com o resto, e o `update.sh` a traz como traz o app.
- **Duas instalações "na mesma versão" rodavam código diferente.** Uma instalação nova ficava
  apontada para o canal `latest`, que — apesar do nome — acompanha o desenvolvimento em
  andamento, não a última versão lançada. Quem instalou em semanas diferentes tinha software
  diferente, e não havia como dizer qual. Agora o instalador grava o **número da versão**
  (ex.: `1.2.1`), e é essa versão que fica no seu servidor até você decidir atualizar.
- **O CRM podia não subir por causa de um serviço externo fora do ar.** A configuração pedia
  ao Docker que verificasse o registro de imagens a cada subida; se ele não respondesse, o
  contêiner não subia — mesmo com a imagem já baixada no seu disco. Agora que o seu servidor
  fica numa versão fixa, essa verificação deixa de ser feita **na sua instalação** (quem
  acompanha um canal móvel continua com ela, que é onde ela serve para alguma coisa).
- **O agendador de tarefas dependia da internet para voltar.** A cada reinício ele baixava
  dois programas antes de começar. Sem internet no momento do reboot — justo quando a máquina
  está se recuperando de alguma coisa —, as tarefas automáticas não voltavam. Agora já vêm
  dentro da imagem.
- **A versão mostrada em `/api/v1/health` era sempre `0.1.0`**, em qualquer instalação. Agora
  é a versão de verdade.
- O WhatsApp (WAHA) e o serviço de limites deixaram de acompanhar automaticamente qualquer
  versão nova publicada por terceiros. Passam a mudar só quando nós testamos e lançamos.

### ⚠️ Requer atenção

**Se o seu servidor foi instalado antes desta versão, rode o `update.sh` DUAS vezes.**

> **As duas execuções são necessárias nesta versão.** O agente que corrige isso sozinho entrou
> **depois** da 1.3.0 (está em *Não lançado*) — se você está atualizando para a 1.3.0, ele não
> existe no que você vai instalar. Esta nota já disse o contrário, e a frase teria feito você
> esperar cinco minutos por algo que nunca ia acontecer.
Medido em ensaio numa VPS: a primeira execução traz o agente novo, mas deixa a versão dele
"solta" — acompanhando o canal em vez de ficar fixa, como o resto do sistema. Isso faria o
agente saltar sozinho para a versão seguinte num reinício futuro, enquanto o resto do
servidor continuaria onde está. A segunda execução fixa tudo na mesma versão.

Para saber em que pé você está, sem mexer em nada:

```bash
curl -fsSL https://raw.githubusercontent.com/melgarafael/DeskcommCRM/main/hostgator-setup-kit/diagnostico.sh | bash
```

Ele só lê e explica — não escreve, não reinicia, não atualiza. Se disser que está afetada,
o passo a passo (com como voltar atrás) está em `docs/runbooks/remediar-worker-congelado.md`.

Fora isso, nada exige ação sua. Um `.env` antigo continua funcionando: as configurações
novas têm valor padrão e o próprio `update.sh` as acrescenta.

## [1.2.1] — 2026-08-12

**Versão de segurança. Se você roda o Elev CRM numa VPS, atualize.**

Um usuário da comunidade auditou o código e mandou um relatório. Parte do que ele apontou já
tinha sido corrigida nas versões seguintes à que ele analisou — mas **seis** problemas estavam
de pé, e um deles deixava dados de uma empresa visíveis para outra. Todos foram corrigidos,
cada um com um teste automático que impede o problema de voltar.

### Corrigido

- **Uma empresa conseguia ler a base de conhecimento de outra, e escrever no histórico dela.**
  Duas funções internas aceitavam o identificador da empresa como se fosse confiável, sem
  conferir se quem pediu era mesmo de lá. O isolamento entre empresas estava de pé em todo o
  resto — o furo era só nessas duas portas, e elas agora conferem.
- **Quem tinha permissão de apenas visualizar conseguia mudar configurações importantes.** Um
  usuário "visualizador" podia reescrever as instruções do agente de IA (o texto que ele fala
  com o seu cliente), desligar o canal de WhatsApp, mexer no limite de gastos e apagar a chave
  do provedor de IA — bastava falar direto com o banco de dados, sem passar pelas telas. Agora
  essas mudanças exigem administrador, como as telas já exigiam.
- **A verificação em duas etapas do administrador valia só na tela.** Quem tinha a senha de um
  administrador, mas não o segundo fator, ficava barrado na interface e mesmo assim alcançava
  as funções sensíveis por fora dela — criar chave de API, convidar gente para a equipe, pedir
  exportação de dados. Agora o servidor confere o segundo fator em todas elas.
- **Link de login podia levar para um site estranho.** Um endereço preparado por terceiros
  fazia você digitar a senha no site certo e, logo depois de entrar, ser jogado para outro
  lugar — o momento em que se confia mais na próxima tela.
- **Envio de arquivo na conversa não conferia permissão.** Era a única ação de escrita da
  conversa sem essa checagem; um usuário "visualizador" podia enviar arquivos de até 50 MB.
- **Automação de webhook podia alcançar a rede interna do servidor.** A checagem olhava só o
  texto do endereço; um domínio preparado para apontar "para dentro" passava, e alcançava
  serviços internos e a área de credenciais do provedor de nuvem. Agora o endereço é resolvido
  de verdade antes de qualquer envio.

### ⚠️ Requer atenção

- **Administradores vão precisar entrar de novo, com o código do aplicativo.** Se você já tem a
  verificação em duas etapas cadastrada e está com a sessão aberta, as ações de administrador
  passam a pedir o segundo fator. Sair e entrar novamente resolve. Quem ainda **não** cadastrou
  o segundo fator não é afetado e continua conseguindo cadastrá-lo normalmente.
- **Usuários "visualizador" e "gerente" perdem a escrita em configuração de IA e canais.** Se
  alguém do seu time mexia nessas telas sem ser administrador, promova a pessoa a
  administrador antes de atualizar — ou ela vai encontrar as ações bloqueadas.
- **Nenhuma ação manual no banco é necessária.** O `update.sh` aplica tudo sozinho.

## [1.2.0] — 2026-08-11

A maior versão até aqui: **126 novidades e 205 correções** desde a 1.1.0 (contadas por commit).
Dois temas.

O primeiro é o **agente de IA deixar de ser um respondedor e virar parte da operação**: ele
ganha papéis separados, capacidades declaradas, um follow-up que não deixa conversa morrer no
silêncio, e um painel onde você escolhe qual inteligência atende cada parte do sistema.

O segundo é o **sistema parar de mentir quando algo dá errado**: falha de IA deixa rastro em
vez de sumir, botão que não controlava nada foi ligado (ou removido), e erro de rede diz onde
mexer em vez de mandar reiniciar o que nunca caiu.

### Adicionado

**O agente ganha papéis**

- **Três papéis em vez de um** — Conversador, Operador e Segurança. Quem fala não é quem
  executa, e o disparo de ação passou a ser imposto pelo sistema, não decidido pelo modelo.
  Efeito medido: a taxa de resposta em que dado interno vazava para o cliente (URL de sistema,
  UUID, jargão de CRM) caiu de **3 em 10 turnos para 1 em 10** — mesmos cenários, ferramentas
  executadas contra dados reais, controle calibrado contra a linha de base.
- **O agente publicado tem lugar próprio**, entre atendente e gerente: assume o lead, devolve
  para uma pessoa quando precisa, e a volta aparece na linha do tempo em vez de sumir.
- **Capacidades declaradas.** Você escolhe o que ele pode fazer, vê quantas vezes usou cada
  uma, e ele avisa quando falta uma capacidade em vez de falhar calado.
- **Roteador de intenção por número** — um WhatsApp só passa a atender vários assuntos — agora
  com escolha do modelo (e do provedor) que identifica a intenção.

**Follow-up: nenhuma conversa morre no silêncio**

- **O follow-up nasce sozinho** quando o negócio entra numa etapa do funil, ou quando o agente
  abre um caso pedindo ajuda — e morre quando o caso fecha.
- **Ramos nomeados no canvas:** cada regra é uma bolinha com nome, e publicar exige cobertura
  por ramo, dizendo qual ramo ficou descoberto.
- **Pausar, retomar, adiar e pular** um follow-up sem matá-lo.
- **Tempo adaptativo** — a IA escolhe o intervalo e a tela mostra qual foi, e se bateu no seu
  limite.
- **Dossiê do follow-up:** o que já foi tentado, com o que o motor realmente fez.
- O painel inteiro fala **português** — UUID saiu da tela.

**Escolher a sua IA**

- **Painel de Provedores** (Agente de IA → Provedores): a tela onde se vê e se escolhe qual
  inteligência atende **cada uma das 23 partes do sistema** que usam IA — conversar, classificar
  sentimento, indexar conhecimento, ouvir áudio. Antes disso a escolha existia só no `.env`.
- **OpenRouter completa** — uma chave só, com catálogo que se atualiza sozinho contra a origem
  (cerca de 400 modelos na sincronização de referência; o número acompanha o que eles publicam).
- **O instalador pergunta qual IA vai atender** (OpenRouter, Anthropic ou OpenAI) e valida a
  chave na hora, em vez de assumir uma e falhar semanas depois.
- **Catálogo de modelos atualizado** nos provedores — quem instala não escolhe mais entre
  modelos de duas gerações atrás, pagando mais caro por pior.

**Ver o que a IA fez**

- **Tela de Execuções** (Agente de IA → Execuções): o que a IA fez e, quando falhou, o que
  aconteceu e o que fazer a respeito.
- **Falha de IA deixa rastro.** Antes, um erro no meio do caminho sumia — o log mentia por
  omissão e a operação não tinha como saber que algo não rodou.

**A conversa vira CRM sozinha**

- **A conversa vira lead** sem alguém transcrever nada à mão.
- **A IA propõe o dado que o cliente disse** — telefone, e-mail, nome — e **não grava nada**:
  o dado espera numa fila até uma pessoa confirmar na tela.
- **Demandas viram entidade de primeira classe:** nascem no ponto de entrada, aparecem no painel
  de quem atende, e o Radar mostra as que estão **sem próximo passo** — o que corre risco de
  morrer sem resposta.
- **Escopo de funil do agente:** você marca em quais funis ele mexe, e ele só escreve nesses.

**Medir a operação**

- **Índice de Atrito** (Desempenho) — o sistema passa a medir o próprio propósito.
- **Abandono, repergunta e espera calada** — as perdas de que ninguém reclama, agora contadas.

**Atendimento**

- **Fila de leads por atendente, com rodízio.** A distribuição deixa de ser combinada por fora
  e vira porta na tela.
- **Colar imagem no composer com Ctrl+V.**
- **Declarar desde quando o número é usado** e poder pular o aquecimento — um número antigo
  não precisa ser tratado como recém-nascido.
- **Aviso de mensagem presa.** Uma tarefa automática detecta mensagem que ficou "enviando" e
  abre um aviso na Central, em vez de deixar o cliente sem resposta em silêncio.

### Corrigido

- **Duas partes do sistema respondiam à mesma mensagem do cliente.** Agora há um dono só.
- **"O WhatsApp está fora do ar" quando o serviço estava de pé.** Toda falha de rede caía na
  mesma frase, mandando reiniciar um container que nunca havia caído. Agora a mensagem
  distingue endereço errado de serviço parado e diz onde mexer.
- **Escolher OpenRouter ou OpenAI no instalador tornava a instalação impossível** — e, num
  segundo defeito, a escolha era decorativa: aceita na pergunta e ignorada depois.
- **O instalador perdia a chave que você tinha configurado à mão** no `.env`, e a segunda
  execução desfazia a entrevista já respondida.
- **O papel Operador escrevia no CRM depois de o humano assumir a conversa** — era o único
  turno sem a guarda.
- **A telemetria da IA voltou a dizer a verdade** (5 defeitos de uma unificação anterior), e a
  troca de modelo voltou a ser auditada — o registro era engolido em silêncio.
- **Duas mutações perdiam a auditoria caladas** por chave natural gravada em coluna `uuid`.
- **A aba "Minhas" mostrava tudo que o atendente já tinha fechado.**
- **O filtro por tag da tela não filtrava** — a rota ignorava o parâmetro.
- **O menu passava da dobra em telas de 900px** depois que as telas novas entraram.
- **O roteador recusava um número que existia**, com a mensagem "não encontrado nesta
  organização", quando na verdade a consulta é que havia falhado.
- **A tela de funis misturava organizações** do mesmo usuário.
- **Excluir um canal** apagava o roteador junto, sem avisar, e deixava a Meta ainda entregando
  mensagens. Reconectar dizia "conectado" com a linha ainda arquivada.
- **Erro ao publicar o agente no onboarding criava um agente novo a cada clique.**
- **O custo de IA sem agente dono sumia da auditoria** — as telas de consumo mostravam zero
  numa instalação com tráfego real e provedor pago.
- **Mover um lead pelo assistente** deixou de pular o que mover pela mão aciona.
- **Telefone descoberto depois estourava a restrição de unicidade** e a mensagem do cliente
  sumia.
- **O `update.sh` inventava gasto de IA** e podia pausar o agente de quem estava atualizando.
- **Uma migration anterior apagou três tipos de aviso da Central** — corrigido, e agora há um
  gate que compara.

### Segurança

- **8 de 25 funções internas do banco estavam executáveis pela chave pública** que vai para o
  navegador, incluindo uma que escreve recebendo a organização por parâmetro, sem checar se
  você pertence a ela. Todas fechadas, com uma varredura que reprova a próxima.
- **Desligar uma camada de proteção do agente era escrita de qualquer membro** da organização —
  agora exige papel de gestão.
- **Expressão regular vulnerável a ReDoS** na leitura do telefone dentro da conversa.
- **O limitador de requisições vazava uma chave por janela** em memória.
- **O Sentry da comunidade recebia sessão além de erro** — agora recebe só o relatório de erro,
  como o README sempre descreveu.

**⚠️ Requer atenção**

Esta versão traz **51 mudanças de banco** (migrations 0087 a 0148). O `update.sh` aplica tudo
sozinho e **faz backup antes** — você não precisa rodar nada à mão. Se a sua instalação está há
muito tempo sem atualizar, é normal a etapa do banco demorar mais e imprimir vários avisos de
"já existe": eles são esperados, e o script só destaca o que não for.

Se você instalou entre 30/07 e hoje, seu servidor já roda este código (a instalação acompanha a
`main`) — esta tag existe para que a atualização pela tela e o `update.sh` voltem a ter um alvo
publicado para comparar.

## [1.1.0] — 2026-07-30

### Adicionado

- **Atualização pela própria tela.** O dono da instalação vê a versão instalada no rodapé do menu
  e, quando há versão nova, atualiza com um clique — sem abrir terminal. A tela mostra o que muda,
  avisa quanto tempo o sistema fica fora do ar e faz uma cópia de segurança antes.

### Alterado

- **A atualização passa a instalar a última versão publicada, não o topo do código em
  desenvolvimento.** O `update.sh` recusa instalar uma versão anterior à que já está no servidor
  (voltar no tempo continua possível com `--force`) e grava a imagem escolhida no `.env` — assim um
  `docker compose up -d` rodado depois não traz o app de volta para a `latest`.

**⚠️ Requer atenção**

Quem já tem o CRM instalado precisa rodar `bash hostgator-setup-kit/update.sh` **duas vezes** pelo
terminal para ativar o botão. Não é engano: a primeira execução ainda é a do programa antigo, que
baixa o novo mas não sabe ligar o agente da tela; a segunda já roda o programa atualizado e liga.
Depois disso, nunca mais é preciso o terminal.

## [1.0.0] — 2026-07-27

Primeira versão marcada do Elev CRM. O projeto vinha sendo desenvolvido publicamente desde abril de 2026 sem tags; esta release estabelece o ponto a partir do qual toda mudança passa a ser versionada e descrita — porque quem hospeda o próprio sistema precisa saber o que muda antes de atualizar.

### Plataforma

- Multi-tenancy com RLS em toda tabela tenant-aware, resolvida por `fn_user_org_ids()`.
- RBAC de 4 papéis (`viewer` < `agent` < `manager` < `admin`), aplicado no servidor.
- Autenticação via Supabase Auth com MFA TOTP obrigatório para administradores.
- Log de auditoria append-only com retenção de 5 anos.
- Onboarding de organização e ciclo completo de convite de membros.

### Atendimento WhatsApp

- Inbox de 3 painéis em tempo real, com múltiplos números via WAHA.
- Mídia servida por Storage com URLs assinadas; transcrição de áudio.
- Proteção anti-banimento: ritmo com variação, teto por número, janela de horário, aquecimento gradual e variação de texto.
- Detecção de pedido de descadastro (STOP) no inbound, com bloqueio automático.

### CRM

- Funil kanban com indexação fracionária de posição.
- Vocabulário configurável por funil — o mesmo núcleo atende e-commerce, clínica, imobiliária, infoproduto e serviços.
- Customer 360, contatos, etiquetas e linha do tempo unificada.
- Integração com Nuvemshop para a vertical de e-commerce.

### Agentes de IA

- Agentes com RAG por organização (pgvector), análise de sentimento e controle de orçamento por organização.
- IA como responsável de primeira classe, sujeita às mesmas regras de governança de um humano.
- Handoff IA→humano auditado, entregando resumo contextual (não a conversa crua).
- Cadeia de 7 verificações antes de cada envio, em ordem fixa: descadastro, LGPD, anti-banimento, variação de texto, promessa determinística, promessa semântica e disclosure. Cada avaliação vira registro durável e auditável — inclusive as que barram o envio.
- Servidor MCP interno.

### Governança de atendimento

- Atribuição e transferência auditadas, fila com posição e roteamento automático.
- Escopo de visualização por papel, aplicado via RLS.
- Métricas por atendente.

### Automação

- Fontes de captação: endpoint público por organização que recebe leads de landing pages, formulários e ferramentas externas.
- Regras QUANDO/SE/ENTÃO, que nascem pausadas até revisão.
- Webhooks de saída com proteção contra SSRF.
- Nenhum trigger de banco faz HTTP: eventos vão para `event_log` e são drenados por rota agendada.

### LGPD

- Exportação e anonimização em cascata via workers, com anonimização preferida sobre exclusão.
- Consentimento auditado.

### Self-host

- `hostgator-setup-kit`: instalação completa (app + WAHA + banco) com um comando.
- `baseline.sql` idempotente e auto-curativo — atualização não quebra clone com dados legados.
- 8 scripts de operação: `install`, `update`, `backup`, `restore`, `reset-password`, `reset-mfa`, `healthcheck` e o assistente de instalação em IA.
- Imagem publicada em `ghcr.io/melgarafael/elevcrm` — a VPS não compila nada.

### Qualidade

- CI com dois portões obrigatórios: `verify` (typecheck, lint, testes unitários) e `invariants`.
- O portão `invariants` sobe um Postgres limpo, aplica o `baseline.sql` em modo install e update, e roda **364 testes de invariante** em 56 arquivos — incluindo o teste de isolamento entre organizações, que prova que um usuário de uma organização não enxerga nenhuma linha de outra.
- Suíte end-to-end em Playwright dirigindo o frontend.

### ⚠️ Requer atenção

- **Node 22 é obrigatório para desenvolvimento.** A suíte de invariantes instancia o cliente do Supabase, que exige o `WebSocket` global — nativo apenas a partir do Node 22. Isso não afeta quem apenas hospeda: a VPS roda a imagem pronta.

[Não lançado]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.39.1...HEAD
[1.39.1]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.39.0...v1.39.1
[1.39.0]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.38.2...v1.39.0
[1.38.2]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.38.1...v1.38.2
[1.38.1]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.38.0...v1.38.1
[1.38.0]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.37.0...v1.38.0
[1.37.0]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.36.1...v1.37.0
[1.36.1]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.36.0...v1.36.1
[1.36.0]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.35.0...v1.36.0
[1.35.0]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.34.9...v1.35.0
[1.34.9]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.34.8...v1.34.9
[1.34.8]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.34.7...v1.34.8
[1.34.7]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.34.6...v1.34.7
[1.34.6]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.34.5...v1.34.6
[1.34.5]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.34.4...v1.34.5
[1.34.4]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.34.3...v1.34.4
[1.34.3]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.34.2...v1.34.3
[1.34.2]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.34.1...v1.34.2
[1.34.1]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.34.0...v1.34.1
[1.34.0]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.33.0...v1.34.0
[1.33.0]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.32.0...v1.33.0
[1.32.0]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.31.0...v1.32.0
[1.31.0]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.30.0...v1.31.0
[1.30.0]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.29.0...v1.30.0
[1.29.0]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.28.0...v1.29.0
[1.28.0]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.27.1...v1.28.0
[1.27.1]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.27.0...v1.27.1
[1.27.0]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.26.0...v1.27.0
[1.26.0]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.25.1...v1.26.0
[1.25.1]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.25.0...v1.25.1
[1.25.0]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.24.2...v1.25.0
[1.24.2]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.24.1...v1.24.2
[1.24.1]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.24.0...v1.24.1
[1.24.0]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.23.0...v1.24.0
[1.23.0]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.22.0...v1.23.0
[1.22.0]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.21.0...v1.22.0
[1.21.0]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.20.0...v1.21.0
[1.20.0]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.19.0...v1.20.0
[1.19.0]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.18.0...v1.19.0
[1.18.0]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.17.0...v1.18.0
[1.17.0]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.16.0...v1.17.0
[1.16.0]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.15.0...v1.16.0
[1.15.0]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.14.0...v1.15.0
[1.14.0]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.13.0...v1.14.0
[1.13.0]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.12.0...v1.13.0
[1.12.0]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.11.1...v1.12.0
[1.11.1]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.11.0...v1.11.1
[1.11.0]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.10.2...v1.11.0
[1.10.2]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.10.1...v1.10.2
[1.10.1]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.10.0...v1.10.1
[1.10.0]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.9.1...v1.10.0
[1.9.1]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.9.0...v1.9.1
[1.9.0]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.8.0...v1.9.0
[1.8.0]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.7.0...v1.8.0
[1.7.0]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.6.0...v1.7.0
[1.5.0]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.4.1...v1.5.0
[1.4.1]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.4.0...v1.4.1
[1.4.0]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.2.1...v1.3.0
[1.2.1]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/Elevstudio-Dev/ElevCRM/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/Elevstudio-Dev/ElevCRM/releases/tag/v1.0.0
