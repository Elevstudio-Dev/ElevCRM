/**
 * A Fila em três blocos (pedido do dono, 01/12/2026): "Aguardando a resposta da equipe" no topo,
 * "Precisam de uma pessoa" no meio e "Com a IA" embaixo — e a visão "Automático" sai do menu, porque o que
 * o automático conduz passou a morar no terceiro bloco.
 *
 * O que se prende aqui:
 *   1. os três cabeçalhos aparecem SEMPRE e NESTA ORDEM, mesmo com tudo vazio (a atendente aprende onde olhar);
 *   2. a conversa que cai em dois blocos aparece UMA vez, no primeiro (a que espera a equipe costuma estar
 *      com o automático no comando, e responderia também ao bloco "Com a IA");
 *   3. só o bloco "Precisam de uma pessoa" numera e conta espera — misturar numeração com o resto
 *      mentiria sobre a ordem de atendimento;
 *   4. cada bloco pagina sozinho;
 *   5. sem automático na organização o bloco "Com a IA" não existe (a Fila já traria o automático);
 *   6. o menu de visões não oferece mais "Automático" e continua oferecendo "Aguardando equipe".
 */
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type * as CanaisModule from "@/hooks/channels/useChannelSessions";
import { ConversationList, type SecaoDaLista } from "@/components/inbox/ConversationList";
import { InboxFilters, visibleInboxTabs, type InboxFiltersValue } from "@/components/inbox/InboxFilters";
import { tabToFilter } from "@/components/inbox/InboxLayout";
import type { ConversationWithContact } from "@/hooks/inbox/useConversationsRealtime";
import type { ActiveOrg } from "@/lib/auth/types";
import {
  blocosDaFila,
  filtrosComunsDaLista,
  semRepetidasEntreBlocos,
} from "@/lib/inbox/fila-em-blocos";

vi.mock("@/hooks/setores/useSetores", () => ({
  useSetores: () => ({ data: [], isLoading: false }),
  useMapaDeSetores: () => new Map(),
}));
vi.mock("@/hooks/auth/AuthProvider", () => ({
  useAuth: () => ({
    activeOrg: { orgId: "org-1", name: "Org", role: "manager", visibility_mode: "all" } satisfies ActiveOrg,
  }),
}));
vi.mock("@/hooks/channels/useChannelSessions", async (original) => {
  const real = await original<typeof CanaisModule>();
  return { ...real, useChannelSessions: () => ({ data: [] }) };
});
vi.mock("@/hooks/inbox/useConversationTags", () => ({
  useConversationTagVocabulary: () => ({ data: [] }),
}));
vi.mock("@/hooks/inbox/useConversationCounts", () => ({
  useConversationCounts: () => ({ data: { fila: 4, mine: 2, all: 9, grupos: 1, automatico: 3 } }),
}));
vi.mock("@/hooks/ai/useAutomaticoAtivo", () => ({
  useAutomaticoAtivo: () => ({ data: true }),
}));
vi.mock("@/hooks/inbox/useLimiteDeResposta", () => ({
  useLimiteDeResposta: () => 30,
}));

afterEach(cleanup);

const agora = () => new Date().toISOString();

function conversa(id: string, nome: string): ConversationWithContact {
  return {
    id,
    organization_id: "org",
    contact_id: `ct-${id}`,
    channel_session_id: "s1",
    channel: "whatsapp",
    status: "open",
    is_group: false,
    last_message_at: agora(),
    last_inbound_at: agora(),
    last_message_preview: "mensagem de teste",
    last_message_direction: "inbound",
    last_message_type: "text",
    last_message_status: "delivered",
    unread_count_for_assignee: 0,
    created_at: agora(),
    assigned_to_user_id: null,
    contacts: {
      id: `ct-${id}`,
      display_name: nome,
      name: null,
      phone_number: "+595999",
      tags: [],
      is_blocked: false,
      is_anonymized: false,
    },
  } as unknown as ConversationWithContact;
}

function consulta(
  lista: ConversationWithContact[],
  extra: { hasNextPage?: boolean; fetchNextPage?: () => void } = {},
): SecaoDaLista["query"] {
  return {
    data: { pages: [{ data: lista }] },
    isLoading: false,
    isError: false,
    hasNextPage: extra.hasNextPage ?? false,
    isFetchingNextPage: false,
    fetchNextPage: extra.fetchNextPage ?? vi.fn(),
    refetch: vi.fn(),
  } as unknown as SecaoDaLista["query"];
}

