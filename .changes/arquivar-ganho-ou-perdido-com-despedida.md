---
impacto: capacidade_nova
secao: adicionado
titulo: 'Arquivar pergunta se o cliente foi ganho ou perdido, e o cliente perdido recebe uma despedida automática'
---

O botão **Arquivar** do inbox agora pergunta como o atendimento terminou: **cliente ganho (atendimento finalizado)** ou **cliente perdido**. No perdido, abre a lista de motivos da perda (a mesma do funil) e uma caixa **"Enviar mensagem de despedida ao cliente"**, já marcada, que mostra o texto exato que o cliente vai receber: "Vamos encerrar o seu atendimento por aqui. Se tiver interesse em algum outro momento, é só entrar em contato novamente. Obrigado!". Ganho não envia nada. O desfecho também fecha os negócios abertos do contato (ganho ou perdido, com o motivo).

**Marcar como perdido no funil** passa a arquivar a conversa do cliente e a mandar a mesma despedida (a caixa também aparece no diálogo do funil, e dá para desmarcá-la).

A despedida nunca sai para grupos, contatos bloqueados, anonimizados ou marcados como fora do funil, nem para quem nunca escreveu na conversa, e não sai duas vezes em 7 dias. Se ela não puder sair (número desconectado, janela da Meta fechada), a conversa fica arquivada do mesmo jeito e a tela avisa.

**Conversa arquivada reabre sozinha quando o cliente escreve de novo** (até aqui nada reabria: o cliente escrevia numa conversa que ninguém via na fila). Vale só para conversas individuais e só para mensagem nova; importar histórico antigo não reabre nada. Migration 0237, aditiva.
