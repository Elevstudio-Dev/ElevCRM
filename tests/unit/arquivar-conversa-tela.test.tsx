import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ArquivadoNaTela } from "@/hooks/inbox/useArquivarConversa";
import { TEXTO_DE_DESPEDIDA } from "@/lib/inbox/despedida";

/**
 * O BOTÃO ARQUIVAR NA TELA: a pergunta "ganho ou perdido?", o motivo da perda e a caixa da despedida.
 *
 * O que se protege: a pessoa vê o TEXTO que o cliente vai receber antes de confirmar; ganho não carrega
 * pedido de despedida nem motivo; perdido não confirma sem motivo; grupo nem oferece a caixa; e o que
 * aconteceu com a despedida (saiu, foi dispensada, falhou) é DITO — nunca fica implícito.
 */
const post = vi.fn();
vi.mock("@/lib/api/client", () => ({ apiClient: { post: (...a: unknown[]) => post(...a) } }));
const toast = vi.hoisted(() => ({ success: vi.fn(), warning: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));
vi.mock("@/components/feedback/ApiErrorToast", () => ({ showApiError: vi.fn() }));

import { ArquivarConversaDialog, mensagemDoArquivamento } from "@/components/inbox/ArquivarConversaDialog";
import { LoseLeadDialog } from "@/components/kanban/LoseLeadDialog";

const CONV = "c-1";

const resposta = (despedida: ArquivadoNaTela["despedida"]) => ({
  data: { conversation: { id: CONV, status: "closed" }, negocios_encerrados: 1, despedida },
});

function abrir(isGroup = false) {
  const onOpenChange = vi.fn();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ArquivarConversaDialog open onOpenChange={onOpenChange} conversationId={CONV} isGroup={isGroup} />
    </QueryClientProvider>,
  );
  return { onOpenChange };
}

beforeEach(() => {
  post.mockReset();
  toast.success.mockClear();
  toast.warning.mockClear();
  post.mockResolvedValue(resposta({ situacao: "nao_pedida" }));
});
afterEach(cleanup);

describe("Arquivar — a pergunta do desfecho", () => {
  it("sem escolher nada, Arquivar fica desligado", () => {
    abrir();
    expect(screen.getByTestId("arquivar-confirmar")).toBeDisabled();
  });

  it("GANHO: não pede motivo, não mostra despedida, e o pedido não carrega nenhum dos dois", async () => {
    const u = userEvent.setup();
    const { onOpenChange } = abrir();

    await u.click(screen.getByTestId("desfecho-ganho"));
    expect(screen.queryByTestId("arquivar-motivo-da-perda")).toBeNull();
    expect(screen.queryByTestId("arquivar-enviar-despedida")).toBeNull();
    expect(screen.getByText(/Nenhuma mensagem é enviada ao cliente/)).toBeTruthy();

    await u.click(screen.getByTestId("arquivar-confirmar"));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledWith(`/api/v1/conversations/${CONV}/archive`, { desfecho: "won" });
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Conversa arquivada."));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("PERDIDO: abre o motivo, a caixa da despedida vem MARCADA e mostra o texto exato que o cliente receberá", async () => {
    const u = userEvent.setup();
    abrir();

    await u.click(screen.getByTestId("desfecho-perdido"));
    expect(screen.getByTestId("arquivar-motivo-da-perda")).toBeTruthy();
    expect((screen.getByTestId("arquivar-enviar-despedida") as HTMLInputElement).checked).toBe(true);
    expect(screen.getByTestId("arquivar-texto-da-despedida").textContent).toContain(TEXTO_DE_DESPEDIDA);
  });

  it("PERDIDO sem motivo não confirma; com motivo, o pedido leva motivo e despedida", async () => {
    const u = userEvent.setup();
    abrir();

    await u.click(screen.getByTestId("desfecho-perdido"));
    expect(screen.getByTestId("arquivar-confirmar")).toBeDisabled();

    await u.click(screen.getByLabelText("Preço"));
    expect(screen.getByTestId("arquivar-confirmar")).not.toBeDisabled();
    await u.click(screen.getByTestId("arquivar-confirmar"));

    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledWith(`/api/v1/conversations/${CONV}/archive`, {
      desfecho: "lost",
      lost_reason: "price",
      send_farewell: true,
    });
  });

  it("desmarcar a caixa tira o texto da tela e o pedido vai com send_farewell=false", async () => {
    const u = userEvent.setup();
    abrir();

    await u.click(screen.getByTestId("desfecho-perdido"));
    await u.click(screen.getByLabelText("Preço"));
    await u.click(screen.getByTestId("arquivar-enviar-despedida"));
    expect(screen.queryByTestId("arquivar-texto-da-despedida")).toBeNull();

    await u.click(screen.getByTestId("arquivar-confirmar"));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]?.[1]).toMatchObject({ desfecho: "lost", send_farewell: false });
  });

  it("'Outro motivo' manda o detalhe digitado como motivo", async () => {
    const u = userEvent.setup();
    abrir();

    await u.click(screen.getByTestId("desfecho-perdido"));
    await u.click(screen.getByLabelText("Outro motivo"));
    await u.type(screen.getByLabelText(/Detalhe/), "mudou de cidade");
    await u.click(screen.getByTestId("arquivar-confirmar"));

    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]?.[1]).toMatchObject({ lost_reason: "mudou de cidade" });
  });

  it("GRUPO: perdido pede motivo, mas a caixa da despedida nem aparece e o pedido não despede", async () => {
    const u = userEvent.setup();
    abrir(true);

    await u.click(screen.getByTestId("desfecho-perdido"));
    expect(screen.queryByTestId("arquivar-enviar-despedida")).toBeNull();
    await u.click(screen.getByLabelText("Preço"));
    await u.click(screen.getByTestId("arquivar-confirmar"));

    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]?.[1]).toMatchObject({ send_farewell: false });
  });

  it("a despedida FALHOU: a conversa ficou arquivada e a pessoa é avisada com aviso, não com sucesso", async () => {
    post.mockResolvedValue(resposta({ situacao: "falhou", erro: "sessão desconectada" }));
    const u = userEvent.setup();
    abrir();

    await u.click(screen.getByTestId("desfecho-perdido"));
    await u.click(screen.getByLabelText("Preço"));
    await u.click(screen.getByTestId("arquivar-confirmar"));

    await waitFor(() => expect(toast.warning).toHaveBeenCalledTimes(1));
    expect(String(toast.warning.mock.calls[0]?.[0])).toContain("NÃO saiu");
    expect(String(toast.warning.mock.calls[0]?.[0])).toContain("sessão desconectada");
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("se o servidor recusa, o diálogo FICA aberto (nada de fechar e fingir que arquivou)", async () => {
    post.mockRejectedValue(new Error("422"));
    const u = userEvent.setup();
    const { onOpenChange } = abrir();

    await u.click(screen.getByTestId("desfecho-ganho"));
    await u.click(screen.getByTestId("arquivar-confirmar"));

    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });
});

