/**
 * O menu do botão direito na conversa da lista do Inbox (pedido do dono, 02/12/2026): transferir,
 * lembrar, marcar como aguardando equipe e marcar como não lida — sem abrir a conversa.
 *
 * Mede o que só o componente decide: QUAIS itens aparecem em cada situação (conversa lida, não lida, já
 * aguardando equipe, arquivada, empresa com ou sem setores), que clicar não abre a conversa, e que
 * cada item chama a rota certa. As rotas em si têm o teste delas.
 */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type * as CanaisModule from "@/hooks/channels/useChannelSessions";
import { ConversationListItem } from "@/components/inbox/ConversationListItem";
import type { ConversationWithContact } from "@/hooks/inbox/useConversationsRealtime";
import type { ActiveOrg } from "@/lib/auth/types";

const { postMock, deleteMock, setoresDaOrg } = vi.hoisted(() => ({
  postMock: vi.fn(),
  deleteMock: vi.fn(),
  setoresDaOrg: { lista: [] as Array<{ id: string; name: string }> },
}));

vi.mock("@/lib/api/client", () => ({
  apiClient: {
    post: (...args: unknown[]) => postMock(...args),
    delete: (...args: unknown[]) => deleteMock(...args),
  },
}));
vi.mock("@/components/feedback/ApiErrorToast", () => ({ showApiError: vi.fn() }));
vi.mock("@/hooks/setores/useSetores", () => ({
  useSetores: () => ({ data: setoresDaOrg.lista, isLoading: false }),
  useMapaDeSetores: () => new Map(),
}));
vi.mock("@/hooks/auth/AuthProvider", () => ({
  useAuth: () => ({
    user: { id: "u1" },
    activeOrg: { orgId: "org-1", name: "Org", role: "manager", visibility_mode: "all" } satisfies ActiveOrg,
  }),
}));
vi.mock("@/hooks/channels/useChannelSessions", async (original) => {
  const real = await original<typeof CanaisModule>();
  return { ...real, useChannelSessions: () => ({ data: [] }) };
});
// Os diálogos de transferir têm o teste deles: aqui só interessa que o menu os ABRE (e que ele não os
// derruba ao fechar). Um pedaço de texto no lugar basta.
vi.mock("@/components/inbox/ReassignDialog", () => ({
  ReassignDialog: ({ open }: { open: boolean }) => (open ? <div data-testid="dialogo-transferir" /> : null),
}));
vi.mock("@/components/setores/TransferirParaSetorDialog", () => ({
  TransferirParaSetorDialog: ({ open }: { open: boolean }) => (open ? <div data-testid="dialogo-setor" /> : null),
}));

const agora = () => new Date().toISOString();

function conversa(over: Record<string, unknown> = {}): ConversationWithContact {
  return {
    id: "c1",
    organization_id: "org-1",
    contact_id: "ct1",
    channel_session_id: "s1",
    channel: "whatsapp",
    status: "open",
    is_group: false,
    last_message_at: agora(),
    last_message_preview: "olá",
    last_message_direction: "inbound",
    last_message_type: "text",
    last_message_status: "delivered",
    unread_count_for_assignee: 0,
    created_at: agora(),
    contacts: {
      id: "ct1",
      display_name: "Cliente",
      name: null,
      phone_number: "+595999",
      tags: [],
      is_blocked: false,
      is_anonymized: false,
    },
    ...over,
  } as unknown as ConversationWithContact;
}

const onSelect = vi.fn();

function pintar(c: ConversationWithContact, isSelected = false) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <ConversationListItem conversation={c} isSelected={isSelected} onSelect={onSelect} />
    </QueryClientProvider>,
  );
}

/** Botão direito na linha. Devolve se o menu NATIVO do navegador foi impedido. */
function botaoDireito(): boolean {
  const linha = document.querySelector<HTMLElement>("[data-conversation-id]")!;
  // `fireEvent` devolve `false` quando alguém chamou `preventDefault`.
  return !fireEvent.contextMenu(linha, { clientX: 120, clientY: 80 });
}

const menu = () => screen.findByTestId("menu-de-contexto-da-conversa");

beforeEach(() => {
  postMock.mockReset().mockResolvedValue({ data: {} });
  deleteMock.mockReset().mockResolvedValue({ data: {} });
  onSelect.mockReset();
  setoresDaOrg.lista = [];
});
afterEach(cleanup);

