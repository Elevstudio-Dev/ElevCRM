/**
 * A LOCALIZAÇÃO QUE O CLIENTE (OU O CELULAR) MANDOU, lida do payload do WAHA.
 *
 * ─── Por que este arquivo existe ────────────────────────────────────────────
 *
 * `messages.type = 'location'` já era aceito pela constraint e mapeado em
 * `payload.ts`, mas nada gravava as COORDENADAS: a mensagem entrava com o corpo
 * vazio e a bolha ficava em branco. Quem atende via "uma mensagem sem nada" no
 * lugar de "o cliente mandou onde está".
 *
 * ─── De onde as coordenadas podem vir ───────────────────────────────────────
 *
 *   1. `payload.location` — o objeto que o WAHA monta (`latitude`, `longitude`,
 *      mais `name`/`address`/`description` quando o remetente escolheu um lugar).
 *   2. `payload._data.message.locationMessage` / `liveLocationMessage` — o conteúdo
 *      cru do NOWEB (Baileys): `degreesLatitude`, `degreesLongitude`, `name`,
 *      `address`. É a rede de segurança caso o WAHA não monte o item 1.
 *
 * ⚠️ NUNCA verificado contra uma localização real recebida nesta instalação: a
 * produção tinha ZERO mensagens `location` quando isto foi escrito (medido em
 * 03/12/2026). As duas formas acima vêm da documentação do WAHA e do Baileys. Por
 * isso a leitura é defensiva: forma desconhecida devolve `null` e a mensagem
 * segue entrando como antes — nunca derruba o inbound.
 *
 * ─── O que é recusado ───────────────────────────────────────────────────────
 *
 * Coordenada fora do planeta (|lat| > 90, |lng| > 180), não numérica ou o par
 * (0, 0) exato: o campo vem de fora, e o ponto (0, 0) é o que um cliente
 * "sem localização" costuma mandar por defeito — mostrar o oceano como se fosse
 * o endereço de alguém é pior que não mostrar.
 */
import { coordenadasValidas } from "@/lib/inbox/localizacao";
import type { WahaPayload } from "./envelope";

export interface Localizacao {
  latitude: number;
  longitude: number;
  /** Nome do lugar, quando o remetente escolheu um (ex.: "Clínica Sorriso"). */
  name: string | null;
  /** Endereço escrito, quando o remetente escolheu um lugar. */
  address: string | null;
  /** Localização em tempo real (o ponto só vale no instante do envio). */
  live: boolean;
}

function numeroOuNulo(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  // Alguns provedores mandam como texto ("-8.0476"). Só o que é um número inteiro, sem lixo.
  if (typeof v === "string" && /^-?\d+(\.\d+)?$/.test(v.trim())) return Number(v);
  return null;
}

function textoOuNulo(v: unknown, max = 300): string | null {
  if (typeof v !== "string") return null;
  const limpo = v.trim();
  return limpo ? limpo.slice(0, max) : null;
}

function registro(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

function montar(
  lat: unknown,
  lng: unknown,
  name: unknown,
  address: unknown,
  live: boolean,
): Localizacao | null {
  const latitude = numeroOuNulo(lat);
  const longitude = numeroOuNulo(lng);
  if (latitude === null || longitude === null) return null;
  if (!coordenadasValidas(latitude, longitude)) return null;
  return { latitude, longitude, name: textoOuNulo(name, 200), address: textoOuNulo(address), live };
}

/** A localização do payload, ou `null` quando ele não traz uma (ou traz uma que não dá para confiar). */
export function extrairLocalizacao(p: WahaPayload): Localizacao | null {
  // 1. O objeto montado pelo WAHA.
  const direto = registro((p as Record<string, unknown>).location);
  if (direto) {
    const l = montar(
      direto.latitude ?? direto.lat,
      direto.longitude ?? direto.lng ?? direto.lon,
      direto.name ?? direto.title,
      direto.address ?? direto.description,
      direto.live === true || direto.isLive === true,
    );
    if (l) return l;
  }

  // 2. O conteúdo cru do NOWEB.
  const msg = registro(p._data?.message);
  if (msg) {
    for (const [chave, live] of [
      ["locationMessage", false],
      ["liveLocationMessage", true],
    ] as const) {
      const c = registro(msg[chave]);
      if (!c) continue;
      const l = montar(c.degreesLatitude, c.degreesLongitude, c.name, c.address, live);
      if (l) return l;
    }
  }
  return null;
}

/** O texto que fica no corpo da mensagem (lista de conversas, citação, busca): nome, senão endereço. */
export function rotuloDaLocalizacao(l: Pick<Localizacao, "name" | "address">): string | null {
  return l.name ?? l.address ?? null;
}
