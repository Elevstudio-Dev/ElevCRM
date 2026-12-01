import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { beforeAll, describe, expect, it } from "vitest";

import { TAG_DE_ANUNCIO } from "@/lib/leads/atribuicao-de-anuncio";

import { GOV_ORG, GOV_PIPELINE, GOV_STAGE, seedGov, sql } from "./gov-helpers";

/**
 * 0235 — quem veio de anúncio ganha a tag "anúncio", inclusive quem já chegou.
 *
 * Promessas:
 *   1. o carimbo de primeiro toque (`fn_estampar_atribuicao_de_anuncio`) põe a tag no contato e nos cartões
 *      ABERTOS dele; cartão fechado fica como está; contato que já tinha origem não é tocado;
 *   2. a passada nos que já chegaram marca contato e cartão de anúncio e deixa o resto em paz;
 *   3. a tag tirada à mão NÃO volta — nem no segundo clique em anúncio, nem na próxima atualização
 *      (o baseline é reaplicado a cada `update.sh`, então a passada roda de novo);
 *   4. o texto da tag é o mesmo no banco e no código, e a passada do baseline é a mesma da migration.
 */
const NOVO = "dddddddd-3535-4000-8000-000000000001"; // clica no anúncio agora
const JA_TINHA = "dddddddd-3535-4000-8000-000000000002"; // já veio de anúncio antes do 0235
const SEM_ANUNCIO = "dddddddd-3535-4000-8000-000000000003"; // nunca veio de anúncio
const TIROU = "dddddddd-3535-4000-8000-000000000004"; // a equipe tirou a tag

const LEAD_NOVO_ABERTO = "dddddddd-3536-4000-8000-000000000001";
const LEAD_NOVO_GANHO = "dddddddd-3536-4000-8000-000000000002";
const LEAD_JA_META = "dddddddd-3536-4000-8000-000000000003"; // source meta_ads, ganho
const LEAD_JA_ABERTO = "dddddddd-3536-4000-8000-000000000004"; // source whatsapp, aberto, contato de anúncio
const LEAD_JA_PERDIDO = "dddddddd-3536-4000-8000-000000000005"; // source whatsapp, perdido, contato de anúncio
const LEAD_SEM = "dddddddd-3536-4000-8000-000000000006";

const RAIZ = resolve(__dirname, "../..");
const MIGRATION = readFileSync(resolve(RAIZ, "supabase/migrations/20261201120000_0235_tag_de_anuncio.sql"), "utf8");
const BASELINE = readFileSync(resolve(RAIZ, "supabase/baseline.sql"), "utf8");

/** Os dois UPDATEs da passada, como estão na migration (do primeiro `update public.contacts c` ao `);`). */
function passadaDe(texto: string): string {
  const inicio = texto.indexOf("update public.contacts c\nset\n  tags = case when 'anúncio'");
  const fim = texto.indexOf("  );\n", inicio);
  if (inicio < 0 || fim < 0) throw new Error("passada não encontrada");
  return texto.slice(inicio, fim + "  );\n".length);
}
const PASSADA = passadaDe(MIGRATION);

const tagsDoContato = (id: string): string[] =>
  JSON.parse(sql(`select to_json(tags) from public.contacts where id = '${id}';`).trim());
const tagsDoLead = (id: string): string[] =>
  JSON.parse(sql(`select to_json(tags) from public.crm_leads where id = '${id}';`).trim());

const lead = (id: string, contato: string, source: string, status: "open" | "won" | "lost", tags = "{}") => `
  insert into public.crm_leads (id, organization_id, pipeline_id, stage_id, contact_id, title, source, status, closed_at, lost_reason, tags)
  values ('${id}', '${GOV_ORG}', '${GOV_PIPELINE}', '${GOV_STAGE}', '${contato}', 'tag de anúncio', '${source}', '${status}',
          ${status === "open" ? "null" : "now()"}, ${status === "lost" ? "'no_response'" : "null"}, '${tags}')
  on conflict (id) do nothing;`;

const estampar = (contato: string) =>
  sql(`select public.fn_estampar_atribuicao_de_anuncio('${contato}', 'meta_ads',
         '{"ad_platform":"meta_ads","ad_title":"Clareamento"}'::jsonb);`);

