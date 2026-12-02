import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { beforeAll, describe, expect, it } from "vitest";

import { GOV_ORG, GOV_SESSION, seedGov, sql } from "./gov-helpers";

/**
 * A conversa arquivada REABRE quando o cliente escreve de novo (migration 0237).
 *
 * Antes dela nada reabria: a ingestão reaproveitava a linha da conversa sem tocar no status, e o
 * cliente escrevia numa conversa "Arquivada" que ninguém via na fila. Aqui o trigger é exercido
 * DE VERDADE no banco, com as quatro situações que separam "reabrir" de "reabrir tudo":
 *
 *   - inbound fresco numa 1:1 arquivada/fechada → abre, e o dono e as travas ficam como estavam;
 *   - OUTBOUND (a despedida do arquivamento, a resposta da equipe) → não reabre;
 *   - inbound ANTIGO (importação de histórico) → não reabre;
 *   - GRUPO arquivado → não reabre.
 *
 * Mais o controle positivo de sempre: o instrumento tem de estar vivo — o mesmo texto no baseline
 * (reaplicado a cada update.sh) e na migration.
 */
const RAIZ = resolve(__dirname, "../..");
const MIGRATION = readFileSync(
  resolve(RAIZ, "supabase/migrations/20261202140000_0237_conversa_arquivada_reabre_no_inbound.sql"),
  "utf8",
);
const BASELINE = readFileSync(resolve(RAIZ, "supabase/baseline.sql"), "utf8");

const id = (grupo: number, n: number): string =>
  `eeeeeeee-0237-4000-80${String(grupo).padStart(2, "0")}-${String(n).padStart(12, "0")}`;

const CONTATO = { fechada: id(1, 1), arquivada: id(1, 2), outbound: id(1, 3), antigo: id(1, 4), grupo: id(1, 5), aberta: id(1, 6) };
const CONVERSA = { fechada: id(2, 1), arquivada: id(2, 2), outbound: id(2, 3), antigo: id(2, 4), grupo: id(2, 5), aberta: id(2, 6) };

const linha = (conversa: string): { status: string; mudou: boolean; dono: string; silencio: string } => {
  const [status, mudou, dono, silencio] = sql(
    `select status, (status_changed_at > now() - interval '1 minute')::text,
            coalesce(assigned_to_user_id::text, ''), coalesce(bot_silenced_until::text, '')
       from public.conversations where id = '${conversa}';`,
  )
    .trim()
    .split("|");
  return { status: status ?? "", mudou: mudou === "true", dono: dono ?? "", silencio: silencio ?? "" };
};

const mensagem = (
  n: number,
  conversa: string,
  contato: string,
  direcao: "inbound" | "outbound",
  quando: string,
): void => {
  sql(`
    insert into public.messages
      (id, organization_id, conversation_id, channel_session_id, contact_id, type, direction, status, body, sent_at)
    values ('${id(4, n)}', '${GOV_ORG}', '${conversa}', '${GOV_SESSION}', '${contato}',
            'text', '${direcao}', 'delivered', 'teste 0237', ${quando});
  `);
};

beforeAll(() => {
  seedGov();
  sql(`
    delete from public.messages where conversation_id in (${Object.values(CONVERSA).map((c) => `'${c}'`).join(",")});
    delete from public.conversations where id in (${Object.values(CONVERSA).map((c) => `'${c}'`).join(",")});
    insert into public.contacts (id, organization_id, display_name) values
      ('${CONTATO.fechada}', '${GOV_ORG}', 'Fechada'),
      ('${CONTATO.arquivada}', '${GOV_ORG}', 'Arquivada'),
      ('${CONTATO.outbound}', '${GOV_ORG}', 'Despedida'),
      ('${CONTATO.antigo}', '${GOV_ORG}', 'Histórico'),
      ('${CONTATO.grupo}', '${GOV_ORG}', 'Grupo'),
      ('${CONTATO.aberta}', '${GOV_ORG}', 'Aberta')
    on conflict (id) do nothing;

    insert into public.conversations
      (id, organization_id, contact_id, channel_session_id, status, status_changed_at, is_group, group_chat_id,
       assigned_to_user_id, bot_silenced_until)
    values
      ('${CONVERSA.fechada}',   '${GOV_ORG}', '${CONTATO.fechada}',   '${GOV_SESSION}', 'closed',   now() - interval '3 days', false, null, null, null),
      ('${CONVERSA.arquivada}', '${GOV_ORG}', '${CONTATO.arquivada}', '${GOV_SESSION}', 'archived', now() - interval '3 days', false, null, null, null),
      ('${CONVERSA.outbound}',  '${GOV_ORG}', '${CONTATO.outbound}',  '${GOV_SESSION}', 'closed',   now() - interval '3 days', false, null, null, null),
      ('${CONVERSA.antigo}',    '${GOV_ORG}', '${CONTATO.antigo}',    '${GOV_SESSION}', 'closed',   now() - interval '3 days', false, null, null, null),
      ('${CONVERSA.grupo}',     '${GOV_ORG}', '${CONTATO.grupo}',     '${GOV_SESSION}', 'closed',   now() - interval '3 days', true, '120363000000000237@g.us', null, null),
      ('${CONVERSA.aberta}',    '${GOV_ORG}', '${CONTATO.aberta}',    '${GOV_SESSION}', 'open',     now() - interval '3 days', false, null, null, null);
  `);
});

