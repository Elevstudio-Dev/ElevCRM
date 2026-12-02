import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { beforeAll, describe, expect, it } from "vitest";

import { GOV_ORG, GOV_SESSION, seedGov, sql } from "./gov-helpers";

/**
 * O baseline é reaplicado a cada `update.sh` — e NÃO pode refazer o contador de "não lidas".
 *
 * A migration 0161 trazia, além da função, um UPDATE que recalculava
 * `conversations.unread_count_for_assignee` de TODAS as conversas ("inbound depois da última
 * resposta"). Como conserto único do passado, tudo bem; copiado para o baseline, passou a rodar
 * a cada atualização da VPS e a desfazer o que a equipe fez:
 *
 *   - conversa que alguém LEU (contador 0, mas com inbound depois da última resposta) voltava a
 *     "não lida" com o número que o recálculo achava;
 *   - o "marcar como não lida" à mão numa conversa já respondida (contador 1, sem inbound novo)
 *     era zerado.
 *
 * Aqui o bloco do baseline que traz a função da 0161 é aplicado DE VERDADE sobre conversas nesses
 * dois estados, e o contador tem de ficar onde a equipe deixou. Há um controle positivo: o UPDATE
 * antigo (lido da migration) aplicado sobre a mesma conversa muda o contador — sem isso, um teste
 * que passa por não ter nada a vigiar passaria igual.
 */
const RAIZ = resolve(__dirname, "../..");
const BASELINE = readFileSync(resolve(RAIZ, "supabase/baseline.sql"), "utf8");
const MIGRATION = readFileSync(
  resolve(RAIZ, "supabase/migrations/20260819140000_0161_outbound_zera_unread.sql"),
  "utf8",
);

const MARCADOR = "-- ---- outbound zera unread na fila (migration 0161) ----";

/** O bloco da 0161 no baseline: do marcador até o próximo bloco rotulado do apêndice. */
function blocoDa0161(): string {
  const inicio = BASELINE.indexOf(MARCADOR);
  if (inicio < 0) throw new Error("bloco da 0161 não encontrado no baseline");
  const resto = BASELINE.slice(inicio + MARCADOR.length);
  const proximo = resto.search(/^-- ---- .* \(migration \d+\) ----/m);
  if (proximo < 0) throw new Error("fim do bloco da 0161 não encontrado");
  return resto.slice(0, proximo);
}

/** O recálculo antigo, como estava na migration (do `update public.conversations c` ao `;`). */
function recalculoAntigo(): string {
  const inicio = MIGRATION.indexOf("update public.conversations c");
  if (inicio < 0) throw new Error("recálculo não encontrado na migration");
  const fim = MIGRATION.indexOf("), 0);", MIGRATION.indexOf("where unread_count_for_assignee", inicio));
  return MIGRATION.slice(inicio, fim + "), 0);".length);
}

const CONTATO_LIDA = "dddddddd-0161-4000-8000-000000000001";
const CONTATO_MANUAL = "dddddddd-0161-4000-8000-000000000002";
const CONTATO_PENDENTE = "dddddddd-0161-4000-8000-000000000003";
const CONVERSA_LIDA = "dddddddd-0161-4000-8000-000000000011";
const CONVERSA_MANUAL = "dddddddd-0161-4000-8000-000000000012";
const CONVERSA_PENDENTE = "dddddddd-0161-4000-8000-000000000013";

const contador = (id: string): number =>
  Number(sql(`select unread_count_for_assignee from public.conversations where id = '${id}';`).trim());