beforeAll(() => {
  seedGov();
  sql(`
    insert into public.contacts (id, organization_id, display_name, source, source_metadata, tags) values
      ('${NOVO}', '${GOV_ORG}', 'Anúncio Novo', 'whatsapp', '{}', '{base-antiga}'),
      ('${JA_TINHA}', '${GOV_ORG}', 'Anúncio Antigo', 'meta_ads', '{"ad_platform":"meta_ads"}', '{}'),
      ('${SEM_ANUNCIO}', '${GOV_ORG}', 'Sem Anúncio', 'whatsapp', '{}', '{}'),
      ('${TIROU}', '${GOV_ORG}', 'Tirou a Tag', 'whatsapp', '{}', '{}')
    on conflict (id) do nothing;
    ${lead(LEAD_NOVO_ABERTO, NOVO, "whatsapp", "open")}
    ${lead(LEAD_NOVO_GANHO, NOVO, "whatsapp", "won")}
    ${lead(LEAD_JA_META, JA_TINHA, "meta_ads", "won", "{Meta_ads}")}
    ${lead(LEAD_JA_ABERTO, JA_TINHA, "whatsapp", "open")}
    ${lead(LEAD_JA_PERDIDO, JA_TINHA, "whatsapp", "lost")}
    ${lead(LEAD_SEM, SEM_ANUNCIO, "whatsapp", "open")}
  `);
  // Simula o estado de antes do 0235: o baseline do teste já rodou a passada sobre um banco vazio destas linhas,
  // então aqui ninguém tem marca — exatamente o que a VPS tem hoje.
});

describe("0235 · o carimbo de anúncio põe a tag", () => {
  it("contato que clica no anúncio ganha a tag, sem perder as que tinha", () => {
    estampar(NOVO);
    expect(tagsDoContato(NOVO)).toEqual(["base-antiga", TAG_DE_ANUNCIO]);
  });

  it("o cartão aberto dele ganha a tag; o cartão já ganho fica como está", () => {
    expect(tagsDoLead(LEAD_NOVO_ABERTO)).toEqual([TAG_DE_ANUNCIO]);
    expect(tagsDoLead(LEAD_NOVO_GANHO)).toEqual([]);
  });

  it("segundo clique não duplica a tag", () => {
    estampar(NOVO);
    expect(tagsDoContato(NOVO).filter((t) => t === TAG_DE_ANUNCIO)).toHaveLength(1);
  });

  it("tag tirada à mão não volta num segundo clique em anúncio", () => {
    estampar(TIROU);
    sql(`update public.contacts set tags = array_remove(tags, '${TAG_DE_ANUNCIO}') where id = '${TIROU}';`);
    estampar(TIROU);
    expect(tagsDoContato(TIROU)).toEqual([]);
  });
});

describe("0235 · a passada nos que já chegaram", () => {
  beforeAll(() => {
    sql(PASSADA);
  });

  it("o contato que já veio de anúncio ganha a tag", () => {
    expect(tagsDoContato(JA_TINHA)).toEqual([TAG_DE_ANUNCIO]);
  });

  it("o cartão de anúncio (mesmo ganho) e o cartão aberto do contato de anúncio ganham a tag", () => {
    expect(tagsDoLead(LEAD_JA_META)).toEqual(["Meta_ads", TAG_DE_ANUNCIO]);
    expect(tagsDoLead(LEAD_JA_ABERTO)).toEqual([TAG_DE_ANUNCIO]);
  });

  it("cartão perdido que não nasceu de anúncio fica como está", () => {
    expect(tagsDoLead(LEAD_JA_PERDIDO)).toEqual([]);
  });

  it("quem nunca veio de anúncio não é tocado", () => {
    expect(tagsDoContato(SEM_ANUNCIO)).toEqual([]);
    expect(tagsDoLead(LEAD_SEM)).toEqual([]);
  });

  it("rodar de novo (a próxima atualização) não devolve a tag tirada à mão", () => {
    sql(`update public.contacts set tags = '{}' where id = '${JA_TINHA}';`);
    sql(`update public.crm_leads set tags = '{Meta_ads}' where id = '${LEAD_JA_META}';`);
    sql(PASSADA);
    expect(tagsDoContato(JA_TINHA)).toEqual([]);
    expect(tagsDoLead(LEAD_JA_META)).toEqual(["Meta_ads"]);
    expect(tagsDoContato(TIROU)).toEqual([]);
  });
});

describe("0235 · o texto é um só", () => {
  it("a função no banco usa a mesma tag que o código", () => {
    const corpo = sql(
      `select prosrc from pg_proc where proname = 'fn_estampar_atribuicao_de_anuncio' and pronamespace = 'public'::regnamespace;`,
    );
    expect(corpo).toContain(`'${TAG_DE_ANUNCIO}'`);
    expect(MIGRATION).toContain(`'${TAG_DE_ANUNCIO}'`);
  });

  it("a passada do baseline é a mesma da migration", () => {
    expect(passadaDe(BASELINE)).toBe(PASSADA);
  });
});
