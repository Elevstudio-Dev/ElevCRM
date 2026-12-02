---
impacto: nada_mudou
secao: corrigido
titulo: 'Atualizar o sistema não devolve mais conversa lida para "não lida"'
---

A cada atualização da VPS, o banco refazia o número de mensagens não lidas de todas as conversas, contando as que o cliente mandou depois da última resposta. Quem já tinha aberto e lido uma dessas conversas via o contador voltar, e o "marcar como não lida" feito à mão numa conversa já respondida sumia. O número agora só muda quando acontece algo de verdade: mensagem nova do cliente soma, resposta da equipe zera, abrir a conversa lê, e marcar como não lida acende.
