import { beforeAll, describe, expect, it } from "vitest";

import {
  GOV_AGENT_A,
  GOV_CONTACT_1,
  GOV_CONTACT_2,
  GOV_CONV_AGENT_B,
  GOV_CONV_UNASSIGNED,
  GOV_ORG,
  GOV_SESSION,
  GOV_VIEWER,
  countAs,
  lastLine,
  seedGov,
  sql,
  tableExists,
  writeCountAs,
} from "./gov-helpers";

/**
 * AS LIGAÇÕES DO WHATSAPP NA CONVERSA — migration 0238, medido no banco.
 *
 * O que a tabela `conversation_calls` promete:
 *   1. a MESMA ligação reentregue pelo webhook não vira duas linhas (única por organização + id da ligação);
 *   2. `outcome` só aceita o vocabulário do WhatsApp (received | accepted | rejected) — o que o canal não conta
 *      (duração, "perdida") não entra por engano;
 *   3. quem lê as ligações é quem enxerga a CONVERSA — a regra de visibilidade da conversa é herdada, não copiada;
 *   4. o navegador não escreve (sem policy de INSERT/UPDATE/DELETE para `authenticated`) e `anon` não lê nada;
 *   5. apagar a conversa leva as ligações junto (LGPD: o vínculo é com o contato/conversa, sem telefone próprio).
 *
 * Roda no Postgres efêmero de `scripts/test-db.sh`, com JWT simulado — a mesma trilha `auth.uid()` das policies.
 */

const CALL_A = "aeaf3333-0000-4000-8000-00000000000a";
const CALL_B = "aeaf3333-0000-4000-8000-00000000000b";

beforeAll(() => {
  seedGov();
  sql(`
    delete from public.conversation_calls where organization_id = '${GOV_ORG}';
    insert into public.conversation_calls
      (id, organization_id, conversation_id, contact_id, channel_session_id, external_id, started_at)
    values
      ('${CALL_A}', '${GOV_ORG}', '${GOV_CONV_UNASSIGNED}', '${GOV_CONTACT_1}', '${GOV_SESSION}', 'ligacao-1', now()),
      ('${CALL_B}', '${GOV_ORG}', '${GOV_CONV_AGENT_B}', '${GOV_CONTACT_2}', '${GOV_SESSION}', 'ligacao-2', now());
  `);
});