beforeAll(() => {
  seedGov();
  sql(`
    insert into public.contacts (id, organization_id, display_name) values
      ('${CONTATO_LIDA}', '${GOV_ORG}', 'Lida'),
      ('${CONTATO_MANUAL}', '${GOV_ORG}', 'Não lida à mão'),
      ('${CONTATO_PENDENTE}', '${GOV_ORG}', 'Pendente')
    on conflict (id) do nothing;

    insert into public.conversations
      (id, organization_id, contact_id, channel_session_id, status, last_outbound_at, last_inbound_at, unread_count_for_assignee)
    values
      -- A cliente escreveu DEPOIS da última resposta, a equipe abriu e leu: contador 0.
      ('${CONVERSA_LIDA}', '${GOV_ORG}', '${CONTATO_LIDA}', '${GOV_SESSION}', 'open',
         now() - interval '2 hours', now() - interval '1 hour', 0),
      -- A equipe respondeu por último e marcou "não lida" à mão: contador 1, nenhum inbound novo.
      ('${CONVERSA_MANUAL}', '${GOV_ORG}', '${CONTATO_MANUAL}', '${GOV_SESSION}', 'open',
         now() - interval '1 hour', now() - interval '2 hours', 1),
      -- Mensagem nova de verdade, ainda não lida: 2.
      ('${CONVERSA_PENDENTE}', '${GOV_ORG}', '${CONTATO_PENDENTE}', '${GOV_SESSION}', 'open',
         now() - interval '2 hours', now() - interval '10 minutes', 2)
    on conflict (id) do update set
      last_outbound_at = excluded.last_outbound_at,
      last_inbound_at = excluded.last_inbound_at,
      unread_count_for_assignee = excluded.unread_count_for_assignee;

    delete from public.messages where conversation_id in
      ('${CONVERSA_LIDA}', '${CONVERSA_MANUAL}', '${CONVERSA_PENDENTE}');
    insert into public.messages
      (id, organization_id, conversation_id, channel_session_id, contact_id, type, direction, status, body, sent_at)
    values
      ('dddddddd-0161-4000-8000-000000000021', '${GOV_ORG}', '${CONVERSA_LIDA}', '${GOV_SESSION}', '${CONTATO_LIDA}',
         'text', 'inbound', 'delivered', 'oi, tudo bem?', now() - interval '1 hour'),
      ('dddddddd-0161-4000-8000-000000000022', '${GOV_ORG}', '${CONVERSA_MANUAL}', '${GOV_SESSION}', '${CONTATO_MANUAL}',
         'text', 'inbound', 'delivered', 'bom dia', now() - interval '2 hours'),
      ('dddddddd-0161-4000-8000-000000000023', '${GOV_ORG}', '${CONVERSA_PENDENTE}', '${GOV_SESSION}', '${CONTATO_PENDENTE}',
         'text', 'inbound', 'delivered', 'primeira', now() - interval '20 minutes'),
      ('dddddddd-0161-4000-8000-000000000024', '${GOV_ORG}', '${CONVERSA_PENDENTE}', '${GOV_SESSION}', '${CONTATO_PENDENTE}',
         'text', 'inbound', 'delivered', 'segunda', now() - interval '10 minutes');
  `);
});

describe("o baseline reaplicado (update.sh) não mexe no contador de não lidas", () => {
  it("o instrumento está vivo: acha o bloco da 0161 e o recálculo antigo", () => {
    expect(blocoDa0161()).toContain("fn_mark_conversation_message");
    expect(recalculoAntigo()).toContain("unread_count_for_assignee");
    expect(blocoDa0161()).not.toMatch(/^\s*update\s+public\.conversations\s+c\b/im);
  });

  it("o estado de partida é o que a equipe deixou", () => {
    expect(contador(CONVERSA_LIDA)).toBe(0);
    expect(contador(CONVERSA_MANUAL)).toBe(1);
    expect(contador(CONVERSA_PENDENTE)).toBe(2);
  });

  it("reaplicar o bloco, três vezes, deixa os três contadores como estavam", () => {
    for (let i = 0; i < 3; i++) sql(blocoDa0161());
    expect(contador(CONVERSA_LIDA)).toBe(0); // lida continua lida
    expect(contador(CONVERSA_MANUAL)).toBe(1); // "não lida" à mão continua marcada
    expect(contador(CONVERSA_PENDENTE)).toBe(2); // pendente continua pendente
  });

  it("a função que o bloco entrega segue certa: inbound soma, outbound zera", () => {
    sql(`select public.fn_mark_conversation_message('${CONVERSA_PENDENTE}'::uuid, 'inbound', 'terceira', now());`);
    expect(contador(CONVERSA_PENDENTE)).toBe(3);
    sql(`select public.fn_mark_conversation_message('${CONVERSA_PENDENTE}'::uuid, 'outbound', 'respondi', now());`);
    expect(contador(CONVERSA_PENDENTE)).toBe(0);
  });

  it("controle positivo: o recálculo ANTIGO, aplicado na conversa lida, a devolveria a 'não lida'", () => {
    sql(recalculoAntigo());
    expect(contador(CONVERSA_LIDA)).toBe(1); // era 0 — é exatamente o defeito
    expect(contador(CONVERSA_MANUAL)).toBe(0); // era 1 — o "não lida" à mão sumia
  });
});
