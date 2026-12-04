import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/audit", () => ({ audit: vi.fn(async () => undefined) }));

const editMessage = vi.fn(async (_p: unknown) => undefined);
let adapterEdita = true;
vi.mock("@/lib/channels", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/channels")>();
  return {
    ...real,
    getAdapter: () => ({
      resolveRecipient: () => "5581999990000@c.us",
      isConfigured: () => true,
      ...(adapterEdita ? { editMessage } : {}),
    }),
  };
});

import { editMessageHandler } from "@/app/api/v1/messages/_editar";
import { audit } from "@/lib/audit";

/**
 * EDITAR UMA MENSAGEM JÁ ENVIADA — a ordem que protege o cliente e o histórico:
 * conferir que pode → pedir ao CANAL → só se ele aceitou, gravar. O CRM nunca diz "editada" sobre algo que o
 * WhatsApp recusou.
 */
const AGORA = new Date("2026-12-03T15:00:00.000Z");
const CTX = { organization_id: "org-1", actor: { type: "user" as const, id: "user-1" }, requestId: "req-1", agora: AGORA };

function linha(sobre: Record<string, unknown> = {}) {
  return {
    id: "msg-1",
    organization_id: "org-1",
    conversation_id: "conv-1",
    type: "text",
    direction: "outbound",
    status: "sent",
    body: "Consulta às 14h",
    sent_at: new Date(AGORA.getTime() - 3 * 60_000).toISOString(),
    revoked_at: null,
    external_id: "true_5581999990000@c.us_ABC",
    metadata: null,
    conversations: {
      is_group: false,
      group_chat_id: null,
      contacts: { phone_number: "+5581999990000", wa_identity: "phone:+5581999990000", wa_lid: null },
      channel_sessions: { provider: "waha", status: "WORKING", waha_session_name: "s1", id: "sess-1" },
    },
    ...sobre,
  };
}

/** Supabase de mentira: devolve a linha pedida e registra o que foi escrito. */
function banco(lida: unknown, opts: { falhaNoUpdate?: boolean } = {}) {
  const updates: Array<{ tabela: string; valores: Record<string, unknown> }> = [];
  const from = (tabela: string) => {
    const q: Record<string, unknown> = {};
    const encadeia = () => q;
    q.select = encadeia;
    q.eq = encadeia;
    q.maybeSingle = async () => ({ data: lida, error: null });
    q.update = (valores: Record<string, unknown>) => {
      updates.push({ tabela, valores });
      return q;
    };
    q.single = async () =>
      opts.falhaNoUpdate
        ? { data: null, error: { message: "boom" } }
        : { data: { ...(lida as object), ...(updates.at(-1)?.valores ?? {}) }, error: null };
    // `await supabase.from("conversations").update(...).eq()...` (sem terminal)
    q.then = (ok: (v: unknown) => unknown) => Promise.resolve(ok({ data: null, error: null }));
    return q;
  };
  return { supabase: { from } as never, updates };
}

beforeEach(() => {
  editMessage.mockReset();
  editMessage.mockResolvedValue(undefined);
  adapterEdita = true;
  vi.mocked(audit).mockClear();
});

describe("editMessageHandler", () => {
  it("o canal aceitou: grava o texto novo, o carimbo e guarda o texto antigo", async () => {
    const { supabase, updates } = banco(linha());
    const m = await editMessageHandler(supabase, CTX, "msg-1", "  Consulta às 15h  ");

    expect(editMessage).toHaveBeenCalledTimes(1);
    expect(editMessage.mock.calls[0]![0]).toMatchObject({ text: "Consulta às 15h", externalId: "true_5581999990000@c.us_ABC" });
    const gravada = updates.find((u) => u.tabela === "messages")!.valores;
    expect(gravada.body).toBe("Consulta às 15h");
    expect(gravada.edited_at).toBe(AGORA.toISOString());
    expect((gravada.metadata as { edicoes: Array<{ texto_anterior: string }> }).edicoes[0]!.texto_anterior).toBe("Consulta às 14h");
    expect((m as unknown as { body: string }).body).toBe("Consulta às 15h");
    // A prévia da lista só muda se esta for a última mensagem (o `.eq("last_message_id")` do handler).
    expect(updates.some((u) => u.tabela === "conversations" && u.valores.last_message_preview === "Consulta às 15h")).toBe(true);
  });

  it("a auditoria não leva o texto da mensagem", async () => {
    const { supabase } = banco(linha());
    await editMessageHandler(supabase, CTX, "msg-1", "Consulta às 15h");
    const chamada = vi.mocked(audit).mock.calls[0]![0];
    expect(chamada.action).toBe("message.edited");
    expect(JSON.stringify(chamada)).not.toContain("Consulta");
  });

  it("o canal RECUSOU: nada é gravado e o erro sobe com a instrução", async () => {
    editMessage.mockRejectedValue(new Error("WAHA 500"));
    const { supabase, updates } = banco(linha());
    await expect(editMessageHandler(supabase, CTX, "msg-1", "Consulta às 15h")).rejects.toMatchObject({ status: 502 });
    expect(updates).toEqual([]);
  });

  it("janela de 15 minutos fechada: nem pergunta ao canal", async () => {
    const velha = linha({ sent_at: new Date(AGORA.getTime() - 16 * 60_000).toISOString() });
    const { supabase, updates } = banco(velha);
    await expect(editMessageHandler(supabase, CTX, "msg-1", "outro")).rejects.toMatchObject({ status: 422 });
    expect(editMessage).not.toHaveBeenCalled();
    expect(updates).toEqual([]);
  });

  it("mensagem do cliente, ou que nunca saiu, não se edita", async () => {
    for (const sobre of [{ direction: "inbound" }, { status: "failed" }, { external_id: null }]) {
      const { supabase } = banco(linha(sobre));
      await expect(editMessageHandler(supabase, CTX, "msg-1", "outro")).rejects.toMatchObject({ status: 422 });
    }
    expect(editMessage).not.toHaveBeenCalled();
  });

  it("texto vazio, igual ao atual, ou mensagem inexistente / de outra organização", async () => {
    const { supabase } = banco(linha());
    await expect(editMessageHandler(supabase, CTX, "msg-1", "   ")).rejects.toMatchObject({ status: 422 });
    await expect(editMessageHandler(supabase, CTX, "msg-1", "Consulta às 14h")).rejects.toMatchObject({ status: 422 });
    const vazio = banco(null);
    await expect(editMessageHandler(vazio.supabase, CTX, "msg-1", "novo")).rejects.toMatchObject({ status: 404 });
    expect(editMessage).not.toHaveBeenCalled();
  });

  it("canal desconectado: 409 sem tentar editar", async () => {
    const off = linha({
      conversations: { ...linha().conversations, channel_sessions: { provider: "waha", status: "STOPPED", id: "sess-1" } },
    });
    const { supabase } = banco(off);
    await expect(editMessageHandler(supabase, CTX, "msg-1", "novo")).rejects.toMatchObject({ status: 409 });
    expect(editMessage).not.toHaveBeenCalled();
  });

  it("o canal editou mas o CRM não conseguiu gravar: o erro diz isso, não 'falhou'", async () => {
    const { supabase } = banco(linha(), { falhaNoUpdate: true });
    await expect(editMessageHandler(supabase, CTX, "msg-1", "Consulta às 15h")).rejects.toMatchObject({
      status: 500,
      message: expect.stringContaining("editada no WhatsApp"),
    });
  });
});
