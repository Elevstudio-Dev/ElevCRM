import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/types";
import { TEXTO_DE_DESPEDIDA } from "@/lib/inbox/despedida";
import { encerraDemanda } from "@/lib/leads/encerramento";

vi.mock("@/app/api/v1/messages/_handler", () => ({ sendMessageHandler: vi.fn() }));
vi.mock("@/lib/audit", () => ({ audit: vi.fn(async () => undefined) }));
vi.mock("@/lib/leads/encerramento", () => ({ encerraDemanda: vi.fn() }));

import { audit } from "@/lib/audit";
import { arquivaComDesfecho, arquivaConversasDoContato, encerraAtendimento } from "@/lib/inbox/arquivar-conversa";

const ORG = "22222222-2222-4222-8222-222222222222";
const USER = "11111111-1111-4111-8111-111111111111";
const CONV = "33333333-3333-4333-8333-333333333333";
const CONTATO = "44444444-4444-4444-8444-444444444444";
const ctx = { organization_id: ORG, actor: { type: "user" as const, id: USER }, requestId: "req-1" };

interface Op {
  table: string;
  op: "select" | "update";
  payload?: Record<string, unknown>;
  filtros: Array<[string, unknown]>;
}
type Resp = { data: unknown; error: { message: string } | null };

/** Um banco de mentira que só grava o que foi pedido e responde pelo `resp` do teste. */
function bancoFalso(resp: (op: Op) => Resp) {
  const ops: Op[] = [];
  const from = (table: string) => {
    const op: Op = { table, op: "select", filtros: [] };
    const b: Record<string, unknown> = {};
    const encadeia =
      (nome: string) =>
      (...args: unknown[]) => {
        if (nome === "update") {
          op.op = "update";
          op.payload = args[0] as Record<string, unknown>;
        } else if (["eq", "neq", "gte", "is", "not"].includes(nome)) {
          op.filtros.push([`${nome}:${String(args[0])}`, args[args.length - 1]]);
        }
        return b;
      };
    for (const n of ["select", "update", "eq", "neq", "gte", "is", "not", "limit", "order"]) b[n] = encadeia(n);
    b.maybeSingle = () => {
      ops.push(op);
      return Promise.resolve(resp(op));
    };
    b.then = (res: (v: Resp) => unknown, rej: (e: unknown) => unknown) => {
      ops.push(op);
      return Promise.resolve(resp(op)).then(res, rej);
    };
    return b;
  };
  return { client: { from } as unknown as SupabaseClient, ops };
}

interface Cenario {
  conversa?: Record<string, unknown>;
  leads?: Array<{ id: string }>;
  despedidasRecentes?: Array<{ id: string }>;
  falhaNaLeituraDaDespedida?: boolean;
  conversasDoContato?: Array<{ id: string }>;
  falhaAoFechar?: string[]; // ids de conversa em que o UPDATE de fechar dá erro
}

const CONVERSA_NORMAL = {
  id: CONV,
  organization_id: ORG,
  contact_id: CONTATO,
  is_group: false,
  status: "open",
  last_inbound_at: "2026-12-01T12:00:00Z",
  contacts: { is_blocked: false, is_anonymized: false, fora_do_funil_em: null },
};

function monta(c: Cenario = {}) {
  const linha: string[] = [];
  const conversa = c.conversa ?? CONVERSA_NORMAL;
  const banco = bancoFalso((op) => {
    const ehId = op.filtros.some(([k]) => k === "eq:id");
    if (op.table === "conversations" && op.op === "select" && ehId) return { data: conversa, error: null };
    if (op.table === "conversations" && op.op === "select") return { data: c.conversasDoContato ?? [], error: null };
    if (op.table === "conversations" && op.op === "update" && op.payload && "status" in op.payload) {
      const id = op.filtros.find(([k]) => k === "eq:id")?.[1] as string;
      if (c.falhaAoFechar?.includes(id)) return { data: null, error: { message: "falha ao fechar" } };
      linha.push(`fechou:${id}`);
      return { data: { ...conversa, id, status: "closed" }, error: null };
    }
    if (op.table === "conversations" && op.op === "update") {
      linha.push("soltou-silencio");
      return { data: null, error: null };
    }
    if (op.table === "messages") {
      if (c.falhaNaLeituraDaDespedida) return { data: null, error: { message: "boom" } };
      return { data: c.despedidasRecentes ?? [], error: null };
    }
    if (op.table === "crm_leads") return { data: c.leads ?? [], error: null };
    return { data: null, error: null };
  });
  const envia = vi.fn(async (a: { conversationId: string; texto: string }) => {
    linha.push(`enviou:${a.conversationId}`);
  });
  return { banco, envia, linha };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(encerraDemanda).mockResolvedValue({ lead: {}, jaEstava: false });
});

