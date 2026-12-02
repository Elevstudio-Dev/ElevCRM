/**
 * /api/v1/conversations/[id]/awaiting-team — "aguardando a resposta da equipe", à mão.
 *
 * POST   marca: abre um caso `manual` em `awaiting_human` (ver `lib/inbox/marcar-aguardando-equipe`),
 *        e a conversa passa a aparecer no selo roxo, na aba e no bloco do topo da Fila.
 * DELETE desmarca: os casos que esperavam a equipe nesta conversa viram `cancelled`.
 *
 * Os dois são idempotentes: marcar o que já está marcado devolve `ja_aguardando` (200), e
 * desmarcar o que não está marcado devolve `fechados: 0` — o menu pode ter ficado velho na tela
 * enquanto outra pessoa mexia, e isso não é erro.
 *
 * A organização vem da sessão (`requireRole`), nunca do corpo. A conversa só é encontrada se for
 * dela; de outra organização é 404, igual a uma que não existe.
 */
import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";
import { z } from "zod";

import { getRequestPool } from "@/lib/agent-engine/db/request-pool";
import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { marcarAguardandoEquipe, tirarDeAguardandoEquipe } from "@/lib/inbox/marcar-aguardando-equipe";

export const dynamic = "force-dynamic";

interface RouteCtx {
  params: Promise<{ id: string }>;
}

const idSchema = z.string().uuid();

export async function POST(_req: NextRequest, ctx: RouteCtx): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("agent", { requestId, resource: "conversations" });
  if (!authz.ok) return authz.response;

  const id = idSchema.safeParse((await ctx.params).id);
  if (!id.success) return fail("not_found", "Conversa não encontrada.", 404, { requestId });

  let pool;
  try {
    pool = getRequestPool();
  } catch {
    return fail("unavailable", "Marcação indisponível (config).", 503, { requestId });
  }

  const r = await marcarAguardandoEquipe(pool, {
    organizationId: authz.org.orgId,
    conversationId: id.data,
    userId: authz.user.id,
  });
  if (r.estado === "conversa_inexistente") {
    return fail("not_found", "Conversa não encontrada.", 404, { requestId });
  }
  return ok({ estado: r.estado }, { requestId });
}

export async function DELETE(_req: NextRequest, ctx: RouteCtx): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("agent", { requestId, resource: "conversations" });
  if (!authz.ok) return authz.response;

  const id = idSchema.safeParse((await ctx.params).id);
  if (!id.success) return fail("not_found", "Conversa não encontrada.", 404, { requestId });

  let pool;
  try {
    pool = getRequestPool();
  } catch {
    return fail("unavailable", "Marcação indisponível (config).", 503, { requestId });
  }

  const fechados = await tirarDeAguardandoEquipe(pool, {
    organizationId: authz.org.orgId,
    conversationId: id.data,
    userId: authz.user.id,
  });
  return ok({ fechados }, { requestId });
}
