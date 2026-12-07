import { afterAll, beforeAll, describe, expect, it } from "vitest";
import pg from "pg";

import { garantirLeadDaConversa } from "@/lib/leads/nascimento-do-lead";
import { ehCardAbertoDuplicado } from "@/lib/leads/um-card-aberto";

import { pgComoSupabase } from "../pg-como-supabase";

/**
 * UM CARD ABERTO POR CONTATO E FUNIL — migration 0239, medido no banco.
 *
 * Medido na produção (07/12/2026): 7 contatos com dois cards abertos no mesmo funil. Três nasceram no mesmo
 * segundo — duas mensagens juntas passando as duas pelo "já existe card aberto?" — e quatro vieram do gatilho
 * `fn_crm_lead_close_on_stage` (reabre card ganho/perdido que volta a uma etapa ativa) e da criação manual.
 *
 * O que a trava promete:
 *   1. o segundo card ABERTO do mesmo contato no mesmo funil é recusado (23505 citando o índice);
 *   2. card ganho/perdido NÃO conta: o histórico do mesmo contato pode ter vários;
 *   3. funil diferente e contato ausente não são barrados;
 *   4. REABRIR um card fechado com outro já aberto é recusado pelo mesmo índice (o caminho do gatilho);
 *   5. duas mensagens simultâneas criam UM card e a outra volta "ja_existe" — sem erro;
 *   6. o código reconhece a recusa certa e só ela (a outra chave única, da origem externa, não se confunde).
 */
const container = process.env.TEST_DB_CONTAINER;
if (!container) {
  throw new Error("TEST_DB_CONTAINER not set — rode via `pnpm test:db` (scripts/test-db.sh)");
}

const PORT = Number(process.env.TEST_DB_PORT ?? 54329);
const pool = new pg.Pool({
  connectionString: `postgresql://postgres:postgres@127.0.0.1:${PORT}/postgres`,
  max: 6,
});
const db = pgComoSupabase(pool);

const ORG = "ca4d0a00-0000-4000-8000-000000000001";
const CONVERSA = "ca4d0a00-0000-4000-8000-00000000c001";

let funilA = "";
let funilB = "";
let etapaAbertaA = "";
let etapaGanhoA = "";
let etapaPerdidoA = "";
let etapaAbertaB = "";

async function contato(nome: string): Promise<string> {
  const { rows } = await pool.query<{ id: string }>(
    `insert into contacts (organization_id, display_name, source) values ($1, $2, 'whatsapp') returning id`,
    [ORG, nome],
  );
  return rows[0]!.id;
}

async function card(funil: string, etapa: string, contactId: string | null, titulo = "Card de teste"): Promise<string> {
  // Etapa de perda exige o motivo (trigger de motivo obrigatório da perda).
  const motivo = etapa === etapaPerdidoA ? "no_response" : null;
  const { rows } = await pool.query<{ id: string }>(
    `insert into crm_leads (organization_id, pipeline_id, stage_id, contact_id, title, source, lost_reason)
     values ($1, $2, $3, $4, $5, 'manual', $6) returning id`,
    [ORG, funil, etapa, contactId, titulo, motivo],
  );
  return rows[0]!.id;
}

async function erroDe(consulta: Promise<unknown>): Promise<{ code?: string; message?: string } | null> {
  try {
    await consulta;
    return null;
  } catch (e) {
    return e as { code?: string; message?: string };
  }
}

beforeAll(async () => {
  await pool.query(
    `insert into organizations (id, slug, legal_name, display_name)
     values ($1, 'org-um-card-aberto', 'Um Card LTDA', 'Um Card') on conflict (id) do nothing`,
    [ORG],
  );
  // O funil que o trigger semeia é o padrão (A); cria um segundo (B) para provar que a trava é POR funil.
  const { rows: fa } = await pool.query<{ id: string }>(
    `select id from crm_pipelines where organization_id = $1 and is_default = true`,
    [ORG],
  );
  funilA = fa[0]!.id;
  const { rows: fb } = await pool.query<{ id: string }>(
    `insert into crm_pipelines (organization_id, name, slug, is_default, position)
     values ($1, 'Segundo funil', 'segundo-funil', false, 2000) returning id`,
    [ORG],
  );
  funilB = fb[0]!.id;
  await pool.query(
    `insert into crm_stages (organization_id, pipeline_id, name, slug, position, is_won, is_lost)
     values ($1, $2, 'Entrada B', 'entrada-b', 1000, false, false)`,
    [ORG, funilB],
  );
  const etapa = async (funil: string, where: string): Promise<string> => {
    const { rows } = await pool.query<{ id: string }>(
      `select id from crm_stages where pipeline_id = $1 and is_archived = false and ${where} order by position asc limit 1`,
      [funil],
    );
    return rows[0]!.id;
  };
  etapaAbertaA = await etapa(funilA, "is_won = false and is_lost = false");
  etapaGanhoA = await etapa(funilA, "is_won = true");
  etapaPerdidoA = await etapa(funilA, "is_lost = true");
  etapaAbertaB = await etapa(funilB, "is_won = false and is_lost = false");
});

