import { describe, expect, it } from "vitest";

import type { WahaPayload } from "./envelope";
import { ehEventoDeLigacao, lerLigacao, proximoDesfecho } from "./ligacao";

const AGORA = new Date("2026-12-03T15:00:00.000Z");
const base: WahaPayload = { id: "call-1", from: "5581999990000@c.us", timestamp: 1_796_310_000 };

describe("lerLigacao", () => {
  it("lê uma ligação de voz que tocou", () => {
    const l = lerLigacao("call.received", base, AGORA);
    expect(l).toMatchObject({
      externalId: "call-1",
      chatId: "5581999990000@c.us",
      desfecho: "received",
      isVideo: false,
      isGroup: false,
    });
    expect(l?.iniciadaEm).toBe(new Date(1_796_310_000 * 1000).toISOString());
  });

  it("mapeia os três eventos e reconhece vídeo", () => {
    const v = { ...base, isVideo: true } as WahaPayload;
    expect(lerLigacao("call.accepted", v, AGORA)?.desfecho).toBe("accepted");
    expect(lerLigacao("call.rejected", v, AGORA)?.desfecho).toBe("rejected");
    expect(lerLigacao("call.received", v, AGORA)?.isVideo).toBe(true);
  });

  it("ligação de grupo é reconhecida pelo flag ou pelo sufixo do chat", () => {
    expect(lerLigacao("call.received", { ...base, isGroup: true } as WahaPayload, AGORA)?.isGroup).toBe(true);
    expect(lerLigacao("call.received", { ...base, from: "1203@g.us" }, AGORA)?.isGroup).toBe(true);
  });

  it("evento que não é de ligação, ou sem id/from, não vira nada", () => {
    expect(lerLigacao("message.any", base, AGORA)).toBeNull();
    expect(lerLigacao("call.received", { ...base, id: "" }, AGORA)).toBeNull();
    expect(lerLigacao("call.received", { ...base, from: null }, AGORA)).toBeNull();
    expect(lerLigacao("call.received", { ...base, id: "x".repeat(201) }, AGORA)).toBeNull();
  });

  it("hora em milissegundos serve; hora sem sentido cai para agora", () => {
    expect(lerLigacao("call.received", { ...base, timestamp: 1_796_310_000_000 }, AGORA)?.iniciadaEm).toBe(
      new Date(1_796_310_000_000).toISOString(),
    );
    expect(lerLigacao("call.received", { ...base, timestamp: 5 }, AGORA)?.iniciadaEm).toBe(AGORA.toISOString());
    expect(lerLigacao("call.received", { ...base, timestamp: undefined }, AGORA)?.iniciadaEm).toBe(AGORA.toISOString());
    // Daqui a um ano não é hora de ligação.
    expect(lerLigacao("call.received", { ...base, timestamp: 1_830_000_000 }, AGORA)?.iniciadaEm).toBe(AGORA.toISOString());
  });
});

describe("ehEventoDeLigacao", () => {
  it("só os três eventos call.*", () => {
    expect(ehEventoDeLigacao("call.received")).toBe(true);
    expect(ehEventoDeLigacao("call.accepted")).toBe(true);
    expect(ehEventoDeLigacao("call.rejected")).toBe(true);
    expect(ehEventoDeLigacao("call")).toBe(false);
    expect(ehEventoDeLigacao("message.any")).toBe(false);
    expect(ehEventoDeLigacao("toString")).toBe(false);
  });
});

describe("proximoDesfecho", () => {
  it("o primeiro evento vale", () => {
    expect(proximoDesfecho(null, "received")).toBe("received");
  });
  it("atendida nunca é rebaixada, em nenhuma ordem", () => {
    expect(proximoDesfecho("accepted", "rejected")).toBe("accepted");
    expect(proximoDesfecho("accepted", "received")).toBe("accepted");
    expect(proximoDesfecho("rejected", "accepted")).toBe("accepted");
    expect(proximoDesfecho("received", "accepted")).toBe("accepted");
  });
  it("encerrada fecha a que só tocou, e o 'tocou' atrasado não a reabre", () => {
    expect(proximoDesfecho("received", "rejected")).toBe("rejected");
    expect(proximoDesfecho("rejected", "received")).toBe("rejected");
  });
});
