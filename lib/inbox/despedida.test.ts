import { describe, expect, it } from "vitest";

import {
  decidirDespedida,
  problemasAoArquivar,
  ROTULO_DO_MOTIVO_DE_NAO_DESPEDIR,
  TEXTO_DE_DESPEDIDA,
  type FatosDaDespedida,
  type MotivoDeNaoDespedir,
} from "./despedida";

const BOM: FatosDaDespedida = {
  is_group: false,
  last_inbound_at: "2026-12-01T12:00:00Z",
  contato: { is_blocked: false, is_anonymized: false, fora_do_funil_em: null },
  despedidaRecente: false,
};

describe("decidirDespedida — quando o cliente pode receber a despedida", () => {
  it("conversa individual, cliente que já escreveu, contato normal, sem despedida recente: envia", () => {
    expect(decidirDespedida(BOM)).toEqual({ enviar: true });
  });

  it.each<[string, Partial<FatosDaDespedida>, MotivoDeNaoDespedir]>([
    ["grupo", { is_group: true }, "grupo"],
    ["contato sumiu", { contato: null }, "contato_nao_encontrado"],
    ["contato bloqueado", { contato: { is_blocked: true, is_anonymized: false, fora_do_funil_em: null } }, "contato_bloqueado"],
    ["contato anonimizado", { contato: { is_blocked: false, is_anonymized: true, fora_do_funil_em: null } }, "contato_anonimizado"],
    [
      "pessoa fora do funil (equipe, prestador)",
      { contato: { is_blocked: false, is_anonymized: false, fora_do_funil_em: "2026-11-01T00:00:00Z" } },
      "fora_do_funil",
    ],
    ["cliente nunca escreveu (só recebeu campanha)", { last_inbound_at: null }, "cliente_nunca_escreveu"],
    ["já saiu uma despedida nos últimos 7 dias", { despedidaRecente: true }, "ja_enviada"],
  ])("%s: não envia", (_nome, mudanca, motivo) => {
    expect(decidirDespedida({ ...BOM, ...mudanca })).toEqual({ enviar: false, motivo });
  });

  it("todo motivo de não despedir tem um rótulo legível para a tela (nenhum fica sem explicação)", () => {
    const motivos: MotivoDeNaoDespedir[] = [
      "grupo",
      "contato_nao_encontrado",
      "contato_bloqueado",
      "contato_anonimizado",
      "fora_do_funil",
      "cliente_nunca_escreveu",
      "ja_enviada",
    ];
    for (const m of motivos) expect(ROTULO_DO_MOTIVO_DE_NAO_DESPEDIR[m].length).toBeGreaterThan(5);
    expect(Object.keys(ROTULO_DO_MOTIVO_DE_NAO_DESPEDIR).sort()).toEqual([...motivos].sort());
  });

  it("o texto diz o que o dono pediu: encerrando o atendimento e, em outro momento, é só chamar", () => {
    expect(TEXTO_DE_DESPEDIDA).toMatch(/encerrar o seu atendimento/i);
    expect(TEXTO_DE_DESPEDIDA).toMatch(/algum outro momento/i);
    expect(TEXTO_DE_DESPEDIDA).toMatch(/entrar em contato novamente/i);
  });
});

describe("problemasAoArquivar — o que a equipe precisa saber depois de perder um negócio", () => {
  it("só falha de despedida e conversa que não arquivou viram aviso", () => {
    expect(
      problemasAoArquivar([
        { conversationId: "a", despedida: { situacao: "enviada" } },
        { conversationId: "b", despedida: { situacao: "dispensada", motivo: "grupo" } },
        { conversationId: "c", despedida: { situacao: "nao_pedida" } },
        { conversationId: "d", despedida: { situacao: "falhou", erro: "sessão desconectada" } },
        { conversationId: "e", despedida: { situacao: "erro", erro: "falha ao fechar" } },
      ]),
    ).toEqual(["sessão desconectada", "falha ao fechar"]);
  });

  it("sem conversas (ou resposta antiga sem o campo) não há o que avisar", () => {
    expect(problemasAoArquivar([])).toEqual([]);
    expect(problemasAoArquivar(undefined)).toEqual([]);
  });
});
