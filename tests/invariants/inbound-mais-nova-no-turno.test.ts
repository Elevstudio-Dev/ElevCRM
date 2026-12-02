import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import pg from "pg";

import type * as InboundTurn from "@/lib/agent-engine/agent/inbound-turn";
import type * as Providers from "@/lib/agent-engine/edge/llm/providers";
import type * as Queue from "@/lib/agent-engine/queue/queue";
import type * as ObsLogger from "@/lib/agent-engine/obs/logger";

/**
 * O turno COMPLETO descartando o rascunho velho — defeito medido na VPS (02/12): o cliente escreve
 * "Ok" e, segundos depois, "Ok obrigado". O job do segundo nasce com o primeiro JÁ RODANDO (o drain só
 * junta rajada enquanto o job está esperando na fila), e os dois turnos respondem à mesma coisa.
 *
 * Promessas:
 *   1. mensagem mais nova do cliente já na conversa quando o modelo manda → NADA sai, e o modelo lê
 *      `inbound_mais_nova` (erro de ensino) — não some em silêncio;
 *   2. a mensagem nova chega ENQUANTO o modelo escreve (o caso real) → nada sai;
 *   3. a nova chega entre a 1ª e a 2ª mensagem do mesmo turno → a 1ª fica (já saiu), a 2ª é descartada;
 *   4. quem ainda é a última mensagem do cliente responde como sempre (a trava não aperta o caso normal);
 *   5. turno que NÃO nasceu de mensagem do cliente (follow-up) não é afetado — coberto por não passar
 *      `inboundMessageId` (testado no unitário).
 *
 * Harness igual a `limite-de-envios-por-turno.test.ts`: handler real, modelo fake, canal que captura.
 */

const container = process.env.TEST_DB_CONTAINER;
if (!container) {
  throw new Error("TEST_DB_CONTAINER not set — rode via `pnpm test:db` (scripts/test-db.sh)");
}

process.env.NEXT_PUBLIC_SUPABASE_URL ??= "https://placeholder.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??= "placeholder-anon";
process.env.SUPABASE_SERVICE_ROLE_KEY ??= "placeholder-service";

const PORT = Number(process.env.TEST_DB_PORT ?? 54329);
const pool = new pg.Pool({
  connectionString: `postgresql://postgres:postgres@127.0.0.1:${PORT}/postgres`,
  max: 2,
});

const ORG = "dddddddd-7777-4000-8000-000000000001";
const SESSION = "dddddddd-7777-4000-8000-000000000003";
const id = (grupo: number, n: number) => `dddddddd-7777-4000-8${String(grupo).padStart(3, "0")}-${String(n).padStart(12, "0")}`;

interface EnvioCapturado {
  body: string;
}

type Modules = {
  createInboundTurnHandler: typeof InboundTurn.createInboundTurnHandler;
  queue: typeof Queue;
  createLogger: typeof ObsLogger.createLogger;
  createFakeRegistry: typeof Providers.createFakeRegistry;
};
let m: Modules;

let enviados: EnvioCapturado[] = [];
let resultadosVistos: unknown[] = [];

const CHECKPOINT = JSON.stringify({
  commitments: [],
  objections: [],
  next_action: null,
  rolling_summary: "turno de teste",
});

const USO = {
  inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 1, text: 1, reasoning: 0 },
};

interface Cenario {
  contato: string;
  conversa: string;
  /** a mensagem do cliente que dispara o turno. */
  msg: string;
}

/** Cada teste tem a SUA conversa: a mensagem nova de um não pode contaminar o outro. */
async function semear(n: number): Promise<Cenario> {
  const cenario = { contato: id(1, n), conversa: id(2, n), msg: id(3, n) };
  await pool.query(
    `insert into contacts (id, organization_id, name, phone_number)
     values ($1,$2,$3,$4) on conflict (id) do nothing`,
    [cenario.contato, ORG, `Lead Mais Nova ${n}`, `+551190000${String(n).padStart(4, "0")}`],
  );
  await pool.query(
    `insert into conversations (id, organization_id, contact_id, channel_session_id, status, is_group)
     values ($1,$2,$3,$4,'ai_handling',false) on conflict (id) do nothing`,
    [cenario.conversa, ORG, cenario.contato, SESSION],
  );
  await pool.query(
    `insert into messages (id, organization_id, conversation_id, channel_session_id, contact_id,
       type, direction, status, body, sent_via, sent_at)
     values ($1,$2,$3,$4,$5,'text','inbound','delivered','Ok','external_device', now() - interval '1 minute')
     on conflict (id) do nothing`,
    [cenario.msg, ORG, cenario.conversa, SESSION, cenario.contato],
  );
  return cenario;
}