describe("encerraAtendimento — fecha primeiro, fala depois", () => {
  it("perdido com despedida: fecha, envia o texto combinado e solta o silêncio DE NOVO no fim", async () => {
    const { banco, envia, linha } = monta();
    const r = await encerraAtendimento(banco.client, ctx, { conversationId: CONV, despedida: true }, envia);

    expect(r?.despedida).toEqual({ situacao: "enviada" });
    expect(envia).toHaveBeenCalledWith({ conversationId: CONV, texto: TEXTO_DE_DESPEDIDA });
    // fechar → (solta o silêncio do fechamento) → enviar (renova 5 min de silêncio) → solta DE NOVO
    expect(linha).toEqual([`fechou:${CONV}`, "soltou-silencio", `enviou:${CONV}`, "soltou-silencio"]);
  });

  it("caixa desmarcada: fecha e NÃO envia", async () => {
    const { banco, envia } = monta();
    const r = await encerraAtendimento(banco.client, ctx, { conversationId: CONV, despedida: false }, envia);
    expect(r?.despedida).toEqual({ situacao: "nao_pedida" });
    expect(envia).not.toHaveBeenCalled();
    expect(r?.conversa.status).toBe("closed");
  });

  it("grupo: arquiva e não despede, dizendo o porquê", async () => {
    const { banco, envia } = monta({ conversa: { ...CONVERSA_NORMAL, is_group: true } });
    const r = await encerraAtendimento(banco.client, ctx, { conversationId: CONV, despedida: true }, envia);
    expect(r?.despedida).toEqual({ situacao: "dispensada", motivo: "grupo" });
    expect(envia).not.toHaveBeenCalled();
    expect(r?.conversa.status).toBe("closed");
  });

  it("o cliente nunca escreveu: não despede quem nunca foi atendido", async () => {
    const { banco, envia } = monta({ conversa: { ...CONVERSA_NORMAL, last_inbound_at: null } });
    const r = await encerraAtendimento(banco.client, ctx, { conversationId: CONV, despedida: true }, envia);
    expect(r?.despedida).toEqual({ situacao: "dispensada", motivo: "cliente_nunca_escreveu" });
    expect(envia).not.toHaveBeenCalled();
  });

  it("já saiu uma despedida há pouco: não manda a segunda", async () => {
    const { banco, envia } = monta({ despedidasRecentes: [{ id: "m1" }] });
    const r = await encerraAtendimento(banco.client, ctx, { conversationId: CONV, despedida: true }, envia);
    expect(r?.despedida).toEqual({ situacao: "dispensada", motivo: "ja_enviada" });
    expect(envia).not.toHaveBeenCalled();
  });

  it("não conseguiu LER o histórico: na dúvida não manda uma segunda (falha para o lado seguro)", async () => {
    const { banco, envia } = monta({ falhaNaLeituraDaDespedida: true });
    const r = await encerraAtendimento(banco.client, ctx, { conversationId: CONV, despedida: true }, envia);
    expect(r?.despedida).toEqual({ situacao: "dispensada", motivo: "ja_enviada" });
    expect(envia).not.toHaveBeenCalled();
  });

  it("o envio falha (número desconectado, janela da Meta): a conversa FICA arquivada e a resposta conta", async () => {
    const { banco, linha } = monta();
    const envia = vi.fn(async () => {
      throw new Error("sessão desconectada");
    });
    const r = await encerraAtendimento(banco.client, ctx, { conversationId: CONV, despedida: true }, envia);
    expect(r?.despedida).toEqual({ situacao: "falhou", erro: "sessão desconectada" });
    expect(r?.conversa.status).toBe("closed");
    expect(linha[0]).toBe(`fechou:${CONV}`);
  });

  it("conversa que não existe: devolve null e não fala com ninguém", async () => {
    const { banco, envia } = monta();
    const bancoSemConversa = bancoFalso((op) =>
      op.table === "conversations" && op.op === "select" ? { data: null, error: null } : { data: null, error: null },
    );
    const r = await encerraAtendimento(bancoSemConversa.client, ctx, { conversationId: CONV, despedida: true }, envia);
    expect(r).toBeNull();
    expect(envia).not.toHaveBeenCalled();
    void banco;
  });
});

