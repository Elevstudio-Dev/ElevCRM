/**
 * As rotas das marcações à mão (pedido do dono, 02/12/2026):
 *   POST   /api/v1/conversations/:id/mark-unread     — "marcar como não lida"
 *   POST   /api/v1/conversations/:id/awaiting-team   — "marcar como aguardando equipe"
 *   DELETE /api/v1/conversations/:id/awaiting-team   — tirar a marca
 *
 * O que se mede aqui é o contrato HTTP e o escopo: papel mínimo, id que não é uuid, a organização vindo
 * da SESSÃO (nunca de onde mais), e o que cada resposta diz. O SQL das marcações roda de verdade em
 * `tests/invariants/caso-marcado-pela-equipe.test.ts`; aqui o pool e o cliente do Supabase são de mentira.
 */
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getRequestPool } from "@/lib/agent-engine/db/request-pool";
import { fail } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { ROLE_RANK, type AuthUser, type Role } from "@/lib/auth/types";
import { createClient } from "@/lib/supabase/server";

vi.mock("@/lib/auth/require-role", () => ({ requireRole: vi.fn() }));
vi.mock("@/lib/agent-engine/db/request-pool", () => ({ getRequestPool: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

import { DELETE as tirarMarca, POST as marcarAguardando } from "@/app/api/v1/conversations/[id]/awaiting-team/route";
import { POST as marcarNaoLida } from "@/app/api/v1/conversations/[id]/mark-unread/route";

const ORG_ID = "22222222-2222-4222-8222-222222222222";
const USER_ID = "11111111-1111-4111-8111-111111111111";
const CONV_ID = "44444444-4444-4444-8444-444444444444";

function sessao(papel: Role) {
  const user: AuthUser = {
    id: USER_ID,
    email: "u@example.com",
    full_name: null,
    avatar_url: null,
    is_platform_admin: false,
    idioma: "pt-BR" as const,
    organizations: [{ organization_id: ORG_ID, organization_name: "Org", role: papel }],
  };
  vi.mocked(requireRole).mockImplementation(async (min: Role) => {
    if (ROLE_RANK[papel] >= ROLE_RANK[min]) {
      return { ok: true, user, org: { orgId: ORG_ID, name: "Org", role: papel } };
    }
    return { ok: false, response: fail("forbidden_role", `Requer role >= ${min}.`, 403, {}) };
  });
}

const req = (metodo: string) => new NextRequest("http://localhost/api/v1/x", { method: metodo });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const corpo = async (r: Response) => (await r.json()) as { data?: Record<string, unknown>; error?: { code: string } };

beforeEach(() => {
  vi.clearAllMocks();
  sessao("agent");
});

describe("POST /conversations/:id/awaiting-team", () => {
  const poolCom = (rows: Array<Record<string, unknown>>) => {
    const query = vi.fn(async () => ({ rows }));
    vi.mocked(getRequestPool).mockReturnValue({ query } as never);
    return query;
  };

  it("marca: devolve 'marcada' e usa a organização e o usuário da SESSÃO", async () => {
    const query = poolCom([{ conversa: "1", case_id: "case-1" }]);
    const r = await marcarAguardando(req("POST"), ctx(CONV_ID));

    expect(r.status).toBe(200);
    expect((await corpo(r)).data).toEqual({ estado: "marcada" });
    const [, valores] = query.mock.calls[0] as unknown as [string, unknown[]];
    expect(valores[0]).toBe(ORG_ID); // organização
    expect(valores[1]).toBe(CONV_ID); // conversa
    expect(valores[6]).toBe(USER_ID); // quem marcou
  });

  it("já aguardando: 200 'ja_aguardando' — o menu pode estar velho, e isso não é erro", async () => {
    poolCom([{ conversa: "1", case_id: null }]);
    const r = await marcarAguardando(req("POST"), ctx(CONV_ID));
    expect(r.status).toBe(200);
    expect((await corpo(r)).data).toEqual({ estado: "ja_aguardando" });
  });

  it("conversa que não é desta organização: 404, igual a uma que não existe", async () => {
    poolCom([{ conversa: "0", case_id: null }]);
    const r = await marcarAguardando(req("POST"), ctx(CONV_ID));
    expect(r.status).toBe(404);
    expect((await corpo(r)).error?.code).toBe("not_found");
  });

  it("id que não é uuid: 404, sem tocar no banco", async () => {
    const query = poolCom([]);
    const r = await marcarAguardando(req("POST"), ctx("nao-e-uuid"));
    expect(r.status).toBe(404);
    expect(query).not.toHaveBeenCalled();
  });

  it("leitor (viewer) não marca: 403", async () => {
    sessao("viewer");
    const query = poolCom([]);
    const r = await marcarAguardando(req("POST"), ctx(CONV_ID));
    expect(r.status).toBe(403);
    expect(query).not.toHaveBeenCalled();
  });

  it("sem pool de banco configurado: 503, e não um erro 500 sem explicação", async () => {
    vi.mocked(getRequestPool).mockImplementation(() => {
      throw new Error("SUPABASE_DB_URL ausente");
    });
    const r = await marcarAguardando(req("POST"), ctx(CONV_ID));
    expect(r.status).toBe(503);
  });
});

describe("DELETE /conversations/:id/awaiting-team", () => {
  it("tira a marca: devolve quantos casos fechou, escopado pela organização da sessão", async () => {
    const query = vi.fn(async () => ({ rows: [{ case_id: "a" }, { case_id: "b" }] }));
    vi.mocked(getRequestPool).mockReturnValue({ query } as never);

    const r = await tirarMarca(req("DELETE"), ctx(CONV_ID));
    expect(r.status).toBe(200);
    expect((await corpo(r)).data).toEqual({ fechados: 2 });
    const [, valores] = query.mock.calls[0] as unknown as [string, unknown[]];
    expect(valores.slice(0, 3)).toEqual([ORG_ID, CONV_ID, USER_ID]);
  });

  it("nada a tirar: 200 com 0 (desfazer é idempotente)", async () => {
    vi.mocked(getRequestPool).mockReturnValue({ query: vi.fn(async () => ({ rows: [] })) } as never);
    const r = await tirarMarca(req("DELETE"), ctx(CONV_ID));
    expect(r.status).toBe(200);
    expect((await corpo(r)).data).toEqual({ fechados: 0 });
  });

  it("viewer não tira: 403", async () => {
    sessao("viewer");
    const r = await tirarMarca(req("DELETE"), ctx(CONV_ID));
    expect(r.status).toBe(403);
  });
});

describe("POST /conversations/:id/mark-unread", () => {
  /**
   * Um cliente do Supabase de mentira que responde `maybeSingle()` na ordem em que foi pedido:
   * 1º o UPDATE (só liga o que está lido), 2º a leitura de conferência.
   */
  function clienteCom(respostas: Array<{ data: unknown; error?: { message: string } | null }>) {
    const filtros: Array<[string, unknown]> = [];
    let atualizou: unknown = null;
    const fila = [...respostas];
    const cadeia: Record<string, unknown> = {};
    cadeia.update = (v: unknown) => {
      atualizou = v;
      return cadeia;
    };
    cadeia.select = () => cadeia;
    cadeia.eq = (col: string, val: unknown) => {
      filtros.push([col, val]);
      return cadeia;
    };
    cadeia.maybeSingle = async () => fila.shift() ?? { data: null, error: null };
    vi.mocked(createClient).mockResolvedValue({ from: () => cadeia } as never);
    return { filtros, atualizou: () => atualizou };
  }

  it("conversa lida: liga a bolinha (1) — só onde estava 0, na organização da sessão", async () => {
    const c = clienteCom([{ data: { unread_count_for_assignee: 1 } }]);
    const r = await marcarNaoLida(req("POST"), ctx(CONV_ID));

    expect(r.status).toBe(200);
    expect((await corpo(r)).data).toEqual({ unread_count_for_assignee: 1 });
    expect(c.atualizou()).toEqual({ unread_count_for_assignee: 1 });
    expect(c.filtros).toContainEqual(["organization_id", ORG_ID]);
    expect(c.filtros).toContainEqual(["id", CONV_ID]);
    // A guarda que impede REDUZIR um 5 para 1.
    expect(c.filtros).toContainEqual(["unread_count_for_assignee", 0]);
  });

  it("já não lida (5 mensagens novas): devolve o 5 como está, sem reduzir", async () => {
    clienteCom([{ data: null }, { data: { unread_count_for_assignee: 5 } }]);
    const r = await marcarNaoLida(req("POST"), ctx(CONV_ID));
    expect(r.status).toBe(200);
    expect((await corpo(r)).data).toEqual({ unread_count_for_assignee: 5 });
  });

  it("conversa que não existe nesta organização: 404", async () => {
    clienteCom([{ data: null }, { data: null }]);
    const r = await marcarNaoLida(req("POST"), ctx(CONV_ID));
    expect(r.status).toBe(404);
  });

  it("id que não é uuid: 404 sem consultar nada", async () => {
    clienteCom([]);
    const r = await marcarNaoLida(req("POST"), ctx("nao-e-uuid"));
    expect(r.status).toBe(404);
    expect(createClient).not.toHaveBeenCalled();
  });

  it("erro do banco vira 500 com a mensagem, não um 200 mentiroso", async () => {
    clienteCom([{ data: null, error: { message: "boom" } }]);
    const r = await marcarNaoLida(req("POST"), ctx(CONV_ID));
    expect(r.status).toBe(500);
  });

  it("viewer não marca: 403", async () => {
    sessao("viewer");
    const r = await marcarNaoLida(req("POST"), ctx(CONV_ID));
    expect(r.status).toBe(403);
    expect(createClient).not.toHaveBeenCalled();
  });
});