/** Chega uma mensagem do cliente DEPOIS da que disparou o turno. */
async function chegaMensagemNova(c: Cenario, n: number): Promise<string> {
  const novaId = id(4, n);
  await pool.query(
    `insert into messages (id, organization_id, conversation_id, channel_session_id, contact_id,
       type, direction, status, body, sent_via, sent_at)
     values ($1,$2,$3,$4,$5,'text','inbound','delivered','Ok obrigado','external_device', now())
     on conflict (id) do nothing`,
    [novaId, ORG, c.conversa, SESSION, c.contato],
  );
  return novaId;
}

/**
 * Modelo fake que manda `n` mensagens seguidas e encerra. `antesDaChamada(k)` roda ANTES de o modelo
 * "escrever" a k-ésima mensagem (k começa em 1) — é onde a mensagem nova do cliente chega no meio do turno.
 */
function modeloQueManda(n: number, rotulo: string, antesDaChamada?: (k: number) => Promise<void>) {
  let chamadas = 0;
  return async (opts: { prompt?: unknown }) => {
    const msgs = (opts.prompt ?? []) as Array<{ role: string; content?: unknown }>;
    for (const msg of msgs) {
      if (!Array.isArray(msg.content)) continue;
      for (const parte of msg.content as Array<Record<string, unknown>>) {
        if (parte.type === "tool-result") resultadosVistos.push(parte.output ?? parte);
      }
    }
    if (chamadas < n) {
      chamadas += 1;
      await antesDaChamada?.(chamadas);
      return {
        content: [
          {
            type: "tool-call" as const,
            toolCallId: `c${chamadas}`,
            toolName: "send_message",
            input: JSON.stringify({ body: `resposta número ${chamadas} (${rotulo})` }),
          },
        ],
        finishReason: { unified: "tool-calls" as const, raw: undefined },
        usage: USO,
        warnings: [],
      };
    }
    return {
      content: [{ type: "text" as const, text: CHECKPOINT }],
      finishReason: { unified: "stop" as const, raw: undefined },
      usage: USO,
      warnings: [],
    };
  };
}

function montaHandler(doGenerate: unknown) {
  return m.createInboundTurnHandler({
    crmCfg: { supabase: {} as never },
    llmCfg: { anthropicApiKey: "fake" } as never,
    knobs: {
      historyLimit: 10,
      maxContextTokens: 1000,
      notesIndexMaxTokens: 500,
      maxSteps: 12,
      queuedRetryDelayMs: 1000,
      breaker: {
        exactFailureWarn: 2,
        exactFailureBlock: 5,
        sameToolFailureWarn: 3,
        sameToolFailureHalt: 8,
        noProgressWarn: 3,
        noProgressBlock: 5,
      },
    },
    log: m.createLogger(),
    registry: m.createFakeRegistry(doGenerate as never),
    channel: () =>
      ({
        channel: "captura",
        send: async (i: EnvioCapturado) => {
          enviados.push(i);
          return { kind: "sent" as const, idempotencyKey: `k${enviados.length}`, messageId: `m${enviados.length}` };
        },
        sessionHealth: async () => ({ healthy: true, status: "WORKING" }),
        capabilities: () => ({ freeform: true, media: true, audio: true }),
        costPerMessage: () => ({ currency: "BRL", cents: 0 }),
      }) as never,
    // Terça, 15h BRT: dentro da janela anti-ban (7h-22h).
    clock: () => new Date("2026-07-28T18:00:00Z"),
    sleep: async () => {},
  });
}

async function rodaTurno(handler: ReturnType<typeof montaHandler>, c: Cenario): Promise<Error | null> {
  await pool.query("update job_queue set status = 'done' where status = 'pending'");
  const { job } = await m.queue.enqueueJob(pool, ORG, {
    kind: "inbound_turn",
    leadId: c.contato,
    payload: {
      conversation_id: c.conversa,
      contact_id: c.contato,
      channel_session_id: SESSION,
      inbound_message_id: c.msg,
      crm_event_id: id(5, 1),
    },
    maxAttempts: 1,
  });
  const [claimed] = await m.queue.claimJobs(pool, { workerId: "mais-nova", maxConcurrency: 1 });
  expect(claimed?.id).toBe(job.id);
  try {
    await handler(claimed!, pool, { workerId: "mais-nova" });
    await m.queue.completeJob(pool, claimed!.id, "mais-nova");
    return null;
  } catch (err) {
    await m.queue.failJob(pool, claimed!.id, "mais-nova", err);
    return err as Error;
  }
}

