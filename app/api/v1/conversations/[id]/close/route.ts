/**
 * POST /api/v1/conversations/[id]/close — fecha a conversa.
 *
 * Não bloqueia por assignee — qualquer membro com permissão (RLS) pode fechar.
 *
 * A regra de fechar (inclusive "fechar não desfaz uma escalação") vive em
 * `lib/inbox/fechar-conversa.ts`, dividida com o arquivamento com desfecho
 * (`POST /conversations/[id]/archive`). A tela de Arquivar usa a outra rota; esta segue de pé
 * para quem fecha sem decidir ganho ou perda.
 */
import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";

import { audit } from "@/lib/audit";
import { ok, fail } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { fechaConversa } from "@/lib/inbox/fechar-conversa";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

interface RouteCtx {
  params: Promise<{ id: string }>;
}

export async function POST(_req: NextRequest, ctx: RouteCtx): Promise<Response> {
  const requestId = randomUUID();
  const { id } = await ctx.params;
  const supabase = await createClient();

  // spec 13 §4: escrita é agent+ (viewer é read-only).
  const authz = await requireRole("agent", { requestId, resource: "conversations" });
  if (!authz.ok) return authz.response;
  const user = authz.user;

  const { conversa, erro } = await fechaConversa(supabase, id);
  if (erro) {
    return fail("internal_error", erro, 500, { requestId });
  }
  if (!conversa) {
    return fail("not_found", "Conversa não encontrada.", 404, { requestId });
  }

  await audit({
    action: "conversation.closed",
    actorUserId: user.id,
    organizationId: conversa.organization_id,
    resourceType: "conversation",
    resourceId: conversa.id,
    requestId,
  });

  return ok(conversa, { requestId });
}
