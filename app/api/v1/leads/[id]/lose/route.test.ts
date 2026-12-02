import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { requireRole } from "@/lib/auth/require-role";
import { arquivaConversasDoContato } from "@/lib/inbox/arquivar-conversa";
import { encerraDemanda } from "@/lib/leads/encerramento";
import { createClient } from "@/lib/supabase/server";

vi.mock("@/lib/auth/require-role", () => ({ requireRole: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/audit", () => ({ audit: vi.fn(async () => undefined) }));
vi.mock("@/lib/leads/encerramento", () => ({ encerraDemanda: vi.fn() }));
vi.mock("@/lib/inbox/arquivar-conversa", () => ({
  arquivaConversasDoContato: vi.fn(async () => []),
  enviaPelaMensagemDoCrm: vi.fn(() => vi.fn()),
}));
vi.mock("@/lib/leads/activity-emitter", () => ({
  emitLeadActivity: vi.fn(async () => ({ ok: true })),
}));
vi.mock("@/lib/leads/activity-write-failure", () => ({
  registraFalhaDeAtividade: vi.fn(async () => undefined),
}));

const USER_ID = "11111111-1111-4111-8111-111111111111";
const ORG_ID = "22222222-2222-4222-8222-222222222222";
const LEAD_ID = "33333333-3333-4333-8333-333333333333";
const CONTACT_ID = "44444444-4444-4444-8444-444444444444";

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(requireRole).mockResolvedValue({
    ok: true,
    user: { id: USER_ID },
    org: { orgId: ORG_ID },
  } as never);
  vi.mocked(createClient).mockResolvedValue({ from: vi.fn() } as never);
  vi.mocked(encerraDemanda).mockResolvedValue({ lead: { id: LEAD_ID, contact_id: CONTACT_ID }, jaEstava: false });
  vi.mocked(arquivaConversasDoContato).mockResolvedValue([]);
});

function request(body: string): NextRequest {
  return new NextRequest(`http://localhost/api/v1/leads/${LEAD_ID}/lose`, {
    method: "POST",
    body,
    headers: { "content-type": "application/json" },
  });
}

describe("POST /api/v1/leads/[id]/lose", () => {
  it("retorna lost_reason_required para body sem motivo", async () => {
    const { POST } = await import("./route");

    const response = await POST(request("{}"), { params: Promise.resolve({ id: LEAD_ID }) });

    expect(response.status).toBe(422);
    await expect(response.json()).resolves.toMatchObject({
      error: { code: "lost_reason_required" },
    });
  });

  it("mantém body malformado como erro de JSON", async () => {
    const { POST } = await import("./route");

    const response = await POST(request("{"), { params: Promise.resolve({ id: LEAD_ID }) });

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      error: { code: "body_malformed" },
    });
  });

  it("perder arquiva as conversas do contato e despede (caixa marcada por padrão)", async () => {
    const { POST } = await import("./route");
    const response = await POST(request(JSON.stringify({ lost_reason: "price" })), {
      params: Promise.resolve({ id: LEAD_ID }),
    });

    expect(response.status).toBe(200);
    expect(arquivaConversasDoContato).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ organization_id: ORG_ID }),
      CONTACT_ID,
      true,
      expect.any(Function),
    );
  });

  it("caixa desmarcada: arquiva a conversa mas NÃO despede (send_farewell=false)", async () => {
    const { POST } = await import("./route");
    await POST(request(JSON.stringify({ lost_reason: "price", send_farewell: false })), {
      params: Promise.resolve({ id: LEAD_ID }),
    });

    expect(arquivaConversasDoContato).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      CONTACT_ID,
      false,
      expect.any(Function),
    );
  });

  it("negócio que JÁ estava perdido: repetir o pedido não arquiva nem despede de novo", async () => {
    vi.mocked(encerraDemanda).mockResolvedValueOnce({
      lead: { id: LEAD_ID, contact_id: CONTACT_ID },
      jaEstava: true,
    });
    const { POST } = await import("./route");
    const response = await POST(request(JSON.stringify({ lost_reason: "price" })), {
      params: Promise.resolve({ id: LEAD_ID }),
    });

    expect(response.status).toBe(200);
    expect(arquivaConversasDoContato).not.toHaveBeenCalled();
  });

  it("negócio sem contato: perde normalmente e não há conversa para arquivar", async () => {
    vi.mocked(encerraDemanda).mockResolvedValueOnce({ lead: { id: LEAD_ID, contact_id: null }, jaEstava: false });
    const { POST } = await import("./route");
    const response = await POST(request(JSON.stringify({ lost_reason: "price" })), {
      params: Promise.resolve({ id: LEAD_ID }),
    });

    expect(response.status).toBe(200);
    expect(arquivaConversasDoContato).not.toHaveBeenCalled();
  });

  it("a resposta continua sendo o negócio (a tela do funil lê `data` como lead) e acrescenta o que houve com as conversas", async () => {
    vi.mocked(arquivaConversasDoContato).mockResolvedValueOnce([
      { conversationId: "c1", despedida: { situacao: "enviada" } },
    ]);
    const { POST } = await import("./route");
    const response = await POST(request(JSON.stringify({ lost_reason: "price" })), {
      params: Promise.resolve({ id: LEAD_ID }),
    });

    const corpo = (await response.json()) as { data: Record<string, unknown> };
    expect(corpo.data.id).toBe(LEAD_ID);
    expect(corpo.data.conversas_arquivadas).toEqual([
      { conversationId: "c1", despedida: { situacao: "enviada" } },
    ]);
  });
});
