/**
 * "Funis" no menu abre o quadro direto quando a empresa tem um funil só (pedido do dono, 02/12/2026), e
 * a aba continua acesa dentro do quadro.
 */
import { describe, expect, it } from "vitest";

import { abaEstaAtiva } from "@/lib/navigation/aba-ativa";
import { destinoDaListaDeFunis } from "@/lib/pipelines/funil-direto";

describe("destinoDaListaDeFunis", () => {
  const um = [{ id: "f1" }];
  const dois = [{ id: "f1" }, { id: "f2" }];

  it("um funil só: leva direto ao quadro dele", () => {
    expect(destinoDaListaDeFunis(um, undefined)).toBe("/app/pipelines/f1");
  });

  it("vários funis: fica na lista (há o que escolher)", () => {
    expect(destinoDaListaDeFunis(dois, undefined)).toBeNull();
  });

  it("nenhum funil: fica na lista (é lá que mora 'Criar meu primeiro funil')", () => {
    expect(destinoDaListaDeFunis([], undefined)).toBeNull();
  });

  it("`?lista=1` mostra a lista mesmo com um funil só — é onde se cria o segundo, renomeia e importa", () => {
    expect(destinoDaListaDeFunis(um, "1")).toBeNull();
    // Qualquer valor pede a lista, até o vazio de `?lista`.
    expect(destinoDaListaDeFunis(um, "")).toBeNull();
    expect(destinoDaListaDeFunis(um, ["1", "2"])).toBeNull();
  });
});

describe("abaEstaAtiva", () => {
  it("a regra de sempre: a rota da aba e as filhas dela", () => {
    expect(abaEstaAtiva("/app/contacts", "/app/contacts")).toBe(true);
    expect(abaEstaAtiva("/app/contacts/123", "/app/contacts")).toBe(true);
    expect(abaEstaAtiva("/app/contactsx", "/app/contacts")).toBe(false);
    expect(abaEstaAtiva("/app/inbox", "/app/contacts")).toBe(false);
  });

  it("o quadro do funil mora em /app/pipelines e ACENDE a aba Funis (que aponta para /app/kanban)", () => {
    expect(abaEstaAtiva("/app/pipelines/abc", "/app/kanban")).toBe(true);
    expect(abaEstaAtiva("/app/kanban", "/app/kanban")).toBe(true);
  });

  it("a ponte vale só para o funil: outra aba não acende em /app/pipelines", () => {
    expect(abaEstaAtiva("/app/pipelines/abc", "/app/contacts")).toBe(false);
    expect(abaEstaAtiva("/app/pipelinesx", "/app/kanban")).toBe(false);
  });
});
