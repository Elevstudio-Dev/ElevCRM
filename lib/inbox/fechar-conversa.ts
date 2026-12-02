/**
 * FECHAR A CONVERSA — a metade que as duas portas dividem.
 *
 * Nasceu de uma extração: a rota `POST /conversations/[id]/close` fazia isto sozinha, e o
 * arquivamento com desfecho (ganho/perdido + despedida) precisa do MESMO fechamento. Duas
 * cópias fariam um arquivar à mão e um arquivar pelo "perdido" soltarem (ou não) o silêncio do
 * automático por critérios diferentes — e é exatamente aí que a regra abaixo custou caro.
 *
 * FECHAR NÃO PODE DESFAZER UMA ESCALAÇÃO — e a primeira versão deste conserto desfazia.
 *
 * Desde a 0173, assumir grava `bot_silenced_until='infinity'`. Fechar NÃO solta o dono (de
 * propósito: "quem atendeu é histórico") e a ingestão reusa a MESMA linha de conversa quando o
 * cliente escreve de novo (`fn_upsert_wa_conversation`, `on conflict do update`), então sem
 * limpar o silêncio o fim NORMAL de um atendimento (Assumir → Fechar) deixaria o automático mudo
 * para sempre naquele cliente.
 *
 * Só que limpar INCONDICIONALMENTE era pior. O comentário anterior se justificava com "quem
 * escalou também gravou `contacts.force_human`" — **medido, é falso** para `triggerHandoff`
 * (`grep -n force_human lib/ai/handoff/orchestrator.ts` → rc=1), que é o escalador do MCP
 * `crm_request_human_handoff`, do handler de sentimento, do worker legado e do teto de gasto.
 * Nesses caminhos o silêncio é a ÚNICA trava, e apagá-la fazia o robô voltar a responder um
 * cliente que pediu uma pessoa — dois atores no mesmo cliente, na direção oposta.
 *
 * O discriminador já existe e não custa coluna nova: uma ESCALAÇÃO carimba `last_handoff_at`; um
 * humano assumindo não. Então o UPDATE do silêncio é SEPARADO e condicionado — soltar de propósito
 * é o botão "Devolver ao automático", que limpa as três travas de uma vez.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { logger } from "@/lib/logger";
import type { Conversation } from "@/lib/types/messaging";

export const COLUNAS_DA_CONVERSA = `
  id, organization_id, contact_id, channel_session_id, channel, status,
  status_changed_at, assigned_to_user_id, assigned_at, last_inbound_at,
  last_outbound_at, last_message_at, last_message_preview,
  unread_count_for_assignee, is_group, group_chat_id, metadata,
  created_at, updated_at
`;

export interface ConversaFechada {
  conversa: Conversation | null;
  /** Mensagem do banco quando o UPDATE falhou; `null` quando a conversa só não existe (ou RLS a esconde). */
  erro: string | null;
}

export async function fechaConversa(supabase: SupabaseClient, id: string): Promise<ConversaFechada> {
  const { data, error } = await supabase
    .from("conversations")
    .update({ status: "closed", status_changed_at: new Date().toISOString() })
    .eq("id", id)
    .select(COLUNAS_DA_CONVERSA)
    .maybeSingle();

  if (error) return { conversa: null, erro: error.message };
  if (!data) return { conversa: null, erro: null };

  const conversa = data as unknown as Conversation;
  await soltaSilencioDoEpisodio(supabase, conversa);
  return { conversa, erro: null };
}

/**
 * A segunda metade: solta só o silêncio que um humano pôs ao assumir. O filtro
 * `.is("last_handoff_at", null)` é o que separa "o episódio acabou" de "a IA escalou e ninguém
 * devolveu" — na segunda, o silêncio fica.
 *
 * Exportada porque quem manda a despedida depois de fechar precisa soltar DE NOVO: o envio no
 * nome de uma pessoa renova o silêncio de 5 minutos do automático.
 */
export async function soltaSilencioDoEpisodio(
  supabase: SupabaseClient,
  conversa: Pick<Conversation, "id" | "organization_id">,
): Promise<void> {
  const { error } = await supabase
    .from("conversations")
    .update({ bot_silenced_until: null })
    .eq("id", conversa.id)
    .eq("organization_id", conversa.organization_id)
    .is("last_handoff_at", null);
  if (error) {
    // Não derruba o fechamento — ele já aconteceu. Mas também não fica calado: sem esta linha o
    // automático seguiria mudo naquele cliente e ninguém saberia por quê.
    logger.warn("[conversation.close] silêncio do episódio não foi solto", {
      conversation_id: conversa.id,
      erro: error.message,
    });
  }
}