beforeAll(async () => {
  m = {
    createInboundTurnHandler: (await import("@/lib/agent-engine/agent/inbound-turn"))
      .createInboundTurnHandler,
    queue: await import("@/lib/agent-engine/queue/queue"),
    createLogger: (await import("@/lib/agent-engine/obs/logger")).createLogger,
    createFakeRegistry: (await import("@/lib/agent-engine/edge/llm/providers")).createFakeRegistry,
  };

  await pool.query(
    `insert into organizations (id, slug, legal_name, display_name)
     values ($1,'inbound-mais-nova','Inbound Mais Nova','Inbound Mais Nova') on conflict (id) do nothing`,
    [ORG],
  );
  await pool.query(
    `insert into channel_sessions (id, organization_id, waha_session_name, status, webhook_secret_encrypted)
     values ($1,$2,'inbound-mais-nova-session','WORKING','\\x00'::bytea) on conflict (id) do nothing`,
    [SESSION, ORG],
  );
  await pool.query(
    `with v as (
       insert into playbook_versions (organization_id, layer, content)
       select null, 'platform', E'## Identidade\nAssistente de teste.'
       where not exists (select 1 from playbook_pointers where organization_id is null and layer = 'platform')
       returning id)
     insert into playbook_pointers (organization_id, layer, version_id)
     select null, 'platform', id from v`,
  );
});

beforeEach(() => {
  enviados = [];
  resultadosVistos = [];
});

describe("turno completo — mensagem nova do cliente durante o turno", () => {
  it("a mensagem nova já estava na conversa: nada sai, e o modelo lê o motivo", async () => {
    const c = await semear(1);
    await chegaMensagemNova(c, 1);

    const erro = await rodaTurno(montaHandler(modeloQueManda(1, "caso-a")), c);

    expect(erro).toBeNull();
    expect(enviados).toHaveLength(0);
    const vistos = JSON.stringify(resultadosVistos);
    expect(vistos).toMatch(/inbound_mais_nova/);
    expect(vistos).toMatch(/encerre o turno/);
  });

  it("a mensagem nova chega ENQUANTO o modelo escreve: nada sai", async () => {
    const c = await semear(2);

    const erro = await rodaTurno(
      montaHandler(modeloQueManda(1, "caso-b", async () => void (await chegaMensagemNova(c, 2)))),
      c,
    );

    expect(erro).toBeNull();
    expect(enviados).toHaveLength(0);
    expect(JSON.stringify(resultadosVistos)).toMatch(/inbound_mais_nova/);
  });

  it("a nova chega entre a 1ª e a 2ª mensagem: a 1ª já saiu e fica, a 2ª é descartada", async () => {
    const c = await semear(3);

    const erro = await rodaTurno(
      montaHandler(
        modeloQueManda(2, "caso-c", async (k) => {
          if (k === 2) await chegaMensagemNova(c, 3);
        }),
      ),
      c,
    );

    expect(erro).toBeNull();
    expect(enviados.map((e) => e.body)).toEqual(["resposta número 1 (caso-c)"]);
    expect(JSON.stringify(resultadosVistos)).toMatch(/inbound_mais_nova/);
  });

  it("quem ainda é a última mensagem do cliente responde como sempre", async () => {
    const c = await semear(4);

    const erro = await rodaTurno(montaHandler(modeloQueManda(2, "caso-d")), c);

    expect(erro).toBeNull();
    expect(enviados).toHaveLength(2);
    expect(JSON.stringify(resultadosVistos)).not.toMatch(/inbound_mais_nova/);
  });

  it("mensagem do ATENDENTE (outbound) depois da do cliente não conta como mensagem nova", async () => {
    const c = await semear(5);
    await pool.query(
      `insert into messages (id, organization_id, conversation_id, channel_session_id, contact_id,
         type, direction, status, body, sent_via, sent_at)
       values ($1,$2,$3,$4,$5,'text','outbound','delivered','já respondi','ai', now())
       on conflict (id) do nothing`,
      [id(6, 5), ORG, c.conversa, SESSION, c.contato],
    );

    const erro = await rodaTurno(montaHandler(modeloQueManda(1, "caso-e")), c);

    expect(erro).toBeNull();
    expect(enviados).toHaveLength(1);
    expect(JSON.stringify(resultadosVistos)).not.toMatch(/inbound_mais_nova/);
  });
});
