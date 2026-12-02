import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it, vi } from "vitest";

import {
  MENSAGEM_DE_INBOUND_MAIS_NOVA,
  ULTIMA_INBOUND_SQL,
  inboundMaisNovaQue,
} from "@/lib/agent-engine/agent/inbound-mais-nova";

/**
 * A trava do rascunho velho (`inbound-mais-nova.ts`): antes de cada envio, o turno confere se a
 * mensagem que o disparou ainda é a última do cliente. O turno completo, com o motor de verdade, é
 * provado em `tests/invariants/inbound-mais-nova-no-turno.test.ts`; aqui ficam as regras pequenas.
 */

const RAIZ = resolve(__dirname, "../..");
const TENANT = "11111111-1111-4111-8111-111111111111";
const CONVERSA = "22222222-2222-4222-8222-222222222222";
const MINHA = "33333333-3333-4333-8333-333333333333";
const NOVA = "44444444-4444-4444-8444-444444444444";

const normaliza = (s: string) => s.replace(/\s+/g, " ").trim();

function poolCom(rows: Array<{ id: string }>) {
  return { query: vi.fn().mockResolvedValue({ rows }) } as unknown as Parameters<typeof inboundMaisNovaQue>[0] & {
    query: ReturnType<typeof vi.fn>;
  };
}

describe("inboundMaisNovaQue", () => {
  it("a mensagem do turno ainda é a última: não há mensagem mais nova", async () => {
    const pool = poolCom([{ id: MINHA }]);
    expect(await inboundMaisNovaQue(pool, { tenantId: TENANT, conversationId: CONVERSA, inboundMessageId: MINHA })).toBeNull();
  });

  it("outra mensagem é a última: devolve o id dela", async () => {
    const pool = poolCom([{ id: NOVA }]);
    expect(await inboundMaisNovaQue(pool, { tenantId: TENANT, conversationId: CONVERSA, inboundMessageId: MINHA })).toBe(NOVA);
  });

  it("conversa sem nenhuma mensagem do cliente: nada a esperar (não descarta o envio)", async () => {
    const pool = poolCom([]);
    expect(await inboundMaisNovaQue(pool, { tenantId: TENANT, conversationId: CONVERSA, inboundMessageId: MINHA })).toBeNull();
  });

  it("consulta pela organização e pela conversa, nessa ordem", async () => {
    const pool = poolCom([{ id: MINHA }]);
    await inboundMaisNovaQue(pool, { tenantId: TENANT, conversationId: CONVERSA, inboundMessageId: MINHA });
    expect(pool.query).toHaveBeenCalledWith(ULTIMA_INBOUND_SQL, [TENANT, CONVERSA]);
  });

  it("falha ABERTA: erro de leitura não cala o cliente — devolve null e avisa quem chamou", async () => {
    const erro = new Error("conexão caiu");
    const pool = { query: vi.fn().mockRejectedValue(erro) } as unknown as Parameters<typeof inboundMaisNovaQue>[0];
    const aviso = vi.fn();
    expect(
      await inboundMaisNovaQue(pool, { tenantId: TENANT, conversationId: CONVERSA, inboundMessageId: MINHA }, aviso),
    ).toBeNull();
    expect(aviso).toHaveBeenCalledWith(erro);
  });
});

describe("a régua de 'última mensagem' é UMA só", () => {
  it("a SQL da trava é a mesma do anti-backlog do drain (se divergirem, uma mensagem fica sem resposta)", () => {
    const drain = normaliza(readFileSync(resolve(RAIZ, "lib/agent-engine/edge/crm/drain.ts"), "utf8"));
    expect(drain).toContain(normaliza(ULTIMA_INBOUND_SQL));
  });
});

describe("o que o modelo lê", () => {
  it("manda encerrar o turno sem escrever e diz quem responde — nunca vira silêncio sem explicação", () => {
    expect(MENSAGEM_DE_INBOUND_MAIS_NOVA).toMatch(/NÃO envie/);
    expect(MENSAGEM_DE_INBOUND_MAIS_NOVA).toMatch(/encerre o turno/);
    expect(MENSAGEM_DE_INBOUND_MAIS_NOVA).toMatch(/já está na fila/);
  });
});

describe("só o turno que nasce de mensagem do cliente confere", () => {
  const fonte = readFileSync(resolve(RAIZ, "lib/agent-engine/agent/inbound-turn.ts"), "utf8");

  it("o handler de inbound_turn passa a mensagem que o disparou", () => {
    expect(fonte).toMatch(/inboundMessageId: payload\.inbound_message_id/);
  });

  it("follow-up e resposta de caso NÃO passam (não há mensagem do cliente para esperar)", () => {
    for (const arq of ["followup-turn.ts", "case-reply-turn.ts"]) {
      const f = readFileSync(resolve(RAIZ, "lib/agent-engine/agent", arq), "utf8");
      expect(f, arq).not.toMatch(/inboundMessageId/);
    }
  });

  it("a conferência vem ANTES do gate de envio, dentro do send_message", () => {
    const conf = fonte.indexOf("inboundMaisNovaQue(");
    const gate = fonte.indexOf("runBeforeSend(beforeSendArgs)");
    expect(conf).toBeGreaterThan(0);
    expect(gate).toBeGreaterThan(conf);
  });
});