afterAll(async () => {
  await pool.query("delete from organizations where id = $1", [ORG]);
  await pool.end();
});

describe("a trava existe e vale", () => {
  it("o índice existe (sem isto os casos abaixo passariam por inércia)", async () => {
    const { rows } = await pool.query(
      `select 1 from pg_indexes where schemaname = 'public' and indexname = 'uniq_crm_leads_um_aberto_por_contato_e_funil'`,
    );
    expect(rows).toHaveLength(1);
  });

  it("1. o segundo card ABERTO do mesmo contato no mesmo funil é recusado, citando o índice", async () => {
    const c = await contato("Duplicado Um");
    await card(funilA, etapaAbertaA, c);
    const erro = await erroDe(card(funilA, etapaAbertaA, c));
    expect(erro?.code).toBe("23505");
    expect(ehCardAbertoDuplicado(erro)).toBe(true);
  });

  it("2. card ganho ou perdido NÃO conta: o mesmo contato pode ter vários no histórico", async () => {
    const c = await contato("Historico Dois");
    await card(funilA, etapaGanhoA, c, "ganho 1");
    await card(funilA, etapaGanhoA, c, "ganho 2");
    await card(funilA, etapaPerdidoA, c, "perdido 1");
    // …e um aberto novo ainda cabe ao lado deles.
    await expect(card(funilA, etapaAbertaA, c, "aberto")).resolves.toBeTruthy();
  });

  it("3. outro funil e contato ausente não são barrados", async () => {
    const c = await contato("Dois Funis");
    await card(funilA, etapaAbertaA, c);
    await expect(card(funilB, etapaAbertaB, c)).resolves.toBeTruthy();
    await card(funilA, etapaAbertaA, null, "sem contato 1");
    await expect(card(funilA, etapaAbertaA, null, "sem contato 2")).resolves.toBeTruthy();
  });

  it("4. reabrir um card fechado com outro já aberto do contato é recusado (o caminho do gatilho)", async () => {
    const c = await contato("Reabre Quatro");
    const perdido = await card(funilA, etapaPerdidoA, c, "perdido antes");
    await card(funilA, etapaAbertaA, c, "demanda nova");
    // Mover o perdido para uma etapa ativa: `fn_crm_lead_close_on_stage` o reabre e o índice barra.
    const erro = await erroDe(pool.query(`update crm_leads set stage_id = $1 where id = $2`, [etapaAbertaA, perdido]));
    expect(ehCardAbertoDuplicado(erro)).toBe(true);
    const { rows } = await pool.query<{ status: string }>(`select status from crm_leads where id = $1`, [perdido]);
    expect(rows[0]!.status, "o card fechado continua fechado").toBe("lost");
  });
});

describe("duas mensagens ao mesmo tempo criam UM card", () => {
  it("5. disputa de verdade contra o banco: um criado, os outros 'ja_existe', nenhum erro, um card no fim", async () => {
    const c = await contato("Corrida Cinco");
    const tentativas = await Promise.all(
      Array.from({ length: 6 }, () =>
        garantirLeadDaConversa(db, {
          organizationId: ORG,
          contactId: c,
          conversationId: CONVERSA,
          nomeDoContato: "Corrida Cinco",
        }),
      ),
    );
    const criados = tentativas.filter((t) => t.criado);
    const recusados = tentativas.filter((t) => !t.criado);
    expect(criados, JSON.stringify(tentativas)).toHaveLength(1);
    // Nenhum "erro": perder a disputa é "o card já existe", não falha de escrita.
    expect(recusados.every((t) => !t.criado && t.motivo === "ja_existe"), JSON.stringify(recusados)).toBe(true);
    const { rows } = await pool.query<{ n: string }>(
      `select count(*)::text as n from crm_leads where contact_id = $1 and status = 'open'`,
      [c],
    );
    expect(rows[0]!.n).toBe("1");
  });
});

describe("o código reconhece só a recusa certa", () => {
  it("6. a outra chave única (origem externa) NÃO é confundida com esta", async () => {
    const c1 = await contato("Externo Seis A");
    const c2 = await contato("Externo Seis B");
    await pool.query(
      `insert into crm_leads (organization_id, pipeline_id, stage_id, contact_id, title, source, external_id)
       values ($1, $2, $3, $4, 'ext', 'import', 'ext-1')`,
      [ORG, funilA, etapaAbertaA, c1],
    );
    const erro = await erroDe(
      pool.query(
        `insert into crm_leads (organization_id, pipeline_id, stage_id, contact_id, title, source, external_id)
         values ($1, $2, $3, $4, 'ext', 'import', 'ext-1')`,
        [ORG, funilA, etapaAbertaA, c2],
      ),
    );
    expect(erro?.code).toBe("23505");
    expect(ehCardAbertoDuplicado(erro)).toBe(false);
  });
});
