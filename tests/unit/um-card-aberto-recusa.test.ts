import { describe, expect, it } from "vitest";

import { garantirLeadDaConversa } from "@/lib/leads/nascimento-do-lead";
import { ehCardAbertoDuplicado, INDICE_UM_CARD_ABERTO } from "@/lib/leads/um-card-aberto";

/**
 * A recusa da trava "um card aberto por contato e funil" e o que cada caminho faz com ela — sem banco.
 * A trava em si (e a corrida de verdade) é medida em `tests/invariants/um-card-aberto-por-contato.test.ts`.
 */

describe("ehCardAbertoDuplicado", () => {
  it("reconhece o 23505 que cita o índice da trava", () => {
    expect(
      ehCardAbertoDuplicado({
        code: "23505",
        message: `duplicate key value violates unique constraint "${INDICE_UM_CARD_ABERTO}"`,
      }),
    ).toBe(true);
  });

  it("não confunde com a outra chave única de crm_leads, com outro código nem com ausência de erro", () => {
    expect(
      ehCardAbertoDuplicado({
        code: "23505",
        message: 'duplicate key value violates unique constraint "uniq_crm_leads_org_source_external"',
      }),
    ).toBe(false);
    expect(ehCardAbertoDuplicado({ code: "23503", message: INDICE_UM_CARD_ABERTO })).toBe(false);
    expect(ehCardAbertoDuplicado(null)).toBe(false);
    expect(ehCardAbertoDuplicado(undefined)).toBe(false);
  });
});

/**
 * Um banco de mentira que reproduz a disputa: a pergunta "já existe card aberto?" ouve "não" e, quando a escrita
 * chega, o banco recusa — porque a outra mensagem inseriu no meio.
 */
function bancoQuePerdeAdisputa() {
  const contato = { is_blocked: false, fora_do_funil_em: null, display_name: "Fulano", name: null, phone_number: "+5531999990000", source: null, source_metadata: {} };
  const consulta = (table: string) => {
    const q: Record<string, unknown> = {};
    const encadeia = () => q;
    Object.assign(q, {
      select: encadeia,
      eq: encadeia,
      order: encadeia,
      limit: encadeia,
      maybeSingle: async () => {
        if (table === "contacts") return { data: contato, error: null };
        if (table === "crm_pipelines") return { data: { id: "funil-1" }, error: null };
        if (table === "crm_stages") return { data: { id: "etapa-1" }, error: null };
        return { data: null, error: null }; // crm_leads: "não existe card aberto"
      },
      insert: () => ({
        select: () => ({
          single: async () => ({
            data: null,
            error: { code: "23505", message: `duplicate key value violates unique constraint "${INDICE_UM_CARD_ABERTO}"` },
          }),
        }),
      }),
    });
    return q;
  };
  return { from: consulta } as never;
}

describe("garantirLeadDaConversa: perder a disputa", () => {
  it("é 'ja_existe', e não 'erro' — o card que ficou já é o do contato", async () => {
    const r = await garantirLeadDaConversa(bancoQuePerdeAdisputa(), {
      organizationId: "org-1",
      contactId: "contato-1",
      conversationId: "conversa-1",
      nomeDoContato: "Fulano",
    });
    expect(r).toEqual({ criado: false, motivo: "ja_existe" });
  });
});
