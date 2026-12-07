---
impacto: nada_mudou
secao: corrigido
titulo: 'Funil: um contato não ganha mais dois cards abertos no mesmo funil'
---

Alguns contatos apareciam duplicados no funil, com dois cards abertos ao mesmo tempo. Três vezes isso aconteceu porque duas mensagens do mesmo contato chegaram juntas e cada uma criou um card; nos demais, um card ganho ou perdido foi reaberto (ao voltar para uma etapa ativa) enquanto outro já estava aberto, ou alguém criou um card à mão para quem já tinha um. Agora o próprio banco não deixa existir dois cards abertos do mesmo contato no mesmo funil. Quando duas mensagens disputam, fica um só. Ao criar ou reabrir à mão, a tela explica que o contato já tem um negócio aberto e pede para unir ou fechar o outro antes. Quando a mesma pessoa preenche de novo um formulário de captação, o envio passa a ser anexado ao card que já está aberto (a recusa de consentimento e o pedido de revisão aparecem na linha do tempo dele, e o envio fica no registro de captação como duplicado) em vez de criar um segundo card. Uma regra de automação que mandava criar um card para quem já tem um aberto passa a ser registrada como "pulada", não como erro. Cards ganhos e perdidos continuam podendo ser vários, como histórico. Os pares que já existiam em produção foram unidos antes desta versão, com o histórico dos dois cards preservado no que ficou.