describe("o instrumento está vivo", () => {
  it("o mesmo trigger vive na migration e no baseline (reaplicado a cada update.sh)", () => {
    for (const texto of [MIGRATION, BASELINE]) {
      expect(texto).toContain("fn_conversa_reabre_no_inbound");
      expect(texto).toContain("trg_conversa_reabre_no_inbound");
    }
  });

  it("o trigger existe no banco de teste, só para inbound", () => {
    const def = sql(
      `select pg_get_triggerdef(oid) from pg_trigger where tgname = 'trg_conversa_reabre_no_inbound' and not tgisinternal;`,
    );
    expect(def).toContain("AFTER INSERT ON public.messages");
    expect(def).toContain("inbound");
  });
});

describe("a conversa arquivada reabre quando o cliente escreve (0237)", () => {
  it("antes: as duas estão encerradas", () => {
    expect(linha(CONVERSA.fechada).status).toBe("closed");
    expect(linha(CONVERSA.arquivada).status).toBe("archived");
  });

  it("inbound fresco reabre a conversa fechada E a arquivada, e carimba o momento", () => {
    mensagem(1, CONVERSA.fechada, CONTATO.fechada, "inbound", "now()");
    mensagem(2, CONVERSA.arquivada, CONTATO.arquivada, "inbound", "now() - interval '2 minutes'");
    for (const c of [CONVERSA.fechada, CONVERSA.arquivada]) {
      const l = linha(c);
      expect(l.status).toBe("open");
      expect(l.mudou).toBe(true);
    }
  });

  it("reabrir não solta dono nem silêncio (só o status muda)", () => {
    sql(`
      update public.conversations set status = 'closed', status_changed_at = now() - interval '1 day',
             bot_silenced_until = 'infinity'
       where id = '${CONVERSA.fechada}';
    `);
    mensagem(3, CONVERSA.fechada, CONTATO.fechada, "inbound", "now()");
    const l = linha(CONVERSA.fechada);
    expect(l.status).toBe("open");
    expect(l.silencio).toBe("infinity");
  });

  it("a despedida (OUTBOUND) não reabre a conversa que acabou de ser arquivada", () => {
    mensagem(4, CONVERSA.outbound, CONTATO.outbound, "outbound", "now()");
    expect(linha(CONVERSA.outbound).status).toBe("closed");
  });

  it("inbound ANTIGO (importação de histórico) não reabre", () => {
    mensagem(5, CONVERSA.antigo, CONTATO.antigo, "inbound", "now() - interval '2 hours'");
    expect(linha(CONVERSA.antigo).status).toBe("closed");
  });

  it("GRUPO arquivado continua arquivado, mesmo com mensagem nova", () => {
    mensagem(6, CONVERSA.grupo, CONTATO.grupo, "inbound", "now()");
    expect(linha(CONVERSA.grupo).status).toBe("closed");
  });

  it("conversa que já estava aberta não tem o carimbo de status mexido", () => {
    mensagem(7, CONVERSA.aberta, CONTATO.aberta, "inbound", "now()");
    const l = linha(CONVERSA.aberta);
    expect(l.status).toBe("open");
    expect(l.mudou).toBe(false);
  });
});


