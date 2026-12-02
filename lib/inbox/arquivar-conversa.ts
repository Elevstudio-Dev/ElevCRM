/**
 * ARQUIVAR O ATENDIMENTO — o fim de uma conversa com desfecho e, quando perdeu, com despedida.
 *
 * Pedido do dono (02/12/2026):
 *   - marcar o cliente como PERDIDO arquiva a conversa; ela só reabre se o cliente escrever de novo
 *     (a reabertura é o trigger da 0237, não este módulo);
 *   - ao arquivar como perdido, o cliente recebe uma despedida automática;
 *   - o botão Arquivar pergunta "ganho e finalizado" ou "perdido" — e perdido pede o motivo;
 *   - GANHO NÃO manda nada.
 *
 * Duas portas, uma regra: o botão Arquivar (`POST /conversations/[id]/archive`) e o "marcar como
 * perdido" do funil (`POST /leads/[id]/lose`) chamam as mesmas funções daqui. Duas cópias fariam
 * a mesma conversa receber despedida por um caminho e não pelo outro.
 *
 * ─── A despedida é a parte perigosa, e por isso é a mais cercada ─────────────────────────────
 *
 * É a única coisa deste fluxo que fala com o CLIENTE sem que ninguém digite. `decidirDespedida` é
 * PURA e lista tudo que a veta: grupo, contato bloqueado ou anonimizado, pessoa fora do funil
 * (equipe/prestador não é cliente), conversa em que o cliente nunca escreveu (ex.: só campanha
 * enviada — "vamos encerrar seu atendimento" de quem nunca foi atendido é estranho) e despedida
 * que já saiu nos últimos 7 dias (arquivar, o cliente voltar e ser arquivado de novo não manda
 * duas).
 *
 * A despedida NUNCA derruba o arquivamento. O arquivamento é a decisão da equipe; se a mensagem
 * não saiu (número desconectado, janela da Meta fechada, provedor fora do ar) a conversa fica
 * arquivada do mesmo jeito e a RESPOSTA conta isso, para a tela dizer à pessoa — nunca engolir.
 *
 * Quem fala é a PESSOA que arquivou (o envio sai no nome dela, como qualquer resposta manual): o
 * automático não tem por que "assinar" um encerramento que a equipe decidiu.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { sendMessageHandler } from "@/app/api/v1/messages/_handler";
import type { HandlerCtx } from "@/lib/api/handlers/types";
import { ApiError } from "@/lib/api/types";
import { audit } from "@/lib/audit";
import {
  decidirDespedida,
  JANELA_ANTI_REPETICAO_MS,
  KIND_DA_DESPEDIDA,
  TEXTO_DE_DESPEDIDA,
  type SituacaoDaDespedida,
} from "@/lib/inbox/despedida";
import { fechaConversa, soltaSilencioDoEpisodio } from "@/lib/inbox/fechar-conversa";
import { encerraDemanda, type DesfechoDaDemanda } from "@/lib/leads/encerramento";
import { logger } from "@/lib/logger";
import type { Conversation } from "@/lib/types/messaging";

/** A porta de saída — injetável para o teste não falar com o WhatsApp. */
export type EnviaDespedida = (args: { conversationId: string; texto: string }) => Promise<void>;

export function enviaPelaMensagemDoCrm(supabase: SupabaseClient, ctx: HandlerCtx): EnviaDespedida {
  return async ({ conversationId, texto }) => {
    await sendMessageHandler(supabase, ctx, {
      conversation_id: conversationId,
      type: "text",
      body: texto,
      metadata: { kind: KIND_DA_DESPEDIDA },
    });
  };
}

interface ConversaParaDespedir {
  id: string;
  organization_id: string;
  contact_id: string;
  is_group: boolean;
  status: string;
  last_inbound_at: string | null;
  contacts: {
    is_blocked: boolean | null;
    is_anonymized: boolean | null;
    fora_do_funil_em: string | null;
  } | null;
}

async function lerConversa(
  supabase: SupabaseClient,
  organizationId: string,
  conversationId: string,
): Promise<ConversaParaDespedir | null> {
  const { data, error } = await supabase
    .from("conversations")
    .select(
      "id, organization_id, contact_id, is_group, status, last_inbound_at, contacts:contact_id(is_blocked, is_anonymized, fora_do_funil_em)",
    )
    .eq("id", conversationId)
    .eq("organization_id", organizationId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as unknown as ConversaParaDespedir | null) ?? null;
}

