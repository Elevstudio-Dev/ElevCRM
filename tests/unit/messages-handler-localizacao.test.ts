import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { sendMessageHandler } from "@/app/api/v1/messages/_handler";
import type { HandlerCtx } from "@/lib/api/handlers/types";
import { sendMessageSchema } from "@/lib/schemas";
import type { SendMessageInput } from "@/lib/schemas";

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({ storage: { from: () => ({ createSignedUrl: vi.fn() }) } }),
}));
vi.mock("@/lib/audit", () => ({ audit: vi.fn(async () => {}) }));

/**
 * ENVIAR LOCALIZAÇÃO — do handler de envio até o corpo que chega ao WAHA (falso).
 *
 * O ponto vai como `POST /api/sendLocation` (latitude, longitude e, se houver, `title`). A linha que o CRM guarda
 * leva a coordenada em `metadata.location` (é o que a bolha lê) e o nome do lugar no corpo (é o que a lista mostra).
 * Canal que não sabe mandar ponto no mapa recusa com 422 — mandar "-8.04, -34.87" como texto seria entregar outra coisa.
 *
 * ⚠️ O WAHA aqui é um `fetch` falso: o corpo está conforme a documentação do WAHA, mas NÃO foi provado com um
 * aparelho de verdade.
 */

const ORG = "11111111-1111-4111-8111-111111111111";
const CONV = "22222222-2222-4222-8222-222222222222";
const CONTACT = "33333333-3333-4333-8333-333333333333";
const SESSION = "44444444-4444-4444-8444-444444444444";
const USER = "55555555-5555-4555-8555-555555555555";

type Row = Record<string, unknown>;
let provider = "waha";
let mensagens: Row[] = [];

function conversationRow(): Row {
  return {
    id: CONV,
    organization_id: ORG,
    contact_id: CONTACT,
    channel_session_id: SESSION,
    is_group: false,
    group_chat_id: null,
    contacts: { phone_number: "+5531999998888", wa_identity: null, is_blocked: false },
    channel_sessions: { provider, waha_session_name: "default", status: "WORKING" },
  };
}

function makeSupabase() {
  const from = (table: string) => {
    if (table === "conversations") {
      return {
        select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: conversationRow(), error: null }) }) }),
        update: () => ({ eq: async () => ({ error: null }) }),
      };
    }
    if (table === "contacts") {
      const cadeia: Record<string, unknown> = {
        eq: () => cadeia,
        then: (r: (v: { error: null }) => unknown) => Promise.resolve({ error: null }).then(r),
      };
      return { update: () => cadeia } as never;
    }
    if (table !== "messages") throw new Error(`fake: tabela inesperada '${table}'`);
    return {
      insert: (row: Row) => {
        const nova: Row = { id: `msg-${mensagens.length + 1}`, external_id: null, ack: null, error_code: null, error_message: null, ...row };
        mensagens.push(nova);
        return { select: () => ({ single: async () => ({ data: { ...nova }, error: null }) }) };
      },
      update: (patch: Row) => {
        const filtros: Array<(r: Row) => boolean> = [];
        const q = {
          eq(col: string, val: unknown) {
            filtros.push((r) => r[col] === val);
            return q;
          },
          select: () => ({
            maybeSingle: async () => {
              const alvos = mensagens.filter((r) => filtros.every((f) => f(r)));
              alvos.forEach((r) => Object.assign(r, patch));
              return { data: alvos[0] ? { ...alvos[0] } : null, error: null };
            },
          }),
        };
        return q;
      },
      delete: () => {
        const q = {
          eq: () => q,
          neq: () => q,
          in: () => q,
          then: (r: (v: { error: null }) => unknown) => Promise.resolve({ error: null }).then(r),
        };
        return q;
      },
    };
  };
  return { from, rpc: async () => ({ error: null }) } as unknown as SupabaseClient;
}

const ctx: HandlerCtx = { organization_id: ORG, actor: { type: "user", id: USER }, requestId: "req-1" };

