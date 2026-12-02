import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { arquivaComDesfecho } from "@/lib/inbox/arquivar-conversa";
import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";

vi.mock("@/lib/auth/require-role", () => ({ requireRole: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/inbox/arquivar-conversa", () => ({
  arquivaComDesfecho: vi.fn(),
  enviaPelaMensagemDoCrm: vi.fn(() => vi.fn()),
}));

const USER_ID = "11111111-1111-4111-8111-111111111111";
const ORG_ID = "22222222-2222-4222-8222-222222222222";
const CONV_ID = "33333333-3333-4333-8333-333333333333";

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(requireRole).mockResolvedValue({
    ok: true,
    user: { id: USER_ID },
    org: { orgId: ORG_ID },
  } as never);
  vi.mocked(createClient).mockResolvedValue({ from: vi.fn() } as never);
  vi.mocked(arquivaComDesfecho).mockResolvedValue({
    conversa: { id: CONV_ID, status: "closed" },
    despedida: { situacao: "enviada" },
    negociosEncerrados: 1,
  } as never);
});

function request(body: unknown): NextRequest {
  return new NextRequest(`http://localhost/api/v1/conversations/${CONV_ID}/archive`, {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
    headers: { "content-type": "application/json" },
  });
}

async function chama(body: unknown): Promise<Response> {
  const { POST } = await import("./route");
  return POST(request(body), { params: Promise.resolve({ id: CONV_ID }) });
}

describe("POST /api/v1/conversations/[id]/archive", () => {
  it("perdido sem motivo: 422 lost_reason_required e nada é arquivado", async () => {
    const r = await chama({ desfecho: "lost" });
    expect(r.status).toBe(422);
    await expect(r.json()).resolves.toMatchObject({ error: { code: "lost_reason_required" } });
    expect(arquivaComDesfecho).not.toHaveBeenCalled();
  });

  it("perdido com motivo só de espaços também é recusado", async () => {
    const r = await chama({ desfecho: "lost", lost_reason: "   " });
    expect(r.status).toBe(422);
    expect(arquivaComDesfecho).not.toHaveBeenCalled();
  });

  it("desfecho desconhecido é recusado", async () => {
    const r = await chama({ desfecho: "talvez" });
    expect(r.status).toBe(422);
    expect(arquivaComDesfecho).not.toHaveBeenCalled();
  });

  it("body malformado segue sendo erro de JSON", async () => {
    const r = await chama("{");
    expect(r.status).toBe(400);
  });

  it("perdido: a despedida vem MARCADA quando a tela não diz nada", async () => {
    const r = await chama({ desfecho: "lost", lost_reason: "price" });
    expect(r.status).toBe(200);
    expect(arquivaComDesfecho).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ organization_id: ORG_ID, actor: { type: "user", id: USER_ID } }),
      { conversationId: CONV_ID, desfecho: "lost", motivo: "price", despedida: true },
      expect.any(Function),
    );
    const corpo = (await r.json()) as { data: { despedida: unknown; negocios_encerrados: number } };
    expect(corpo.data.despedida).toEqual({ situacao: "enviada" });
    expect(corpo.data.negocios_encerrados).toBe(1);
  });

  it("perdido com a caixa desmarcada: send_farewell=false chega como despedida=false", async () => {
    await chama({ desfecho: "lost", lost_reason: "price", send_farewell: false });
    expect(arquivaComDesfecho).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      expect.objectContaining({ despedida: false }),
      expect.any(Function),
    );
  });

  it("ganho: aceita sem motivo", async () => {
    const r = await chama({ desfecho: "won" });
    expect(r.status).toBe(200);
    expect(arquivaComDesfecho).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      expect.objectContaining({ desfecho: "won" }),
      expect.any(Function),
    );
  });

  it("conversa que não existe (ou que a RLS esconde): 404", async () => {
    vi.mocked(arquivaComDesfecho).mockResolvedValueOnce(null);
    const r = await chama({ desfecho: "won" });
    expect(r.status).toBe(404);
  });

  it("sem permissão (viewer): devolve a resposta do requireRole e não toca em nada", async () => {
    const negado = new Response("{}", { status: 403 });
    vi.mocked(requireRole).mockResolvedValueOnce({ ok: false, response: negado } as never);
    const r = await chama({ desfecho: "won" });
    expect(r.status).toBe(403);
    expect(arquivaComDesfecho).not.toHaveBeenCalled();
  });
});
