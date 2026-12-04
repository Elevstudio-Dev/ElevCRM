/**
 * EDITAR o texto de uma mensagem que a equipe já enviou (handler de `PATCH /api/v1/messages/[id]`).
 *
 * A ordem importa, e é a que protege o cliente e o histórico:
 *
 *   1. conferir que PODE (`podeEditar`: nossa, texto, enviada, dentro dos 15 min, canal que edita);
 *   2. pedir a edição AO CANAL;
 *   3. só se o canal aceitou, gravar o texto novo e o carimbo `edited_at`.
 *
 * Gravar antes de o canal aceitar deixaria o CRM dizendo "editada" sobre algo que o cliente nunca recebeu — o pior
 * desfecho, porque a equipe passa a achar que corrigiu um preço ou um endereço que, no celular do cliente, continua
 * errado. Se o canal recusar, a linha NÃO muda e o erro sobe com o motivo.
 *
 * O texto antigo não se perde: vai para `metadata.edicoes` (até as 10 últimas), que é o que responde "o que
 * dissemos antes?" quando alguém cobra um combinado.
 */
import { audit } from "@/lib/audit";
import { capabilitiesOf, CHANNEL_SESSION_REF_COLUMNS, DEFAULT_CHANNEL_PROVIDER, getAdapter, resolveSessionRef, type ChannelSessionRef } from "@/lib/channels";
import { logger } from "@/lib/logger";
import { ApiError } from "@/lib/api/types";
import type { Actor } from "@/lib/api/handlers/types";
import {
  podeEditar,
  TAMANHO_MAXIMO_DA_EDICAO,
  TEXTO_DO_MOTIVO_DE_NAO_EDITAR,
} from "@/lib/messaging/editar";
import type { Message } from "@/lib/types/messaging";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Quantas versões antigas ficam guardadas na própria mensagem. */
const MAX_EDICOES_GUARDADAS = 10;

interface Linha {
  id: string;
  organization_id: string;
  conversation_id: string;
  type: string;
  direction: "inbound" | "outbound";
  status: string;
  body: string | null;
  sent_at: string;
  revoked_at: string | null;
  external_id: string | null;
  metadata: Record<string, unknown> | null;
  conversations: {
    is_group: boolean;
    group_chat_id: string | null;
    contacts: { phone_number: string | null; wa_identity: string | null; wa_lid: string | null } | null;
    channel_sessions: (ChannelSessionRef & { status: string }) | null;
  } | null;
}

export interface EditarCtx {
  organization_id: string;
  actor: Actor;
  requestId: string;
  /** Injetável para teste — a janela de 15 min é uma conta de tempo. */
  agora?: Date;
}