describe("mensagemDoArquivamento — o que a pessoa lê", () => {
  const t = (s: string) => s;
  const com = (despedida: ArquivadoNaTela["despedida"]) =>
    mensagemDoArquivamento({ conversation: {} as never, negocios_encerrados: 0, despedida }, t);

  it("enviada: sucesso, dizendo que a despedida saiu", () => {
    expect(com({ situacao: "enviada" })).toEqual({
      nivel: "sucesso",
      texto: "Conversa arquivada. A despedida foi enviada ao cliente.",
    });
  });

  it("dispensada: aviso com o motivo em português", () => {
    const r = com({ situacao: "dispensada", motivo: "ja_enviada" });
    expect(r.nivel).toBe("aviso");
    expect(r.texto).toContain("já foi enviada uma despedida");
  });

  it("falhou: aviso com o erro", () => {
    const r = com({ situacao: "falhou", erro: "janela fechada" });
    expect(r.nivel).toBe("aviso");
    expect(r.texto).toContain("janela fechada");
  });

  it("não pedida (ganho ou caixa desmarcada): só diz que arquivou", () => {
    expect(com({ situacao: "nao_pedida" })).toEqual({ nivel: "sucesso", texto: "Conversa arquivada." });
  });
});

describe("Perder no funil — a despedida e o aviso", () => {
  function abrirPerder() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <LoseLeadDialog open onOpenChange={vi.fn()} leadId="lead-1" pipelineId="pipe-1" />
      </QueryClientProvider>,
    );
  }

  it("a caixa da despedida vem marcada, mostra o texto e o pedido leva send_farewell=true", async () => {
    post.mockResolvedValue({ data: { id: "lead-1", conversas_arquivadas: [] } });
    const u = userEvent.setup();
    abrirPerder();

    expect((screen.getByTestId("perder-enviar-despedida") as HTMLInputElement).checked).toBe(true);
    expect(screen.getByTestId("perder-texto-da-despedida").textContent).toContain(TEXTO_DE_DESPEDIDA);
    await u.click(screen.getByLabelText("Preço"));
    await u.click(screen.getByRole("button", { name: "Confirmar" }));

    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledWith("/api/v1/leads/lead-1/lose", { lost_reason: "price", send_farewell: true });
    expect(toast.warning).not.toHaveBeenCalled();
  });

  it("caixa desmarcada: send_farewell=false", async () => {
    post.mockResolvedValue({ data: { id: "lead-1", conversas_arquivadas: [] } });
    const u = userEvent.setup();
    abrirPerder();

    await u.click(screen.getByTestId("perder-enviar-despedida"));
    await u.click(screen.getByLabelText("Preço"));
    await u.click(screen.getByRole("button", { name: "Confirmar" }));

    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]?.[1]).toMatchObject({ send_farewell: false });
  });

  it("a despedida falhou: o negócio JÁ está perdido e a equipe é avisada, não enganada", async () => {
    post.mockResolvedValue({
      data: {
        id: "lead-1",
        conversas_arquivadas: [{ conversationId: "c-1", despedida: { situacao: "falhou", erro: "janela da Meta fechada" } }],
      },
    });
    const u = userEvent.setup();
    abrirPerder();

    await u.click(screen.getByLabelText("Preço"));
    await u.click(screen.getByRole("button", { name: "Confirmar" }));

    await waitFor(() => expect(toast.warning).toHaveBeenCalledTimes(1));
    expect(String(toast.warning.mock.calls[0]?.[0])).toContain("NÃO saiu");
    expect(String(toast.warning.mock.calls[0]?.[0])).toContain("janela da Meta fechada");
  });
});
