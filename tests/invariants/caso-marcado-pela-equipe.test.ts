import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { marcarAguardandoEquipe, tirarDeAguardandoEquipe } from "@/lib/inbox/marcar-aguardando-equipe";

import { GOV_AGENT_A, GOV_ORG, GOV_SESSION, seedGov, sql } from "./gov-helpers";

/**
 * 0236 — o caso que uma PESSOA da equipe abre: "marcar como aguardando equipe".
 *
 * Promessas:
 *   1. `agent_cases.source` aceita `'manual'` e continua recusando o que não é do vocabulário;
 *   2. marcar abre UM caso `awaiting_human` (e o evento `opened` de quem marcou), e marcar de novo — ou
 *      marcar o que a IA já escalou, ou o que espera o cliente — não abre um segundo;
 *   3. conversa de outra organização não é marcada (a organização vem da sessão, nunca do corpo);
 *   4. tirar fecha os casos que esperavam a equipe (`cancelled` + evento de quem tirou), é idempotente e
 *      NÃO toca no que espera o cliente;
 *   5. o baseline tem a mesma constraint que a migration, e uma vez só.
 */
const container = process.env.TEST_DB_CONTAINER;
if (!container) {
  throw new Error("TEST_DB_CONTAINER not set — rode via `pnpm test:db` (scripts/test-db.sh)");
}

const PORT = Number(process.env.TEST_DB_PORT ?? 54329);
const pool = new pg.Pool({
  connectionString: `postgresql://postgres:postgres@127.0.0.1:${PORT}/postgres`,
  max: 2,
});

const CONTATO_A = "dddddddd-3636-4000-8000-000000000001";
const CONTATO_B = "dddddddd-3636-4000-8000-000000000002";
const CONTATO_C = "dddddddd-3636-4000-8000-000000000003";
const CONTATO_D = "dddddddd-3636-4000-8000-000000000004";
const CONV_LIVRE = "dddddddd-3637-4000-8000-000000000001"; // sem caso nenhum
const CONV_DA_IA = "dddddddd-3637-4000-8000-000000000002"; // a IA já passou para a equipe
const CONV_COM_CLIENTE = "dddddddd-3637-4000-8000-000000000003"; // a equipe pediu algo ao cliente
const CONV_SO_AWAITING_LEAD = "dddddddd-3637-4000-8000-000000000004"; // para o "tirar" não tocar
const OUTRA_ORG = "dddddddd-3638-4000-8000-000000000001"; // não existe — a conversa não é dela

const RAIZ = resolve(__dirname, "../..");
const MIGRATION = readFileSync(
  resolve(RAIZ, "supabase/migrations/20261202120000_0236_caso_marcado_pela_equipe.sql"),
  "utf8",
);
const BASELINE = readFileSync(resolve(RAIZ, "supabase/baseline.sql"), "utf8");

const CONSTRAINT = "check (source in ('agent', 'guardrail_autofallback', 'manual'));";

interface CasoRow {
  id: string;
  status: string;
  source: string;
  title: string;
  closed_at: string | null;
  context_snapshot: { marcado_por?: string };
}

async function casosDa(conversa: string): Promise<CasoRow[]> {
  const { rows } = await pool.query<CasoRow>(
    `select id, status, source, title, closed_at, context_snapshot
       from agent_cases where conversation_id = $1 order by created_at`,
    [conversa],
  );
  return rows;
}

async function eventosDo(caso: string): Promise<Array<{ kind: string; actor_kind: string; actor_user_id: string | null }>> {
  const { rows } = await pool.query(
    `select kind, actor_kind, actor_user_id from agent_case_events where case_id = $1 order by created_at`,
    [caso],
  );
  return rows;
}

const pedido = (conversationId: string, organizationId = GOV_ORG) => ({
  organizationId,
  conversationId,
  userId: GOV_AGENT_A,
});