describe("o botão direito na linha da conversa", () => {
  it("abre o menu do CRM (e impede o do navegador) sem abrir a conversa", async () => {
    pintar(conversa());
    expect(screen.queryByTestId("menu-de-contexto-da-conversa")).not.toBeInTheDocument();

    expect(botaoDireito()).toBe(true);
    await menu();
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("oferece as quatro ações do dia a dia", async () => {
    pintar(conversa());
    botaoDireito();
    await menu();

    expect(screen.getByRole("menuitem", { name: "Transferir" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Lembrar" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Marcar como aguardando equipe" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Marcar como não lida" })).toBeInTheDocument();
  });

  it("fecha com Esc sem fazer nada", async () => {
    pintar(conversa());
    botaoDireito();
    fireEvent.keyDown(await menu(), { key: "Escape" });

    await waitFor(() => expect(screen.queryByTestId("menu-de-contexto-da-conversa")).not.toBeInTheDocument());
    expect(postMock).not.toHaveBeenCalled();
    expect(onSelect).not.toHaveBeenCalled();
  });
});

describe("marcar como aguardando equipe", () => {
  it("conversa que ninguém marcou: o item marca (POST) e a conversa não abre", async () => {
    pintar(conversa());
    botaoDireito();
    await menu();
    fireEvent.click(screen.getByRole("menuitem", { name: "Marcar como aguardando equipe" }));

    await waitFor(() => expect(postMock).toHaveBeenCalledWith("/api/v1/conversations/c1/awaiting-team", {}));
    expect(onSelect).not.toHaveBeenCalled();
    // Escolher fecha o menu.
    await waitFor(() => expect(screen.queryByTestId("menu-de-contexto-da-conversa")).not.toBeInTheDocument());
  });

  it("conversa já aguardando a equipe: o item vira 'Tirar de aguardando equipe' e desmarca (DELETE)", async () => {
    pintar(conversa({ aguardando_equipe_desde: agora() }));
    botaoDireito();
    await menu();

    expect(screen.queryByRole("menuitem", { name: "Marcar como aguardando equipe" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("menuitem", { name: "Tirar de aguardando equipe" }));
    await waitFor(() => expect(deleteMock).toHaveBeenCalledWith("/api/v1/conversations/c1/awaiting-team"));
    expect(postMock).not.toHaveBeenCalled();
  });
});

describe("marcar como não lida / lida", () => {
  it("conversa lida: 'Marcar como não lida' chama mark-unread", async () => {
    pintar(conversa());
    botaoDireito();
    await menu();
    fireEvent.click(screen.getByRole("menuitem", { name: "Marcar como não lida" }));

    await waitFor(() => expect(postMock).toHaveBeenCalledWith("/api/v1/conversations/c1/mark-unread", {}));
    expect(onSelect).not.toHaveBeenCalled(); // não é a conversa aberta: nada a fechar
  });

  it("a conversa ABERTA marcada como não lida é fechada — senão seria lida sozinha 1,5s depois", async () => {
    pintar(conversa(), true);
    botaoDireito();
    await menu();
    fireEvent.click(screen.getByRole("menuitem", { name: "Marcar como não lida" }));

    expect(onSelect).toHaveBeenCalledWith(null);
    await waitFor(() => expect(postMock).toHaveBeenCalledWith("/api/v1/conversations/c1/mark-unread", {}));
  });

  it("conversa com mensagem nova: o item é o contrário — 'Marcar como lida' chama mark-read", async () => {
    pintar(conversa({ unread_count_for_assignee: 3 }));
    botaoDireito();
    await menu();

    expect(screen.queryByRole("menuitem", { name: "Marcar como não lida" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("menuitem", { name: "Marcar como lida" }));
    await waitFor(() => expect(postMock).toHaveBeenCalledWith("/api/v1/conversations/c1/mark-read", {}));
  });
});

describe("transferir", () => {
  it("'Transferir' troca o menu pelo diálogo — e o diálogo NÃO é derrubado quando o menu fecha", async () => {
    pintar(conversa());
    botaoDireito();
    await menu();
    fireEvent.click(screen.getByRole("menuitem", { name: "Transferir" }));

    expect(await screen.findByTestId("dialogo-transferir")).toBeInTheDocument();
    expect(screen.queryByTestId("menu-de-contexto-da-conversa")).not.toBeInTheDocument();
    // Dá tempo de qualquer "fechou" atrasado do menu chegar: o diálogo tem de continuar lá.
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.getByTestId("dialogo-transferir")).toBeInTheDocument();
  });

  it("'Transferir para setor…' só existe quando a empresa tem setores", async () => {
    pintar(conversa());
    botaoDireito();
    await menu();
    expect(screen.queryByRole("menuitem", { name: "Transferir para setor…" })).not.toBeInTheDocument();
    cleanup();

    setoresDaOrg.lista = [{ id: "s1", name: "Financeiro" }];
    pintar(conversa());
    botaoDireito();
    await menu();
    fireEvent.click(screen.getByRole("menuitem", { name: "Transferir para setor…" }));
    expect(await screen.findByTestId("dialogo-setor")).toBeInTheDocument();
  });
});

describe("conversa encerrada", () => {
  it("não aceita ação de atendimento: sobra só a marcação de lida/não lida", async () => {
    pintar(conversa({ status: "archived" }));
    botaoDireito();
    await menu();

    expect(screen.queryByRole("menuitem", { name: "Transferir" })).not.toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Lembrar" })).not.toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Marcar como aguardando equipe" })).not.toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Marcar como não lida" })).toBeInTheDocument();
  });
});
