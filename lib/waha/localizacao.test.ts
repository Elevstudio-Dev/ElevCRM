// @vitest-environment node
import { describe, expect, it } from "vitest";

import type { WahaPayload } from "./envelope";
import { extrairLocalizacao, rotuloDaLocalizacao } from "./localizacao";
import { resolveMessageType } from "./payload";

const base = (extra: Record<string, unknown>): WahaPayload => ({ id: "x", ...extra }) as WahaPayload;

describe("extrairLocalizacao", () => {
  it("lê o objeto `location` que o WAHA monta", () => {
    const l = extrairLocalizacao(
      base({ location: { latitude: -8.0476, longitude: -34.877, name: "Clínica Sorriso", address: "Rua A, 10" } }),
    );
    expect(l).toEqual({
      latitude: -8.0476,
      longitude: -34.877,
      name: "Clínica Sorriso",
      address: "Rua A, 10",
      live: false,
    });
  });

  it("cai para o conteúdo cru do NOWEB (locationMessage)", () => {
    const l = extrairLocalizacao(
      base({ _data: { message: { locationMessage: { degreesLatitude: -23.55, degreesLongitude: -46.63, name: "Casa" } } } }),
    );
    expect(l).toMatchObject({ latitude: -23.55, longitude: -46.63, name: "Casa", address: null, live: false });
  });

  it("localização em tempo real é marcada como `live`", () => {
    const l = extrairLocalizacao(
      base({ _data: { message: { liveLocationMessage: { degreesLatitude: 1.5, degreesLongitude: 2.5 } } } }),
    );
    expect(l?.live).toBe(true);
  });

  it("aceita coordenada escrita como texto numérico", () => {
    const l = extrairLocalizacao(base({ location: { latitude: "-8.0476", longitude: "-34.877" } }));
    expect(l).toMatchObject({ latitude: -8.0476, longitude: -34.877 });
  });

  it.each([
    ["fora do planeta (latitude)", { latitude: 91, longitude: 10 }],
    ["fora do planeta (longitude)", { latitude: 10, longitude: 181 }],
    ["o ponto (0, 0) — sem GPS", { latitude: 0, longitude: 0 }],
    ["não numérico", { latitude: "abc", longitude: "def" }],
    ["número com lixo", { latitude: "8.1; drop table", longitude: "1" }],
    ["faltando a longitude", { latitude: 10 }],
  ])("recusa coordenada %s", (_nome, location) => {
    expect(extrairLocalizacao(base({ location }))).toBeNull();
  });

  it("payload sem localização devolve null (mensagem de texto segue como antes)", () => {
    expect(extrairLocalizacao(base({ body: "oi" }))).toBeNull();
    expect(extrairLocalizacao(base({ location: "nada" }))).toBeNull();
    expect(extrairLocalizacao(base({ _data: { message: { conversation: "oi" } } }))).toBeNull();
  });

  it("corta nome e endereço longos (o campo vem de fora)", () => {
    const longo = "x".repeat(5000);
    const l = extrairLocalizacao(base({ location: { latitude: 1, longitude: 1, name: longo, address: longo } }));
    expect(l?.name?.length).toBe(200);
    expect(l?.address?.length).toBe(300);
  });

  it("o rótulo é o nome, senão o endereço, senão nada", () => {
    expect(rotuloDaLocalizacao({ name: "A", address: "B" })).toBe("A");
    expect(rotuloDaLocalizacao({ name: null, address: "B" })).toBe("B");
    expect(rotuloDaLocalizacao({ name: null, address: null })).toBeNull();
  });
});

describe("resolveMessageType com localização do NOWEB", () => {
  it("locationMessage e liveLocationMessage viram `location`", () => {
    expect(resolveMessageType(base({ _data: { message: { locationMessage: {} } } }))).toBe("location");
    expect(resolveMessageType(base({ _data: { message: { liveLocationMessage: {} } } }))).toBe("location");
  });
});