beforeAll(() => {
  seedGov();
  sql(`
    insert into public.contacts (id, organization_id, display_name) values
      ('${CONTATO_A}', '${GOV_ORG}', 'Marcar Livre'),
      ('${CONTATO_B}', '${GOV_ORG}', 'Marcar IA'),
      ('${CONTATO_C}', '${GOV_ORG}', 'Marcar Cliente'),
      ('${CONTATO_D}', '${GOV_ORG}', 'Marcar Só Cliente')
    on conflict (id) do nothing;
    insert into public.conversations (id, organization_id, contact_id, channel_session_id, status) values
      ('${CONV_LIVRE}', '${GOV_ORG}', '${CONTATO_A}', '${GOV_SESSION}', 'open'),
      ('${CONV_DA_IA}', '${GOV_ORG}', '${CONTATO_B}', '${GOV_SESSION}', 'open'),
      ('${CONV_COM_CLIENTE}', '${GOV_ORG}', '${CONTATO_C}', '${GOV_SESSION}', 'open'),
      ('${CONV_SO_AWAITING_LEAD}', '${GOV_ORG}', '${CONTATO_D}', '${GOV_SESSION}', 'open')
    on conflict (id) do nothing;
    delete from public.agent_cases where conversation_id in
      ('${CONV_LIVRE}', '${CONV_DA_IA}', '${CONV_COM_CLIENTE}', '${CONV_SO_AWAITING_LEAD}');
    insert into public.agent_cases (organization_id, conversation_id, status, title, summary, blocker, source) values
      ('${GOV_ORG}', '${CONV_DA_IA}', 'awaiting_human', 'A IA pediu', 'resumo', 'bloqueio', 'agent'),
      ('${GOV_ORG}', '${CONV_COM_CLIENTE}', 'awaiting_lead', 'Pediu ao cliente', 'resumo', 'bloqueio', 'agent'),
      ('${GOV_ORG}', '${CONV_SO_AWAITING_LEAD}', 'awaiting_lead', 'Pediu ao cliente', 'resumo', 'bloqueio', 'agent');
  `);
});

afterAll(async () => {
  await pool.end();
});

describe("0236 · o vocabulário de `agent_cases.source`", () => {
  it("o banco aceita 'manual' e recusa o que não é do vocabulário", async () => {
    const def = sql(
      `select pg_get_constraintdef(oid) from pg_constraint where conname = 'agent_cases_source_check';`,
    );
    expect(def).toContain("'manual'");

    await expect(
      pool.query(
        `insert into agent_cases (organization_id, conversation_id, title, summary, blocker, source)
         values ($1, $2, 't', 's', 'b', 'inventado')`,
        [GOV_ORG, CONV_LIVRE],
      ),
    ).rejects.toMatchObject({ code: "23514" });
  });
});

describe("0236 · marcar como aguardando equipe", () => {
  it("abre UM caso manual em awaiting_human, com o evento de quem marcou", async () => {
    const r = await marcarAguardandoEquipe(pool, pedido(CONV_LIVRE));
    expect(r.estado).toBe("marcada");

    const casos = await casosDa(CONV_LIVRE);
    expect(casos).toHaveLength(1);
    expect(casos[0]).toMatchObject({ status: "awaiting_human", source: "manual", closed_at: null });
    expect(casos[0]!.context_snapshot.marcado_por).toBe(GOV_AGENT_A);

    const eventos = await eventosDo(casos[0]!.id);
    expect(eventos).toEqual([{ kind: "opened", actor_kind: "human", actor_user_id: GOV_AGENT_A }]);
  });

  it("marcar de novo não abre um segundo caso (e o selo já tem de onde ler)", async () => {
    const r = await marcarAguardandoEquipe(pool, pedido(CONV_LIVRE));
    expect(r.estado).toBe("ja_aguardando");
    expect(await casosDa(CONV_LIVRE)).toHaveLength(1);
  });

  it("conversa que a IA já escalou: nada a abrir, o caso da IA fica como está", async () => {
    const r = await marcarAguardandoEquipe(pool, pedido(CONV_DA_IA));
    expect(r.estado).toBe("ja_aguardando");
    const casos = await casosDa(CONV_DA_IA);
    expect(casos).toHaveLength(1);
    expect(casos[0]).toMatchObject({ source: "agent", title: "A IA pediu" });
  });

  it("conversa em que a equipe espera o CLIENTE já tem caso aberto: não duplica", async () => {
    const r = await marcarAguardandoEquipe(pool, pedido(CONV_COM_CLIENTE));
    expect(r.estado).toBe("ja_aguardando");
    expect(await casosDa(CONV_COM_CLIENTE)).toHaveLength(1);
  });

  it("conversa de OUTRA organização não é marcada — a conversa só existe para quem a tem", async () => {
    const r = await marcarAguardandoEquipe(pool, pedido(CONV_LIVRE, OUTRA_ORG));
    expect(r.estado).toBe("conversa_inexistente");
    // E o caso da organização certa continua sendo um só.
    expect(await casosDa(CONV_LIVRE)).toHaveLength(1);
  });

  it("conversa que não existe: conversa_inexistente, sem linha nova", async () => {
    const r = await marcarAguardandoEquipe(pool, pedido("dddddddd-3637-4000-8000-0000000000ff"));
    expect(r.estado).toBe("conversa_inexistente");
  });
});