describe("arquivaComDesfecho — o botão Arquivar", () => {
  it("GANHO: encerra o negócio como ganho, fecha a conversa e NÃO manda nada (mesmo com a caixa marcada)", async () => {
    const { banco, envia } = monta({ leads: [{ id: "L1" }] });
    const r = await arquivaComDesfecho(
      banco.client,
      ctx,
      { conversationId: CONV, desfecho: "won", despedida: true },
      envia,
    );
    expect(encerraDemanda).toHaveBeenCalledWith(banco.client, ctx, { leadId: "L1", desfecho: "won", motivo: undefined });
    expect(envia).not.toHaveBeenCalled();
    expect(r?.despedida).toEqual({ situacao: "nao_pedida" });
    expect(r?.negociosEncerrados).toBe(1);
    expect(r?.conversa.status).toBe("closed");
  });

  it("PERDIDO: perde o negócio com o motivo, fecha a conversa e despede", async () => {
    const { banco, envia, linha } = monta({ leads: [{ id: "L1" }, { id: "L2" }] });
    const r = await arquivaComDesfecho(
      banco.client,
      ctx,
      { conversationId: CONV, desfecho: "lost", motivo: "price", despedida: true },
      envia,
    );
    expect(encerraDemanda).toHaveBeenCalledTimes(2);
    expect(encerraDemanda).toHaveBeenCalledWith(banco.client, ctx, { leadId: "L1", desfecho: "lost", motivo: "price" });
    expect(r?.negociosEncerrados).toBe(2);
    expect(r?.despedida).toEqual({ situacao: "enviada" });
    expect(linha).toContain(`enviou:${CONV}`);
  });

  it("só encerra o negócio que APARECE: o espelho 'fora do funil' fica de fora da consulta", async () => {
    const { banco, envia } = monta({ leads: [{ id: "L1" }] });
    await arquivaComDesfecho(banco.client, ctx, { conversationId: CONV, desfecho: "won", despedida: false }, envia);
    const consulta = banco.ops.find((o) => o.table === "crm_leads");
    expect(consulta?.filtros).toContainEqual(["eq:fora_do_funil", false]);
    expect(consulta?.filtros).toContainEqual(["eq:status", "open"]);
    expect(consulta?.filtros).toContainEqual(["eq:contact_id", CONTATO]);
    expect(consulta?.filtros).toContainEqual(["eq:organization_id", ORG]);
  });

  it("PERDIDO sem motivo: recusa ANTES de mexer em qualquer coisa", async () => {
    const { banco, envia, linha } = monta({ leads: [{ id: "L1" }] });
    await expect(
      arquivaComDesfecho(banco.client, ctx, { conversationId: CONV, desfecho: "lost", motivo: "  ", despedida: true }, envia),
    ).rejects.toMatchObject({ status: 422 });
    expect(encerraDemanda).not.toHaveBeenCalled();
    expect(envia).not.toHaveBeenCalled();
    expect(linha).toEqual([]);
  });

  it("o pipeline não tem etapa de perda: o erro sobe e a conversa NÃO é arquivada (sem divergência com o funil)", async () => {
    vi.mocked(encerraDemanda).mockRejectedValueOnce(
      new ApiError(422, "pipeline_no_lost_stage", undefined, "req-1", "Pipeline não tem stage de fechamento como perda."),
    );
    const { banco, envia, linha } = monta({ leads: [{ id: "L1" }] });
    await expect(
      arquivaComDesfecho(banco.client, ctx, { conversationId: CONV, desfecho: "lost", motivo: "price", despedida: true }, envia),
    ).rejects.toMatchObject({ code: "pipeline_no_lost_stage" });
    expect(linha).toEqual([]);
    expect(envia).not.toHaveBeenCalled();
  });

  it("contato sem negócio aberto: arquiva e despede sem inventar negócio", async () => {
    const { banco, envia } = monta({ leads: [] });
    const r = await arquivaComDesfecho(
      banco.client,
      ctx,
      { conversationId: CONV, desfecho: "lost", motivo: "no_response", despedida: true },
      envia,
    );
    expect(encerraDemanda).not.toHaveBeenCalled();
    expect(r?.negociosEncerrados).toBe(0);
    expect(r?.despedida).toEqual({ situacao: "enviada" });
  });

  it("negócio que já estava no desfecho não conta como encerrado agora", async () => {
    vi.mocked(encerraDemanda).mockResolvedValueOnce({ lead: {}, jaEstava: true });
    const { banco, envia } = monta({ leads: [{ id: "L1" }] });
    const r = await arquivaComDesfecho(
      banco.client,
      ctx,
      { conversationId: CONV, desfecho: "won", despedida: false },
      envia,
    );
    expect(r?.negociosEncerrados).toBe(0);
  });

  it("registra na auditoria o desfecho, o motivo e o que aconteceu com a despedida", async () => {
    const { banco, envia } = monta({ leads: [{ id: "L1" }] });
    await arquivaComDesfecho(
      banco.client,
      ctx,
      { conversationId: CONV, desfecho: "lost", motivo: "price", despedida: true },
      envia,
    );
    expect(audit).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "conversation.archived",
        actorUserId: USER,
        resourceId: CONV,
        metadata: expect.objectContaining({ desfecho: "lost", lost_reason: "price", despedida: "enviada", negocios_encerrados: 1 }),
      }),
    );
  });
});

