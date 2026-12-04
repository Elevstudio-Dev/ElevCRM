/**
 * PATCH /api/v1/messages/[id] — corrige o texto de uma mensagem que a equipe já enviou (handler em ../_editar.ts).
 *
 * Só o texto muda (`{ body }`). Quem pode e quando pode é de `lib/messaging/editar.ts`; este arquivo só autentica,
 * valida o formato e traduz o erro.
 */
import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";

import { ApiError } from "@/lib/api/types";
import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { editMessageSchema, validateRequest } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";

import { editMessageHandler } from "../_editar";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function PATCH(req: NextRequest, { params }: RouteParams): Promise<Response> {
  const requestId = randomUUID();
  // Escrita é agent+ (viewer é só leitura), como o envio.
  const authz = await requireRole("agent", { requestId, resource: "messages" });
  if (!authz.ok) return authz.response;
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return fail("not_found", "Mensagem não encontrada.", 404, { requestId });

  let input;
  try {
    input = await validateRequest(editMessageSchema, req);
  } catch (err) {
    if (err instanceof ApiError) {
      return fail(err.code, err.message, err.status, {
        details: err.details as Record<string, unknown> | undefined,
        requestId,
      });
    }
    throw err;
  }

  const supabase = await createClient();
  try {
    const message = await editMessageHandler(
      supabase,
      { organization_id: authz.org.orgId, actor: { type: "user", id: authz.user.id }, requestId },
      id,
      input.body,
    );
    return ok(message, { requestId });
  } catch (err) {
    if (err instanceof ApiError) return fail(err.code, err.message, err.status, { requestId });
    throw err;
  }
}
