import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/audit", () => ({ audit: vi.fn() }));
vi.mock("@/lib/waha/nome-do-grupo", () => ({ nomearGrupoSeFaltar: vi.fn(async () => "x") }));

import { dispatchWahaEvent, type WahaEnvelope } from "@/lib/waha/ingest";

/**
 * A LIGAÇÃO DO CLIENTE APARECE NA CONVERSA — entrando pelo caminho de produção (`dispatchWahaEvent`).
 *
 * O banco de mentira implementa as duas regras de que o desfecho depende: a chave única
 * (organização, id da ligação) — que faz a reentrega não duplicar e a corrida cair em 23505 — e os filtros de
 * `contacts`/`conversations` que ligam o número à conversa.
 */
interface Linha {
  [k: string]: unknown;
}
let contacts: Linha[];
let conversations: Linha[];
let calls: Linha[];
let corridaNoInsert = false;

function tabela(nome: string) {
  const linhas = () => (nome === "contacts" ? contacts : nome === "conversations" ? conversations : calls);
  const filtros: Array<[string, unknown]> = [];
  let aoAtualizar: Linha | null = null;
  const casadas = () =>
    linhas().filter((l) => filtros.every(([c, v]) => (l[c] ?? null) === v));
  const q: Record<string, unknown> = {
    select: () => q,
    eq: (c: string, v: unknown) => (filtros.push([c, v]), q),
    is: (c: string, v: unknown) => (filtros.push([c, v]), q),
    order: () => q,
    limit: () => q,
    maybeSingle: async () => ({ data: casadas()[0] ?? null, error: null }),
    update: (valores: Linha) => ((aoAtualizar = valores), q),
    insert: async (linha: Linha) => {
      if (nome !== "conversation_calls") return { error: null };
      const duplicada = calls.some(
        (c) => c.organization_id === linha.organization_id && c.external_id === linha.external_id,
      );
      if (duplicada) return { error: { code: "23505", message: "duplicate" } };
      if (corridaNoInsert) {
        // O outro evento da mesma ligação entrou um instante antes de nós.
        corridaNoInsert = false;
        calls.push({ id: "call-corrida", ...linha, outcome: "received" });
        return { error: { code: "23505", message: "duplicate" } };
      }
      calls.push({ id: `call-${calls.length + 1}`, ...linha });
      return { error: null };
    },
    then: (ok: (v: unknown) => unknown) => {
      if (aoAtualizar) for (const l of casadas()) Object.assign(l, aoAtualizar);
      return Promise.resolve(ok({ data: aoAtualizar ? null : casadas(), error: null }));
    },
  };
  return q;
}
const admin = { from: (n: string) => tabela(n), rpc: vi.fn(async () => ({ data: null, error: null })) } as never;
const session = { id: "sess-1", organization_id: "org-1", waha_session_name: "s1" } as never;

function evento(event: string, payload: Record<string, unknown>): WahaEnvelope {
  return { event, session: "s1", payload: { id: "call-1", from: "5581999990000@c.us", timestamp: Math.floor(Date.now() / 1000), ...payload } } as never;
}

beforeEach(() => {
  contacts = [{ id: "ct-1", organization_id: "org-1", wa_identity: "phone:+5581999990000", is_merged_into: null }];
  conversations = [
    { id: "cv-1", organization_id: "org-1", contact_id: "ct-1", channel_session_id: "sess-1", is_group: false },
  ];
  calls = [];
  corridaNoInsert = false;
});

describe("ligação entrando pelo webhook", () => {
  it("a ligação de um contato com conversa vira uma linha, com o tipo (voz/vídeo)", async () => {
    await dispatchWahaEvent(admin, session, evento("call.received", { isVideo: true }), "r1");
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({
      organization_id: "org-1",
      conversation_id: "cv-1",
      contact_id: "ct-1",
      channel_session_id: "sess-1",
      external_id: "call-1",
      is_video: true,
      outcome: "received",
    });
  });

  it("o mesmo evento reentregue não duplica", async () => {
    await dispatchWahaEvent(admin, session, evento("call.received", {}), "r1");
    await dispatchWahaEvent(admin, session, evento("call.received", {}), "r2");
    expect(calls).toHaveLength(1);
  });

  it("tocou → atendida em outro aparelho → encerrada: continua atendida", async () => {
    await dispatchWahaEvent(admin, session, evento("call.received", {}), "r1");
    await dispatchWahaEvent(admin, session, evento("call.accepted", {}), "r2");
    expect(calls[0]!.outcome).toBe("accepted");
    await dispatchWahaEvent(admin, session, evento("call.rejected", {}), "r3");
    expect(calls[0]!.outcome).toBe("accepted");
  });

  it("encerrada ANTES do 'tocou' chegar (fora de ordem): o 'tocou' não a reabre", async () => {
    await dispatchWahaEvent(admin, session, evento("call.rejected", {}), "r1");
    await dispatchWahaEvent(admin, session, evento("call.received", {}), "r2");
    expect(calls).toHaveLength(1);
    expect(calls[0]!.outcome).toBe("rejected");
  });

  it("dois eventos correndo juntos: o que perde a corrida funde o desfecho em vez de sumir", async () => {
    corridaNoInsert = true;
    await dispatchWahaEvent(admin, session, evento("call.accepted", {}), "r1");
    expect(calls).toHaveLength(1);
    expect(calls[0]!.outcome).toBe("accepted");
  });

  it("quem nunca escreveu (sem contato) ou não tem conversa neste canal: descartada, sem criar nada", async () => {
    contacts = [];
    await dispatchWahaEvent(admin, session, evento("call.received", {}), "r1");
    expect(calls).toHaveLength(0);

    contacts = [{ id: "ct-1", organization_id: "org-1", wa_identity: "phone:+5581999990000", is_merged_into: null }];
    conversations = [];
    await dispatchWahaEvent(admin, session, evento("call.received", {}), "r2");
    expect(calls).toHaveLength(0);
    expect(contacts).toHaveLength(1);
  });

  it("ligação de grupo e contato de outra organização ficam de fora", async () => {
    await dispatchWahaEvent(admin, session, evento("call.received", { isGroup: true }), "r1");
    await dispatchWahaEvent(admin, { ...(session as object), organization_id: "org-2" } as never, evento("call.received", {}), "r2");
    expect(calls).toHaveLength(0);
  });

  it("número escondido (@lid) acha o contato pela identidade lid", async () => {
    contacts = [{ id: "ct-2", organization_id: "org-1", wa_identity: "lid:123456789", is_merged_into: null }];
    conversations = [{ id: "cv-2", organization_id: "org-1", contact_id: "ct-2", channel_session_id: "sess-1", is_group: false }];
    await dispatchWahaEvent(admin, session, evento("call.received", { from: "123456789@lid" }), "r1");
    expect(calls[0]).toMatchObject({ conversation_id: "cv-2", contact_id: "ct-2" });
  });

  it("evento de ligação malformado nunca derruba o webhook", async () => {
    await expect(
      dispatchWahaEvent(admin, session, { event: "call.received", session: "s1", payload: { id: "x" } } as never, "r1"),
    ).resolves.toBeUndefined();
    expect(calls).toHaveLength(0);
  });
});
