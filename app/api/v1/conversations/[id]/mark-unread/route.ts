/**
 * POST /api/v1/conversations/[id]/mark-unread — "marcar como não lida".
 *
 * O contrário de `mark-read`: devolve a bolinha de mensagem nova a uma conversa já lida, para a
 * atendente voltar a ela depois. `unread_count_for_assignee` vira 1 — o contador é de MENSAGENS, e
 * aqui não chegou nenhuma, então 1 é o menor valor que acende a bolinha (e a aba "Não lidas").
 *
 * Só liga o que está lido (`= 0`): numa conversa que já tem 5 mensagens novas, "marcar como não
 * lida" não pode REDUZIR o 5 para 1. Idempotente: já não lida devolve o contador como está.
 *
 * `.eq("organization_id", org.orgId)` é defesa extra; a RLS já cobre o UPDATE por membro da org.
 * O 404 só sai quando a conversa de fato não existe nesta organização — por isso a segunda leitura
 * quando o UPDATE não tocou linha (poderia ser "já não lida", que é sucesso).
 */
import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

interface RouteCtx {
  params: Promise<{ id: string }>;
}

export async function POST(_req: NextRequest, ctx: RouteCtx): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("agent", { requestId, resource: "conversations" });
  if (!authz.ok) return authz.response;
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) {
    return fail("not_found", "Conversa não encontrada.", 404, { requestId });
  }

  const supabase = await createClient();
  const { data: ligada, error } = await supabase
    .from("conversations")
    .update({ unread_count_for_assignee: 1 })
    .eq("id", id)
    .eq("organization_id", authz.org.orgId)
    .eq("unread_count_for_assignee", 0)
    .select("unread_count_for_assignee")
    .maybeSingle();
  if (error) return fail("internal_error", error.message, 500, { requestId });
  if (ligada) return ok({ unread_count_for_assignee: ligada.unread_count_for_assignee }, { requestId });

  // O UPDATE não tocou linha: ou já estava não lida (sucesso), ou a conversa não existe aqui.
  const { data: atual, error: erroDaLeitura } = await supabase
    .from("conversations")
    .select("unread_count_for_assignee")
    .eq("id", id)
    .eq("organization_id", authz.org.orgId)
    .maybeSingle();
  if (erroDaLeitura) return fail("internal_error", erroDaLeitura.message, 500, { requestId });
  if (!atual) return fail("not_found", "Conversa não encontrada.", 404, { requestId });
  return ok({ unread_count_for_assignee: atual.unread_count_for_assignee }, { requestId });
}