async function houveDespedidaRecente(
  supabase: SupabaseClient,
  organizationId: string,
  conversationId: string,
  agora: Date,
): Promise<boolean> {
  const desde = new Date(agora.getTime() - JANELA_ANTI_REPETICAO_MS).toISOString();
  const { data, error } = await supabase
    .from("messages")
    .select("id")
    .eq("organization_id", organizationId)
    .eq("conversation_id", conversationId)
    .eq("direction", "outbound")
    .eq("metadata->>kind", KIND_DA_DESPEDIDA)
    .neq("status", "failed")
    .gte("created_at", desde)
    .limit(1);
  // Sem conseguir ler, o seguro é NÃO mandar uma segunda: devolve `true`, e o motivo vira
  // "ja_enviada" — mais vale uma despedida a menos do que duas ao mesmo cliente.
  if (error) return true;
  return (data ?? []).length > 0;
}

export interface EncerraAtendimentoInput {
  conversationId: string;
  /** A equipe pediu a despedida? (A tela marca por padrão no "perdido".) */
  despedida: boolean;
}

export interface AtendimentoEncerrado {
  conversa: Conversation;
  despedida: SituacaoDaDespedida;
}

/**
 * Fecha a conversa e, se pedido e permitido, manda a despedida.
 *
 * ORDEM: fecha primeiro, fala depois. O fechamento é a decisão da equipe e não pode depender de o
 * WhatsApp responder. Como o envio sai no nome de uma pessoa, ele renova o silêncio de 5 minutos
 * do automático (`HUMAN_REPLY_SILENCE_MS`); por isso o silêncio do episódio é solto DE NOVO ao
 * final — sem isto, o cliente que respondesse "obrigado" logo após a despedida acharia o
 * automático mudo.
 */
export async function encerraAtendimento(
  supabase: SupabaseClient,
  ctx: HandlerCtx,
  input: EncerraAtendimentoInput,
  envia: EnviaDespedida,
  agora: Date = new Date(),
): Promise<AtendimentoEncerrado | null> {
  const antes = await lerConversa(supabase, ctx.organization_id, input.conversationId);
  if (!antes) return null;

  const { conversa, erro } = await fechaConversa(supabase, input.conversationId);
  if (erro) throw new Error(erro);
  if (!conversa) return null;

  if (!input.despedida) return { conversa, despedida: { situacao: "nao_pedida" } };

  const despedidaRecente = await houveDespedidaRecente(
    supabase,
    ctx.organization_id,
    input.conversationId,
    agora,
  );
  const decisao = decidirDespedida({
    is_group: antes.is_group,
    last_inbound_at: antes.last_inbound_at,
    contato: antes.contacts,
    despedidaRecente,
  });
  if (!decisao.enviar) return { conversa, despedida: { situacao: "dispensada", motivo: decisao.motivo } };

  try {
    await envia({ conversationId: input.conversationId, texto: TEXTO_DE_DESPEDIDA });
  } catch (e) {
    const erroDoEnvio = e instanceof Error ? e.message : String(e);
    logger.warn("[arquivar] a despedida não saiu — a conversa ficou arquivada", {
      conversation_id: input.conversationId,
      erro: erroDoEnvio.slice(0, 200),
    });
    return { conversa, despedida: { situacao: "falhou", erro: erroDoEnvio } };
  }

  await soltaSilencioDoEpisodio(supabase, conversa);
  return { conversa, despedida: { situacao: "enviada" } };
}

export interface ArquivaComDesfechoInput {
  conversationId: string;
  desfecho: DesfechoDaDemanda;
  /** Obrigatório quando `desfecho = "lost"`. */
  motivo?: string | null;
  /** Só vale no perdido. Ganho NÃO manda nada, mesmo que isto venha `true`. */
  despedida: boolean;
}

export interface ArquivadoComDesfecho extends AtendimentoEncerrado {
  /** Quantos negócios abertos do contato foram encerrados com o desfecho. */
  negociosEncerrados: number;
}

/**
 * O botão Arquivar: encerra os negócios ABERTOS do contato com o desfecho escolhido, fecha a
 * conversa e, no perdido, despede.
 *
 * Os negócios vêm PRIMEIRO. Perder exige motivo e o pipeline pode não ter etapa de perda; se isso
 * falhar, nada foi arquivado e a pessoa corrige — melhor do que uma conversa arquivada com o
 * negócio ainda correndo no funil, que é a divergência que este pedido existe para acabar.
 *
 * Contato sem negócio aberto: a conversa é arquivada e o desfecho fica só no registro de auditoria
 * (não se inventa um negócio para ganhar ou perder).
 */
