import { describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/types";
import { MENSAGEM_CARD_ABERTO_JA_EXISTE } from "@/lib/leads/um-card-aberto";

const criar = vi.fn();
vi.mock("@/app/api/v1/leads/_handler", () => ({
  createLeadHandler: (...args: unknown[]) => criar(...args),
  moveLeadHandler: vi.fn(),
}));

import { getAction } from "@/lib/automation/actions";
import "@/lib/automation/actions/create-or-move-lead";
import type { ActionCtx } from "@/lib/automation/types";

/**
 * A trava "um card aberto por contato e funil" (migration 0239) na ação `create_or_move_lead`: a regra quis CRIAR
 * um card para quem já tem um aberto neste funil. Isso não é falha da regra — é "nada a fazer", e a execução diz
 * "pulada" com o motivo, em vez de acender um erro no painel de automações.
 */
function ctx(): ActionCtx {
  return {
    admin: {} as ActionCtx["admin"],
    organizationId: "org-1",
    ruleId: "rule-1",
    ruleName: "regra",
    event: {} as ActionCtx["event"],
    requestId: "req-1",
    context: { contact: { id: "contato-1", display_name: "Fulano" } },
  } as ActionCtx;
}

describe("create_or_move_lead com a trava de um card aberto", () => {
  it("o contato já tem card aberto: a ação é PULADA, não falha", async () => {
    criar.mockRejectedValueOnce(new ApiError(409, "conflict", undefined, "req-1", MENSAGEM_CARD_ABERTO_JA_EXISTE));
    const acao = getAction("create_or_move_lead")!;
    const r = await acao.execute(ctx(), { pipeline_id: "funil-1", stage_id: "etapa-1" });
    expect(r).toMatchObject({ status: "skipped", detail: { reason: "contact_has_open_lead" } });
  });

  it("qualquer outro erro continua sendo falha", async () => {
    criar.mockRejectedValueOnce(new ApiError(500, "internal_error", undefined, "req-1", "boom"));
    const acao = getAction("create_or_move_lead")!;
    const r = await acao.execute(ctx(), { pipeline_id: "funil-1", stage_id: "etapa-1" });
    expect(r).toMatchObject({ status: "failed" });
  });
});