describe("arquivaConversasDoContato — o 'perdido' do funil arquiva as conversas vivas do contato", () => {
  it("uma conversa por número: todas arquivadas e despedidas", async () => {
    const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
    const { banco, envia } = monta({ conversasDoContato: [{ id: A }, { id: B }] });
    const r = await arquivaConversasDoContato(banco.client, ctx, CONTATO, true, envia);
    expect(r.map((x) => x.despedida.situacao)).toEqual(["enviada", "enviada"]);
    expect(envia).toHaveBeenCalledTimes(2);
  });

  it("caixa desmarcada no diálogo do funil: arquiva e não despede", async () => {
    const { banco, envia } = monta({ conversasDoContato: [{ id: CONV }] });
    const r = await arquivaConversasDoContato(banco.client, ctx, CONTATO, false, envia);
    expect(r).toEqual([{ conversationId: CONV, despedida: { situacao: "nao_pedida" } }]);
    expect(envia).not.toHaveBeenCalled();
  });

  it("uma conversa que dá erro NÃO derruba as outras nem a rota (o negócio já está perdido)", async () => {
    const RUIM = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
    const { banco, envia } = monta({ conversasDoContato: [{ id: RUIM }, { id: CONV }], falhaAoFechar: [RUIM] });
    const r = await arquivaConversasDoContato(banco.client, ctx, CONTATO, true, envia);
    expect(r[0]).toMatchObject({ conversationId: RUIM, despedida: { situacao: "erro" } });
    expect(r[1]).toEqual({ conversationId: CONV, despedida: { situacao: "enviada" } });
  });

  it("contato sem conversa viva: nada a arquivar", async () => {
    const { banco, envia } = monta({ conversasDoContato: [] });
    expect(await arquivaConversasDoContato(banco.client, ctx, CONTATO, true, envia)).toEqual([]);
  });
});
