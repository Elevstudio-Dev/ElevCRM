import { describe, expect, it } from "vitest";

import { JANELA_DE_EDICAO_MS, podeEditar, restanteEmTexto } from "./editar";

const AGORA = new Date("2026-12-03T15:00:00.000Z");
const haMinutos = (min: number) => new Date(AGORA.getTime() - min * 60_000).toISOString();

const ok = {
  direction: "outbound" as const,
  type: "text",
  status: "sent",
  body: "Oi",
  sent_at: haMinutos(2),
  external_id: "true_5581999990000@c.us_ABC",
  revoked_at: null,
  metadata: null as Record<string, unknown> | null,
};

describe("podeEditar", () => {
  it("texto nosso, enviado há 2 minutos, em canal que edita: pode, com o tempo que resta", () => {
    const r = podeEditar(ok, true, AGORA);
    expect(r).toEqual({ ok: true, restanteMs: JANELA_DE_EDICAO_MS - 2 * 60_000 });
  });

  it("a janela de 15 minutos: 14 min ainda dá, 15 min exatos já não", () => {
    expect(podeEditar({ ...ok, sent_at: haMinutos(14) }, true, AGORA).ok).toBe(true);
    const r = podeEditar({ ...ok, sent_at: haMinutos(15) }, true, AGORA);
    expect(r).toEqual({ ok: false, motivo: "janela_fechada" });
  });

  it("mensagem do cliente nunca", () => {
    expect(podeEditar({ ...ok, direction: "inbound" }, true, AGORA)).toEqual({ ok: false, motivo: "do_cliente" });
  });

  it("apagada para todos, não texto, modelo aprovado", () => {
    expect(podeEditar({ ...ok, revoked_at: haMinutos(1) }, true, AGORA)).toEqual({ ok: false, motivo: "apagada" });
    expect(podeEditar({ ...ok, type: "image" }, true, AGORA)).toEqual({ ok: false, motivo: "nao_e_texto" });
    expect(podeEditar({ ...ok, metadata: { template_name: "lembrete" } }, true, AGORA)).toEqual({
      ok: false,
      motivo: "de_modelo",
    });
  });

  it("mensagem com marcação de grupo é recusada: a edição não leva a lista de quem foi marcado", () => {
    expect(podeEditar({ ...ok, metadata: { mentions: [{ id: "x" }] } }, true, AGORA)).toEqual({
      ok: false,
      motivo: "com_marcacao",
    });
    expect(podeEditar({ ...ok, metadata: { mentions: [] } }, true, AGORA).ok).toBe(true);
  });

  it("o que nunca chegou ao WhatsApp não tem o que editar", () => {
    for (const status of ["queued", "sending", "failed"]) {
      expect(podeEditar({ ...ok, status }, true, AGORA)).toEqual({ ok: false, motivo: "nao_saiu" });
    }
    for (const status of ["sent", "delivered", "read"]) {
      expect(podeEditar({ ...ok, status }, true, AGORA).ok).toBe(true);
    }
    expect(podeEditar({ ...ok, external_id: null }, true, AGORA)).toEqual({ ok: false, motivo: "sem_id_no_canal" });
  });

  it("canal que não edita recusa, mesmo com tudo certo", () => {
    expect(podeEditar(ok, false, AGORA)).toEqual({ ok: false, motivo: "canal_nao_edita" });
  });

  it("data ilegível não vira janela aberta", () => {
    expect(podeEditar({ ...ok, sent_at: "ontem" }, true, AGORA)).toEqual({ ok: false, motivo: "janela_fechada" });
  });
});

describe("restanteEmTexto", () => {
  it("minutos arredondados para cima; abaixo de 1 minuto, segundos", () => {
    expect(restanteEmTexto(13 * 60_000)).toBe("13 min");
    expect(restanteEmTexto(13 * 60_000 + 1000)).toBe("14 min");
    expect(restanteEmTexto(45_000)).toBe("45 s");
    expect(restanteEmTexto(-5)).toBe("0 s");
  });
});