export async function editMessageHandler(
  supabase: SupabaseClient,
  ctx: EditarCtx,
  messageId: string,
  novoTexto: string,
): Promise<Message> {
  const texto = novoTexto.trim();
  if (!texto) {
    throw new ApiError(422, "validation_error", undefined, ctx.requestId, "O texto não pode ficar vazio.");
  }
  if (texto.length > TAMANHO_MAXIMO_DA_EDICAO) {
    throw new ApiError(422, "validation_error", undefined, ctx.requestId, "Texto grande demais.");
  }

  const { data, error } = await supabase
    .from("messages")
    .select(
      `id, organization_id, conversation_id, type, direction, status, body, sent_at, revoked_at, external_id, metadata,
       conversations:conversation_id(is_group, group_chat_id, contacts:contact_id(phone_number, wa_identity, wa_lid), channel_sessions:channel_session_id(${CHANNEL_SESSION_REF_COLUMNS}, status))`,
    )
    .eq("id", messageId)
    .eq("organization_id", ctx.organization_id)
    .maybeSingle();
  if (error) throw new ApiError(500, "internal_error", undefined, ctx.requestId, error.message);
  const m = data as unknown as Linha | null;
  // 404 e não 403: não confirma a existência de mensagem de outra organização.
  if (!m || !m.conversations) throw new ApiError(404, "not_found", undefined, ctx.requestId, "Mensagem não encontrada.");

  const conv = m.conversations;
  const provider = conv.channel_sessions?.provider ?? DEFAULT_CHANNEL_PROVIDER;
  const pode = podeEditar(m, capabilitiesOf(provider).canEditMessage, ctx.agora);
  if (!pode.ok) {
    throw new ApiError(422, "edit_not_allowed", undefined, ctx.requestId, TEXTO_DO_MOTIVO_DE_NAO_EDITAR[pode.motivo]);
  }
  if (texto === (m.body ?? "").trim()) {
    throw new ApiError(422, "edit_unchanged", undefined, ctx.requestId, "O texto é igual ao que já foi enviado.");
  }

  const adapter = getAdapter(provider);
  if (typeof adapter.editMessage !== "function") {
    throw new ApiError(422, "edit_not_allowed", undefined, ctx.requestId, TEXTO_DO_MOTIVO_DE_NAO_EDITAR.canal_nao_edita);
  }
  const chatId = adapter.resolveRecipient({
    isGroup: conv.is_group,
    groupChatId: conv.group_chat_id,
    phoneNumber: conv.contacts?.phone_number,
    waIdentity: conv.contacts?.wa_identity,
    waLid: conv.contacts?.wa_lid,
  });
  if (!conv.channel_sessions || conv.channel_sessions.status !== "WORKING" || !chatId || !adapter.isConfigured()) {
    throw new ApiError(
      409,
      "channel_unavailable",
      undefined,
      ctx.requestId,
      "A conexão do WhatsApp não está no ar agora. Tente de novo quando ela voltar.",
    );
  }

  try {
    await adapter.editMessage({
      organizationId: ctx.organization_id,
      sessionRef: resolveSessionRef(conv.channel_sessions),
      recipient: chatId,
      externalId: m.external_id as string,
      text: texto,
    });
  } catch (err) {
    // O motivo técnico vai para o log; a pessoa recebe a frase que diz o que fazer. A linha NÃO é tocada.
    logger.warn("[messages.edit] o canal recusou a edição", {
      message_id: m.id,
      organization_id: ctx.organization_id,
      erro: err instanceof Error ? err.message.slice(0, 200) : "desconhecido",
    });
    throw new ApiError(
      502,
      "edit_failed",
      undefined,
      ctx.requestId,
      "O WhatsApp não aceitou a edição. Confira no celular; se a mensagem não mudou lá, ela continua como foi enviada.",
    );
  }

  const agora = (ctx.agora ?? new Date()).toISOString();
  const antigas = Array.isArray(m.metadata?.edicoes) ? (m.metadata?.edicoes as unknown[]) : [];
  const edicoes = [
    ...antigas,
    { em: agora, texto_anterior: m.body, por: ctx.actor.type === "user" ? ctx.actor.id : null },
  ].slice(-MAX_EDICOES_GUARDADAS);

  const { data: atualizada, error: updErr } = await supabase
    .from("messages")
    .update({ body: texto, edited_at: agora, metadata: { ...(m.metadata ?? {}), edicoes } })
    .eq("id", m.id)
    .eq("organization_id", ctx.organization_id)
    .select("*")
    .single();
  if (updErr || !atualizada) {
    // O cliente JÁ recebeu o texto novo; só o espelho do CRM ficou para trás. Dizer isso é melhor que "falhou".
    logger.error("[messages.edit] editou no canal mas não gravou no CRM", {
      message_id: m.id,
      erro: updErr?.message,
    });
    throw new ApiError(
      500,
      "edit_saved_remotely_only",
      undefined,
      ctx.requestId,
      "A mensagem foi editada no WhatsApp, mas o CRM não conseguiu registrar. Recarregue a conversa.",
    );
  }

  // A lista de conversas mostra a prévia da ÚLTIMA mensagem: só se esta for a última é que ela muda.
  await supabase
    .from("conversations")
    .update({ last_message_preview: texto.slice(0, 280) })
    .eq("id", m.conversation_id)
    .eq("organization_id", ctx.organization_id)
    .eq("last_message_id", m.id);

  await audit({
    action: "message.edited",
    actorUserId: ctx.actor.type === "user" ? ctx.actor.id : null,
    organizationId: ctx.organization_id,
    resourceType: "message",
    resourceId: m.id,
    requestId: ctx.requestId,
    // Sem o conteúdo: o texto de um atendimento de saúde não vai para a trilha de auditoria.
    metadata: { conversation_id: m.conversation_id, versoes_guardadas: edicoes.length },
  });

  return atualizada as unknown as Message;
}