function secoes(
  equipe: SecaoDaLista["query"],
  pessoa: SecaoDaLista["query"],
  ia?: SecaoDaLista["query"],
): SecaoDaLista[] {
  return [
    { chave: "equipe", titulo: "Aguardando a resposta da equipe", vazio: "Nenhuma conversa esperando a equipe.", query: equipe, destaque: true },
    { chave: "pessoa", titulo: "Precisam de uma pessoa", vazio: "Ninguém esperando uma pessoa agora.", query: pessoa, numerar: true },
    ...(ia ? [{ chave: "ia" as const, titulo: "Com a IA", vazio: "Nenhuma conversa com a IA agora.", query: ia }] : []),
  ];
}

function pintar(s: SecaoDaLista[], extra: { clientFilter?: (c: ConversationWithContact) => boolean } = {}) {
  const pessoa = s.find((x) => x.chave === "pessoa")!;
  return render(
    <ConversationList
      listQuery={pessoa.query}
      filters={{ comando: ["aguardando"], is_group: false }}
      selectedId={null}
      onSelect={() => {}}
      secoes={s}
      {...extra}
    />,
  );
}

describe("as regras puras", () => {
  it("sem automático na organização, o bloco 'Com a IA' não existe", () => {
    expect(blocosDaFila(false)).toEqual(["equipe", "pessoa"]);
  });
  it("com automático (ou sem saber ainda), são os três, nesta ordem", () => {
    expect(blocosDaFila(true)).toEqual(["equipe", "pessoa", "ia"]);
    expect(blocosDaFila(undefined)).toEqual(["equipe", "pessoa", "ia"]);
  });
  it("a conversa que cai em dois blocos fica só no primeiro, e a ordem interna não muda", () => {
    const a = conversa("a", "A");
    const b = conversa("b", "B");
    const c = conversa("c", "C");
    const [equipe, pessoa, ia] = semRepetidasEntreBlocos([[a], [b], [c, a, b]]);
    expect(equipe!.map((x) => x.id)).toEqual(["a"]);
    expect(pessoa!.map((x) => x.id)).toEqual(["b"]);
    expect(ia!.map((x) => x.id)).toEqual(["c"]);
  });
  it("os filtros comuns levam só busca, número, tag e setor — nada dos próprios de cada bloco", () => {
    expect(
      filtrosComunsDaLista({
        comando: ["aguardando"],
        is_group: false,
        exclude_finished: true,
        search: "ana",
        channel_session_id: "s1",
        tag: "anúncio",
        sector_id: "sem",
      }),
    ).toEqual({ search: "ana", channel_session_id: "s1", tag: "anúncio", sector_id: "sem" });
  });
  it("a pergunta de cada bloco: equipe, pessoa e IA", () => {
    expect(tabToFilter("equipe")).toEqual({ aguardando_equipe: true, exclude_finished: true, is_group: false });
    expect(tabToFilter("unassigned")).toEqual({ comando: ["aguardando"], is_group: false });
    expect(tabToFilter("ai")).toEqual({ comando: ["automatico"], is_group: false });
  });
});