export async function arquivaComDesfecho(
  supabase: SupabaseClient,
  ctx: HandlerCtx,
  input: ArquivaComDesfechoInput,
  envia: EnviaDespedida,
  agora: Date = new Date(),
): Promise<ArquivadoComDesfecho | null> {
  const antes = await lerConversa(supabase, ctx.organization_id, input.conversationId);
  if (!antes) return null;

  if (input.desfecho === "lost" && !input.motivo?.trim()) {
    // Mesma frase e mesmo código de `encerraDemanda`: a tela trata os dois igual.
    throw new ApiError(422, "validation_failed", undefined, ctx.requestId, "Informe o motivo da perda.");
  }

  const negociosEncerrados = await encerraNegociosAbertos(supabase, ctx, antes, input);

  const resultado = await encerraAtendimento(
    supabase,
    ctx,
    { conversationId: input.conversationId, despedida: input.desfecho === "lost" && input.despedida },
    envia,
    agora,
  );
  if (!resultado) return null;

  await audit({
    action: "conversation.archived",
    actorUserId: ctx.actor.type === "user" ? ctx.actor.id : null,
    organizationId: ctx.organization_id,
    resourceType: "conversation",
    resourceId: input.conversationId,
    requestId: ctx.requestId,
    metadata: {
      desfecho: input.desfecho,
      ...(input.desfecho === "lost" ? { lost_reason: input.motivo } : {}),
      negocios_encerrados: negociosEncerrados,
      despedida: resultado.despedida.situacao,
    },
  });

  return { ...resultado, negociosEncerrados };
}

async function encerraNegociosAbertos(
  supabase: SupabaseClient,
  ctx: HandlerCtx,
  conversa: ConversaParaDespedir,
  input: ArquivaComDesfechoInput,
): Promise<number> {
  const { data, error } = await supabase
    .from("crm_leads")
    .select("id")
    .eq("organization_id", ctx.organization_id)
    .eq("contact_id", conversa.contact_id)
    .eq("fora_do_funil", false)
    .eq("status", "open");
  if (error) throw new Error(error.message);

  let encerrados = 0;
  for (const lead of (data ?? []) as Array<{ id: string }>) {
    const { jaEstava } = await encerraDemanda(supabase, ctx, {
      leadId: lead.id,
      desfecho: input.desfecho,
      motivo: input.motivo,
    });
    if (!jaEstava) encerrados++;
  }
  return encerrados;
}

/**
 * O "perdido" do funil: o negócio já foi perdido por `encerraDemanda`; aqui a(s) conversa(s) vivas
 * do contato são arquivadas e despedidas. Uma por número em que o cliente fala com a gente.
 *
 * Não lança: o negócio JÁ está perdido e a rota não pode responder erro por causa do que vem
 * depois. Cada falha vira uma linha na resposta (e no log) em vez de sumir.
 */
export async function arquivaConversasDoContato(
  supabase: SupabaseClient,
  ctx: HandlerCtx,
  contactId: string,
  despedida: boolean,
  envia: EnviaDespedida,
  agora: Date = new Date(),
): Promise<Array<{ conversationId: string; despedida: SituacaoDaDespedida | { situacao: "erro"; erro: string } }>> {
  const { data, error } = await supabase
    .from("conversations")
    .select("id")
    .eq("organization_id", ctx.organization_id)
    .eq("contact_id", contactId)
    .eq("is_group", false)
    .not("status", "in", "(closed,archived)");
  if (error) {
    logger.warn("[arquivar] não consegui listar as conversas do contato perdido", {
      contact_id: contactId,
      erro: error.message,
    });
    return [];
  }

  const saida: Array<{
    conversationId: string;
    despedida: SituacaoDaDespedida | { situacao: "erro"; erro: string };
  }> = [];
  for (const row of (data ?? []) as Array<{ id: string }>) {
    try {
      const r = await encerraAtendimento(
        supabase,
        ctx,
        { conversationId: row.id, despedida },
        envia,
        agora,
      );
      if (r) saida.push({ conversationId: row.id, despedida: r.despedida });
    } catch (e) {
      const erro = e instanceof Error ? e.message : String(e);
      logger.warn("[arquivar] a conversa do contato perdido não foi arquivada", {
        conversation_id: row.id,
        erro: erro.slice(0, 200),
      });
      saida.push({ conversationId: row.id, despedida: { situacao: "erro", erro } });
    }
  }
  return saida;
}
