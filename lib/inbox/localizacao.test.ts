// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  coordenadasEmTexto,
  coordenadasValidas,
  lerCoordenadasDeTexto,
  linkDoMapa,
  localizacaoDaMensagem,
} from "./localizacao";

describe("localizacaoDaMensagem", () => {
  it("lê a coordenada guardada no metadata", () => {
    expect(
      localizacaoDaMensagem({ location: { latitude: -8.05, longitude: -34.9, name: " Posto ", address: "", live: true } }),
    ).toEqual({ latitude: -8.05, longitude: -34.9, name: "Posto", address: null, live: true });
  });

  it.each([null, undefined, "x", {}, { location: null }, { location: { latitude: 0, longitude: 0 } }, { location: { latitude: "1", longitude: 2 } }])(
    "devolve null para %j",
    (m) => {
      expect(localizacaoDaMensagem(m)).toBeNull();
    },
  );
});

describe("coordenadasValidas", () => {
  it("aceita os extremos e recusa o que está fora do planeta", () => {
    expect(coordenadasValidas(90, 180)).toBe(true);
    expect(coordenadasValidas(-90, -180)).toBe(true);
    expect(coordenadasValidas(90.0001, 0)).toBe(false);
    expect(coordenadasValidas(0, 0)).toBe(false);
    expect(coordenadasValidas(NaN, 1)).toBe(false);
  });
});

describe("link e texto", () => {
  it("o link usa a busca do Google Maps com 6 casas e ponto decimal", () => {
    expect(linkDoMapa(-8.0476, -34.877)).toBe(
      "https://www.google.com/maps/search/?api=1&query=-8.047600,-34.877000",
    );
  });
  it("o par em texto", () => {
    expect(coordenadasEmTexto(-8.0476, -34.877)).toBe("-8.047600, -34.877000");
  });
});

describe("lerCoordenadasDeTexto", () => {
  const esperado = { latitude: -8.0476, longitude: -34.877 };

  it.each([
    ["par com vírgula", "-8.0476, -34.877"],
    ["par com espaço", "-8.0476 -34.877"],
    ["par com ponto e vírgula", "-8.0476;-34.877"],
    ["link com @", "https://www.google.com/maps/@-8.0476,-34.877,15z"],
    ["link com q=", "https://maps.google.com/?q=-8.0476,-34.877"],
    ["link com q= codificado", "https://www.google.com/maps?q=-8.0476%2C-34.877"],
    ["link com ll=", "https://www.google.com/maps?ll=-8.0476,-34.877&z=10"],
  ])("%s", (_n, txt) => {
    expect(lerCoordenadasDeTexto(txt)).toEqual(esperado);
  });

  it("no link de um lugar, o pino (!3d!4d) vence o centro da vista (@)", () => {
    const link =
      "https://www.google.com/maps/place/Clinica/@-8.1000,-34.9000,17z/data=!3m1!4b1!4m6!3m5!3d-8.0476!4d-34.877";
    expect(lerCoordenadasDeTexto(link)).toEqual(esperado);
  });

  it.each([
    "",
    "   ",
    "https://maps.app.goo.gl/AbCdEf123",
    "ligue para 81 99999",
    "1, 2, 3",
    "0, 0",
    "95, 10",
    "-8.0476, -34.877 e mais texto",
  ])("recusa %j", (txt) => {
    expect(lerCoordenadasDeTexto(txt)).toBeNull();
  });
});