function entrada(over: Record<string, unknown>): SendMessageInput {
  return sendMessageSchema.parse({ conversation_id: CONV, type: "location", ...over });
}

let corpoEnviadoAoWaha: Record<string, unknown> | null = null;
let chamouOWaha = false;

beforeEach(() => {
  provider = "waha";
  mensagens = [];
  corpoEnviadoAoWaha = null;
  chamouOWaha = false;
  vi.stubEnv("WAHA_API_BASE_URL", "http://localhost:3030");
  vi.stubEnv("WAHA_API_KEY", "hash123");
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: unknown, init?: { body?: string }) => {
      if (String(url).endsWith("/api/sendLocation")) {
        chamouOWaha = true;
        corpoEnviadoAoWaha = JSON.parse(init?.body ?? "{}") as Record<string, unknown>;
      }
      return new Response(JSON.stringify({ id: { id: "3EB0LOC" } }), { status: 200 });
    }),
  );
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("enviar localização", () => {
  it("o WAHA recebe latitude, longitude e título; o CRM guarda a coordenada em metadata.location e o nome no corpo", async () => {
    const msg = await sendMessageHandler(
      makeSupabase(),
      ctx,
      entrada({ location: { latitude: -8.0476, longitude: -34.877, name: "Clínica Centro" } }),
    );

    expect(chamouOWaha).toBe(true);
    expect(corpoEnviadoAoWaha).toMatchObject({
      session: "default",
      latitude: -8.0476,
      longitude: -34.877,
      title: "Clínica Centro",
    });
    expect(mensagens[0]!.type).toBe("location");
    expect(mensagens[0]!.body).toBe("Clínica Centro");
    expect(mensagens[0]!.metadata).toMatchObject({
      location: { latitude: -8.0476, longitude: -34.877, name: "Clínica Centro", live: false },
    });
    expect(msg.status).toBe("sent");
  });

  it("sem nome: nenhum título vai ao WAHA e o corpo cai para '[location]' na lista", async () => {
    await sendMessageHandler(makeSupabase(), ctx, entrada({ location: { latitude: -8.05, longitude: -34.88 } }));
    expect(corpoEnviadoAoWaha).not.toHaveProperty("title");
    expect(mensagens[0]!.metadata).toMatchObject({ location: { latitude: -8.05, longitude: -34.88, name: null } });
  });

  it("canal que não envia localização é RECUSADO (422): nada é gravado e o WAHA não é chamado", async () => {
    provider = "meta_cloud";
    await expect(
      sendMessageHandler(makeSupabase(), ctx, entrada({ location: { latitude: -8.05, longitude: -34.88 } })),
    ).rejects.toMatchObject({ status: 422 });
    expect(mensagens).toHaveLength(0);
    expect(chamouOWaha).toBe(false);
  });

  it("o ponto (0, 0), coordenada fora da faixa e localização ausente são recusados já no schema", () => {
    expect(() => entrada({ location: { latitude: 0, longitude: 0 } })).toThrow();
    expect(() => entrada({ location: { latitude: 91, longitude: 10 } })).toThrow();
    expect(() => entrada({ location: { latitude: 10, longitude: 181 } })).toThrow();
    expect(() => entrada({})).toThrow();
  });

  it("`metadata.location` mandado pelo cliente NÃO vale numa mensagem de texto: o servidor é quem grava", async () => {
    await sendMessageHandler(
      makeSupabase(),
      ctx,
      sendMessageSchema.parse({
        conversation_id: CONV,
        type: "text",
        body: "oi",
        metadata: { location: { latitude: 1, longitude: 2 }, outra: "coisa" },
      }),
    );
    expect((mensagens[0]!.metadata as Record<string, unknown>).location).toBeUndefined();
    expect(mensagens[0]!.metadata).toMatchObject({ outra: "coisa" });
    expect(chamouOWaha).toBe(false);
  });
});
