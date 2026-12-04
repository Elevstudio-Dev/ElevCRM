/**
 * GET /api/v1/conversations/[id]/calls — as ligações do WhatsApp desta conversa, na ordem em que aconteceram.
 *
 * A tabela (`conversation_calls`, migration 0238) é escrita pelo webhook do canal de WhatsApp; esta rota só lê, com o cliente do
 * USUÁRIO — a RLS herda a visibilidade da conversa, então quem não enxerga a conversa recebe lista vazia, não erro.
 * Mesma confirmação das outras rotas de conversa: 404 honesto para conversa de outra organização.
 *
 * O WhatsApp não informa duração nem ligação feita por nós (ver o leitor de ligações do canal): o que sai daqui é só
 * "quem ligou, quando, voz ou vídeo e como terminou até onde se sabe".
 */
import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";

import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

/** Teto de ligações devolvidas: uma conversa com mais que isso já é caso de abuso, e a tela não precisa do resto. */
const LIMITE = 200;

export async function GET(_req: NextRequest, { params }: RouteParams): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("agent", { requestId, resource: "conversation_calls" });
  if (!authz.ok) return authz.response;
  const { org } = authz;
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return fail("not_found", "Conversa não encontrada.", 404, { requestId });

  const supabase = await createClient();
  const { data: conversation } = await supabase
    .from("conversations")
    .select("id")
    .eq("id", id)
    .eq("organization_id", org.orgId)
    .maybeSingle();
  if (!conversation) return fail("not_found", "Conversa não encontrada.", 404, { requestId });

  const { data, error } = await supabase
    .from("conversation_calls")
    .select("id, is_video, outcome, started_at")
    .eq("conversation_id", id)
    .eq("organization_id", org.orgId)
    .order("started_at", { ascending: true })
    .limit(LIMITE);
  if (error) return fail("internal_error", "Erro ao listar as ligações.", 500, { requestId });

  return ok(data ?? [], { requestId });
}