describe("0236 · tirar de aguardando equipe", () => {
  it("fecha o caso como cancelled, com o evento de quem tirou", async () => {
    const [aberto] = await casosDa(CONV_LIVRE);
    const fechados = await tirarDeAguardandoEquipe(pool, pedido(CONV_LIVRE));
    expect(fechados).toBe(1);

    const [depois] = await casosDa(CONV_LIVRE);
    expect(depois).toMatchObject({ id: aberto!.id, status: "cancelled" });
    expect(depois!.closed_at).not.toBeNull();

    const eventos = await eventosDo(aberto!.id);
    expect(eventos.map((e) => e.kind)).toEqual(["opened", "cancelled"]);
    expect(eventos[1]).toMatchObject({ actor_kind: "human", actor_user_id: GOV_AGENT_A });
  });

  it("é idempotente: tirar o que já saiu não faz nada", async () => {
    expect(await tirarDeAguardandoEquipe(pool, pedido(CONV_LIVRE))).toBe(0);
  });

  it("depois de tirar dá para marcar de novo (um caso novo, o antigo fica no histórico)", async () => {
    const r = await marcarAguardandoEquipe(pool, pedido(CONV_LIVRE));
    expect(r.estado).toBe("marcada");
    const casos = await casosDa(CONV_LIVRE);
    expect(casos.map((c) => c.status)).toEqual(["cancelled", "awaiting_human"]);
  });

  it("NÃO fecha o que espera o cliente — soltaria o agente de uma espera que a pessoa pediu", async () => {
    expect(await tirarDeAguardandoEquipe(pool, pedido(CONV_SO_AWAITING_LEAD))).toBe(0);
    const [caso] = await casosDa(CONV_SO_AWAITING_LEAD);
    expect(caso).toMatchObject({ status: "awaiting_lead", closed_at: null });
  });

  it("não fecha caso de outra organização", async () => {
    expect(await tirarDeAguardandoEquipe(pool, pedido(CONV_DA_IA, OUTRA_ORG))).toBe(0);
    const [caso] = await casosDa(CONV_DA_IA);
    expect(caso!.status).toBe("awaiting_human");
  });
});

describe("0236 · o baseline e a migration dizem a mesma coisa", () => {
  it("a constraint é a mesma nos dois, e aparece UMA vez como `add constraint` no baseline", () => {
    expect(MIGRATION).toContain(CONSTRAINT);
    expect(BASELINE).toContain(CONSTRAINT);
    const vezes = BASELINE.match(/add\s+constraint\s+agent_cases_source_check/gi) ?? [];
    expect(vezes).toHaveLength(1);
  });

  it("o `create table` do baseline já nasce com o vocabulário final", () => {
    expect(BASELINE).toContain("check (source in ('agent','guardrail_autofallback','manual'))");
  });
});
