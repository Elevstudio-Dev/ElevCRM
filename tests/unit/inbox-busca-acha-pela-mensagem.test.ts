/**
 * A BUSCA DO INBOX ACHA A CONVERSA POR QUALQUER MENSAGEM, NÃO SÓ PELA ÚLTIMA.
 *
 * O campo promete "Buscar por nome, telefone ou mensagem", mas o predicado só
 * olhava `last_message_preview` — a última mensagem. Quem procurava um trecho
 * dito três mensagens atrás não achava a conversa (pedido do Carlos, 30/11).
 *
 * O conserto consulta `messages.body` da MESMA organização e soma os ids das
 * conversas ao predicado da lista, sem perder nome, telefone e prévia.
 */
import { describe, expect, it } from "vitest";

import {
  conversasComMensagem,
  listConversationsHandler,
} from "@/app/api/v1/conversations/_handler";

interface Chamada {
  tabela: string;
  metodo: string;
  args: unknown[];
}

function fakeSupabase(respostas: Record<string, unknown[]>) {
  const chamadas: Chamada[] = [];
  const client = {
    from: (tabela: string) => {
      const proxy: Record<string, unknown> = new Proxy(
        {},
        {
          get(_t, prop) {
            if (prop === "then") {
              return (ok: (v: unknown) => unknown) =>
                ok({ data: respostas[tabela] ?? [], error: null });
            }
            return (...args: unknown[]) => {
              chamadas.push({ tabela, metodo: String(prop), args });
              return proxy;
            };
          },
        },
      );
      return proxy;
    },
  };
  return { client: client as never, chamadas };
}

const ctx = {
  organization_id: "org-1",
  requestId: "req-1",
  actor: { type: "user" as const, id: "user-1" },
} as never;

const args = (c: Chamada[], tabela: string, metodo: string) =>
  c.filter((x) => x.tabela === tabela && x.metodo === metodo).flatMap((x) => x.args).join(" | ");

async function buscar(search: string, respostas: Record<string, unknown[]>) {
  const { client, chamadas } = fakeSupabase(respostas);
  await listConversationsHandler(client, ctx, { limit: 50, search } as never);
  return chamadas;
}

describe("busca do inbox — o corpo das mensagens entra no predicado", () => {
  it("⭐ um trecho de mensagem antiga encontra a conversa", async () => {
    const c = await buscar("clareamento", {
      messages: [{ conversation_id: "conv-antiga" }],
    });

    expect(args(c, "messages", "ilike"), "não procurou no corpo das mensagens").toContain("body");
    expect(args(c, "messages", "ilike")).toContain("%clareamento%");
    expect(
      args(c, "messages", "eq"),
      "consulta em messages sem filtro de organização — service role bypassa RLS",
    ).toContain("org-1");
    expect(c.some((x) => x.tabela === "messages" && x.metodo === "limit")).toBe(true);

    const filtro = args(c, "conversations", "or");
    expect(filtro, "a conversa achada pela mensagem não chegou à lista").toContain(
      "id.in.(conv-antiga)",
    );
    expect(filtro, "a busca pela última mensagem foi perdida").toContain("last_message_preview");
  });

  it("nome, telefone e mensagem somam no mesmo predicado", async () => {
    const c = await buscar("Maria", {
      contacts: [{ id: "contato-maria" }],
      messages: [{ conversation_id: "conv-x" }],
    });
    const filtro = args(c, "conversations", "or");
    expect(filtro).toContain("contact_id.in.(contato-maria)");
    expect(filtro).toContain("id.in.(conv-x)");
    expect(filtro).toContain("last_message_preview");
  });

  it("sem mensagem casada, não monta `id.in.()` vazio (o PostgREST recusa)", async () => {
    const c = await buscar("orçamento", {});
    expect(JSON.stringify(c)).not.toContain("id.in.()");
    expect(JSON.stringify(c.filter((x) => x.tabela === "conversations"))).toContain(
      "last_message_preview",
    );
  });

  it("termo curto não varre as mensagens", async () => {
    const c = await buscar("oi", {});
    expect(c.filter((x) => x.tabela === "messages")).toEqual([]);
  });

  it("várias mensagens da mesma conversa viram um id só", async () => {
    const { client } = fakeSupabase({
      messages: [
        { conversation_id: "a" },
        { conversation_id: "b" },
        { conversation_id: "a" },
        { conversation_id: null },
      ],
    });
    expect(await conversasComMensagem(client, "org-1", "limpeza")).toEqual(["a", "b"]);
  });
});