describe("conversation_calls (0238)", () => {
  it("a tabela existe (senão os testes abaixo passariam por inércia)", () => {
    expect(tableExists("conversation_calls")).toBe(true);
    expect(Number(lastLine(sql(`select count(*) from public.conversation_calls where organization_id = '${GOV_ORG}';`)))).toBe(2);
  });

  it("1. a mesma ligação reentregue NÃO duplica (única por organização + id da ligação)", () => {
    expect(() =>
      sql(`
        insert into public.conversation_calls (organization_id, conversation_id, contact_id, external_id, started_at)
        values ('${GOV_ORG}', '${GOV_CONV_UNASSIGNED}', '${GOV_CONTACT_1}', 'ligacao-1', now());
      `),
    ).toThrow();
    expect(Number(lastLine(sql(`select count(*) from public.conversation_calls where external_id = 'ligacao-1';`)))).toBe(1);
  });

  it("2. outcome só aceita received | accepted | rejected", () => {
    for (const bom of ["received", "accepted", "rejected"]) {
      sql(`update public.conversation_calls set outcome = '${bom}' where id = '${CALL_A}';`);
    }
    for (const ruim of ["missed", "answered", ""]) {
      expect(() => sql(`update public.conversation_calls set outcome = '${ruim}' where id = '${CALL_A}';`)).toThrow();
    }
    // id da ligação vazio ou só com espaços não vale.
    expect(() =>
      sql(`
        insert into public.conversation_calls (organization_id, conversation_id, contact_id, external_id, started_at)
        values ('${GOV_ORG}', '${GOV_CONV_UNASSIGNED}', '${GOV_CONTACT_1}', '   ', now());
      `),
    ).toThrow();
  });

  it("3. quem lê as ligações é quem enxerga a conversa (a visibilidade é herdada)", () => {
    const visiveisAoAgente = countAs(
      GOV_AGENT_A,
      `select count(*) from public.conversation_calls where organization_id = '${GOV_ORG}';`,
    );
    const ligacoesDeConversaVisivel = countAs(
      GOV_AGENT_A,
      `select count(*) from public.conversation_calls k
        where k.organization_id = '${GOV_ORG}'
          and exists (select 1 from public.conversations c where c.id = k.conversation_id);`,
    );
    expect(visiveisAoAgente).toBe(ligacoesDeConversaVisivel);
    // A conversa livre é visível a qualquer agente da organização: a ligação dela aparece (controle positivo).
    expect(
      countAs(GOV_AGENT_A, `select count(*) from public.conversation_calls where id = '${CALL_A}';`),
    ).toBe(1);
  });

  it("4. o navegador NÃO escreve: INSERT, UPDATE e DELETE como usuário não alteram nada", () => {
    for (const quem of [GOV_AGENT_A, GOV_VIEWER]) {
      expect(
        writeCountAs(
          quem,
          `insert into public.conversation_calls (organization_id, conversation_id, contact_id, external_id, started_at)
             values ('${GOV_ORG}', '${GOV_CONV_UNASSIGNED}', '${GOV_CONTACT_1}', 'do-navegador-${quem}', now())`,
        ),
      ).toBe(0);
      expect(writeCountAs(quem, `update public.conversation_calls set outcome = 'rejected' where id = '${CALL_A}'`)).toBe(0);
      expect(writeCountAs(quem, `delete from public.conversation_calls where id = '${CALL_A}'`)).toBe(0);
    }
    expect(Number(lastLine(sql(`select count(*) from public.conversation_calls where organization_id = '${GOV_ORG}';`)))).toBe(2);
  });

  it("4b. `anon` não lê nada (sem privilégio na tabela)", () => {
    // O `revoke all ... from anon` da migration faz o Postgres recusar a leitura de saída — o melhor resultado.
    expect(() =>
      sql(`
        set role anon;
        select count(*) from public.conversation_calls;
      `),
    ).toThrow(/permission denied/);
  });

  it("5. apagar a conversa leva as ligações junto", () => {
    sql(`
      insert into public.conversation_calls (id, organization_id, conversation_id, contact_id, external_id, started_at)
        select 'aeaf3333-0000-4000-8000-0000000000cc', '${GOV_ORG}', c.id, c.contact_id, 'ligacao-cascata', now()
          from public.conversations c where c.id = '${GOV_CONV_UNASSIGNED}';
    `);
    // Sem mexer na conversa compartilhada com outras suítes: a prova usa uma conversa descartável.
    sql(`
      insert into public.contacts (id, organization_id, display_name)
        values ('aeaf4444-0000-4000-8000-0000000000dd', '${GOV_ORG}', 'Contato descartável de ligações')
        on conflict (id) do nothing;
      insert into public.conversations (id, organization_id, contact_id, channel_session_id, status)
        values ('aeaf5555-0000-4000-8000-0000000000ee', '${GOV_ORG}', 'aeaf4444-0000-4000-8000-0000000000dd', '${GOV_SESSION}', 'open')
        on conflict (id) do nothing;
      insert into public.conversation_calls (organization_id, conversation_id, contact_id, external_id, started_at)
        values ('${GOV_ORG}', 'aeaf5555-0000-4000-8000-0000000000ee', 'aeaf4444-0000-4000-8000-0000000000dd', 'ligacao-descartavel', now());
    `);
    expect(Number(lastLine(sql(`select count(*) from public.conversation_calls where external_id = 'ligacao-descartavel';`)))).toBe(1);
    sql(`delete from public.conversations where id = 'aeaf5555-0000-4000-8000-0000000000ee';`);
    expect(Number(lastLine(sql(`select count(*) from public.conversation_calls where external_id = 'ligacao-descartavel';`)))).toBe(0);
    sql(`
      delete from public.conversation_calls where external_id = 'ligacao-cascata';
      delete from public.contacts where id = 'aeaf4444-0000-4000-8000-0000000000dd';
    `);
  });

  it("6. `updated_at` anda quando o desfecho muda", () => {
    const antes = lastLine(sql(`select updated_at::text from public.conversation_calls where id = '${CALL_B}';`));
    sql(`select pg_sleep(0.05); update public.conversation_calls set outcome = 'accepted' where id = '${CALL_B}';`);
    const depois = lastLine(sql(`select updated_at::text from public.conversation_calls where id = '${CALL_B}';`));
    expect(depois).not.toBe(antes);
  });
});