describe("a Fila desenhada em blocos", () => {
  it("os três cabeçalhos aparecem nesta ordem, inclusive com tudo vazio", () => {
    pintar(secoes(consulta([]), consulta([]), consulta([])));
    const blocos = screen.getAllByRole("region").map((el) => el.getAttribute("data-testid"));
    expect(blocos).toEqual(["bloco-equipe", "bloco-pessoa", "bloco-ia"]);
    expect(screen.getByText("Nenhuma conversa esperando a equipe.")).toBeTruthy();
    expect(screen.getByText("Ninguém esperando uma pessoa agora.")).toBeTruthy();
    expect(screen.getByText("Nenhuma conversa com a IA agora.")).toBeTruthy();
  });

  it("cada conversa vai ao bloco da sua pergunta", () => {
    pintar(
      secoes(
        consulta([conversa("e1", "Espera Equipe")]),
        consulta([conversa("p1", "Espera Pessoa")]),
        consulta([conversa("i1", "Fala Com IA")]),
      ),
    );
    expect(within(screen.getByTestId("bloco-equipe")).getByText("Espera Equipe")).toBeTruthy();
    expect(within(screen.getByTestId("bloco-pessoa")).getByText("Espera Pessoa")).toBeTruthy();
    expect(within(screen.getByTestId("bloco-ia")).getByText("Fala Com IA")).toBeTruthy();
    expect(within(screen.getByTestId("bloco-pessoa")).queryByText("Fala Com IA")).toBeNull();
    expect(within(screen.getByTestId("bloco-ia")).queryByText("Espera Pessoa")).toBeNull();
  });

  it("a conversa que espera a equipe E está com a IA aparece uma vez só, no bloco da equipe", () => {
    const dupla = conversa("d1", "Aparece Uma Vez");
    pintar(secoes(consulta([dupla]), consulta([]), consulta([dupla, conversa("i1", "Só IA")])));
    expect(screen.getAllByText("Aparece Uma Vez")).toHaveLength(1);
    expect(within(screen.getByTestId("bloco-equipe")).getByText("Aparece Uma Vez")).toBeTruthy();
    expect(within(screen.getByTestId("bloco-ia")).getByText("Só IA")).toBeTruthy();
  });

  it("só o bloco 'Precisam de uma pessoa' numera as conversas", () => {
    pintar(
      secoes(
        consulta([conversa("e1", "Equipe Um")]),
        consulta([conversa("p1", "Pessoa Um"), conversa("p2", "Pessoa Dois")]),
        consulta([conversa("i1", "IA Um")]),
      ),
    );
    const pessoa = within(screen.getByTestId("bloco-pessoa"));
    expect(pessoa.getByText("1º")).toBeTruthy();
    expect(pessoa.getByText("2º")).toBeTruthy();
    expect(within(screen.getByTestId("bloco-equipe")).queryByText("1º")).toBeNull();
    expect(within(screen.getByTestId("bloco-ia")).queryByText("1º")).toBeNull();
  });

  it("cada bloco pagina sozinho e a contagem avisa quando há mais", async () => {
    const maisIA = vi.fn();
    pintar(secoes(consulta([]), consulta([]), consulta([conversa("i1", "IA Um")], { hasNextPage: true, fetchNextPage: maisIA })));
    expect(within(screen.getByTestId("bloco-equipe")).queryByText("Carregar mais")).toBeNull();
    expect(within(screen.getByTestId("bloco-pessoa")).queryByText("Carregar mais")).toBeNull();
    await userEvent.click(within(screen.getByTestId("bloco-ia")).getByText("Carregar mais"));
    expect(maisIA).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("contagem-ia").textContent).toBe("1+");
    expect(screen.getByTestId("contagem-equipe").textContent).toBe("0");
  });

  it("sem o bloco 'Com a IA' (organização sem automático) ele não é desenhado", () => {
    pintar(secoes(consulta([]), consulta([conversa("p1", "Pessoa Um")])));
    expect(screen.queryByTestId("bloco-ia")).toBeNull();
    expect(screen.getByTestId("bloco-pessoa")).toBeTruthy();
  });

  it("o filtro 'Não lidas' vale para os três blocos", () => {
    const lida = conversa("p1", "Já Lida");
    const naoLida = { ...conversa("p2", "Não Lida"), unread_count_for_assignee: 2 } as ConversationWithContact;
    pintar(secoes(consulta([]), consulta([lida, naoLida]), consulta([])), {
      clientFilter: (c) => (c.unread_count_for_assignee ?? 0) > 0,
    });
    expect(screen.queryByText("Já Lida")).toBeNull();
    expect(screen.getByText("Não Lida")).toBeTruthy();
  });
});

describe("o menu de visões", () => {
  const VALUE: InboxFiltersValue = { tab: "unassigned", search: "", onlyUnread: false };

  it("não oferece mais 'Automático', e continua oferecendo 'Aguardando equipe'", async () => {
    render(<InboxFilters value={VALUE} onChange={() => {}} />);
    await userEvent.click(screen.getByTestId("visao-do-inbox"));
    expect(await screen.findByRole("menuitem", { name: /Fila/ })).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: /Aguardando equipe/ })).toBeTruthy();
    expect(screen.queryByRole("menuitem", { name: /Autom/ })).toBeNull();
  });

  it("a visão 'ai' não está mais entre as visíveis", () => {
    expect(visibleInboxTabs("manager", "all")).not.toContain("ai");
  });
});
