/**
 * POST /api/v1/conversations/[id]/archive — arquiva a conversa com um DESFECHO.
 *
 * É o que o botão Arquivar do inbox chama: a pessoa escolhe "cliente ganho (atendimento
 * finalizado)" ou "cliente perdido" (e, no perdido, o motivo). A rota:
 *   1. encerra os negócios ABERTOS do contato com esse desfecho;
 *   2. fecha a conversa;
 *   3. no perdido, manda a despedida ao cliente — se a regra deixar (`decidirDespedida`).
 * Ganho não manda mensagem nenhuma.
 *
 * A despedida nunca derruba o arquivamento: se ela não sai, a resposta traz
 * `despedida.situacao = "falhou"` (ou "dispensada" com o motivo) para a tela contar à pessoa.
 *
 * `POST /conversations/[id]/close` segue existindo para quem fecha sem decidir ganho ou perda.
 */
import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";
import { z } from "zod";

import { ApiError } from "@/lib/api/types";
import { ok, fail } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { arquivaComDesfecho, enviaPelaMensagemDoCrm } from "@/lib/inbox/arquivar-conversa";
import { validateRequest } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

interface RouteCtx {
  params: Promise<{ id: string }>;
}

const archiveConversationSchema = z.object({
  desfecho: z.enum(["won", "lost"]),
  /** Obrigatório quando `desfecho = "lost"`; a rota devolve 422 `lost_reason_required` sem ele. */
  lost_reason: z.string().max(500).optional(),
  /** A caixa "Enviar despedida" da tela. Só vale no perdido. Ausente = marcada. */
  send_farewell: z.boolean().optional(),
});

export async function POST(req: NextRequest, ctx: RouteCtx): Promise<Response> {
  const requestId = randomUUID();
  const { id } = await ctx.params;
  const supabase = await createClient();

  // spec 13 §4: escrita é agent+ (viewer é read-only).
  const authz = await requireRole("agent", { requestId, resource: "conversations" });
  if (!authz.ok) return authz.response;

  try {
    const input = await validateRequest(archiveConversationSchema, req);
    if (input.desfecho === "lost" && !input.lost_reason?.trim()) {
      return fail("lost_reason_required", "Informe o motivo da perda.", 422, { requestId });
    }

    const handlerCtx = {
      organization_id: authz.org.orgId,
      actor: { type: "user" as const, id: authz.user.id },
      requestId,
    };
    const resultado = await arquivaComDesfecho(
      supabase,
      handlerCtx,
      {
        conversationId: id,
        desfecho: input.desfecho,
        motivo: input.lost_reason,
        despedida: input.send_farewell ?? true,
      },
      enviaPelaMensagemDoCrm(supabase, handlerCtx),
    );
    if (!resultado) {
      return fail("not_found", "Conversa não encontrada.", 404, { requestId });
    }

    return ok(
      {
        conversation: resultado.conversa,
        negocios_encerrados: resultado.negociosEncerrados,
        despedida: resultado.despedida,
      },
      { requestId },
    );
  } catch (err) {
    if (err instanceof ApiError) {
      const fieldErrors = (err.details as { fieldErrors?: Record<string, unknown> } | undefined)?.fieldErrors;
      if (err.code === "validation_error" && fieldErrors && "lost_reason" in fieldErrors) {
        return fail("lost_reason_required", "Informe o motivo da perda.", 422, { requestId });
      }
      return fail(err.code, err.message, err.status, {
        details: err.details as Record<string, unknown> | undefined,
        requestId,
      });
    }
    throw err;
  }
}
