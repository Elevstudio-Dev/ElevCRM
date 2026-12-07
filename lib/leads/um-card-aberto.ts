/**
 * UM CARD ABERTO POR CONTATO E FUNIL — a trava do banco e como o código a lê.
 *
 * ═══ O PROBLEMA, MEDIDO (07/12/2026) ═══
 *
 * Na produção, 7 contatos tinham DOIS cards abertos no mesmo funil. Três deles nasceram no mesmo segundo: duas
 * mensagens do mesmo contato chegaram juntas, as duas perguntaram "já existe card aberto?" (`garantirLeadDaConversa`),
 * as duas ouviram "não" e as duas inseriram — pergunta e escrita são dois passos, e entre eles não havia nada.
 * Os outros quatro vieram de caminhos que também não perguntavam: o gatilho `fn_crm_lead_close_on_stage` REABRE um
 * card ganho/perdido que volta a uma etapa ativa (com outro já aberto para o mesmo contato), e a criação manual não
 * olhava os cards do contato.
 *
 * ═══ A REGRA, NO LUGAR ONDE NÃO TEM COMO FURAR ═══
 *
 * A migration 0239 cria `uniq_crm_leads_um_aberto_por_contato_e_funil`: único em (pipeline_id, contact_id) para
 * card ABERTO com contato. Card ganho/perdido não entra (o histórico do mesmo contato pode ter vários), e card sem
 * contato também não. O banco recusa o segundo com 23505 — e este arquivo é o único lugar que sabe reconhecer essa
 * recusa, para que cada caminho a trate do jeito certo em vez de virar "erro 500":
 *
 *   • criação automática (a conversa vira lead): perder a disputa NÃO é erro — o outro card já é o do contato;
 *   • criação manual e movimento de card: é uma recusa legítima, com frase que diz o que fazer.
 */

/** Nome do índice — o que o Postgres cita na mensagem do 23505 e o que distingue esta recusa das outras únicas. */
export const INDICE_UM_CARD_ABERTO = "uniq_crm_leads_um_aberto_por_contato_e_funil";

/** O que a tela mostra quando a trava recusa uma ação de pessoa. */
export const MENSAGEM_CARD_ABERTO_JA_EXISTE =
  "Este contato já tem um negócio aberto neste funil. Una ou feche o outro card antes de abrir este.";

/** Esta falha do banco é a trava de "um card aberto por contato e funil"? (e não outra chave única, como a da origem externa) */
export function ehCardAbertoDuplicado(
  erro: { code?: string | null; message?: string | null } | null | undefined,
): boolean {
  return erro?.code === "23505" && (erro.message ?? "").includes(INDICE_UM_CARD_ABERTO);
}
