/**
 * LOCALIZAÇÃO NA CONVERSA — as regras puras que a tela e o envio compartilham.
 *
 * A coordenada mora em `messages.metadata.location` (`{ latitude, longitude, name, address, live }`):
 * não há coluna nem migration, porque o resto da mensagem (tipo `location`, corpo com o nome do lugar)
 * já cabia no que existia. Este arquivo é o ÚNICO lugar que sabe ler esse metadata, validar uma
 * coordenada e montar o link do mapa — a bolha, a citação e o diálogo de envio vêm daqui.
 *
 * Sem I/O e sem React: testável sozinho (`lib/inbox/localizacao.test.ts`).
 */

export interface LocalizacaoDaMensagem {
  latitude: number;
  longitude: number;
  name: string | null;
  address: string | null;
  live: boolean;
}

/** Coordenada válida: dentro do planeta e fora do ponto (0, 0), que é o "sem localização" de quem não tem GPS. */
export function coordenadasValidas(latitude: number, longitude: number): boolean {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return false;
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return false;
  if (latitude === 0 && longitude === 0) return false;
  return true;
}

function texto(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

/** A localização guardada na mensagem, ou `null` (mensagem sem coordenada válida — a bolha mostra o texto de sempre). */
export function localizacaoDaMensagem(metadata: unknown): LocalizacaoDaMensagem | null {
  if (!metadata || typeof metadata !== "object") return null;
  const l = (metadata as Record<string, unknown>).location;
  if (!l || typeof l !== "object") return null;
  const o = l as Record<string, unknown>;
  const latitude = typeof o.latitude === "number" ? o.latitude : NaN;
  const longitude = typeof o.longitude === "number" ? o.longitude : NaN;
  if (!coordenadasValidas(latitude, longitude)) return null;
  return {
    latitude,
    longitude,
    name: texto(o.name),
    address: texto(o.address),
    live: o.live === true,
  };
}

/**
 * O link que abre o ponto no mapa.
 *
 * Link e não mapa embutido, de propósito: um mapa dentro da bolha pediria a um serviço de terceiros a
 * imagem do lugar de CADA cliente (e abriria o CSP do CRM para ele). O link só sai quando alguém clica.
 */
export function linkDoMapa(latitude: number, longitude: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${latitude.toFixed(6)},${longitude.toFixed(6)}`;
}

/** "-8.047600, -34.877000" — o que o atendente copia e cola, sempre com ponto decimal. */
export function coordenadasEmTexto(latitude: number, longitude: number): string {
  return `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
}

const NUM = String.raw`-?\d{1,3}(?:\.\d+)?`;

function par(lat: string | undefined, lng: string | undefined): { latitude: number; longitude: number } | null {
  if (lat === undefined || lng === undefined) return null;
  const latitude = Number(lat);
  const longitude = Number(lng);
  return coordenadasValidas(latitude, longitude) ? { latitude, longitude } : null;
}

/**
 * Lê coordenadas de um texto colado: "-8.0476, -34.877", "-8.0476 -34.877" ou um link COMPLETO do Google Maps
 * (`/@lat,lng,15z`, `?q=lat,lng`, `?ll=lat,lng`, `!3dlat!4dlng`).
 *
 * Link curto (`maps.app.goo.gl/...`) não dá: as coordenadas só aparecem depois de abrir o link, e o CRM não
 * sai buscando páginas de terceiros por quem colou. Devolve `null` e a tela pede o link completo ou o par.
 */
export function lerCoordenadasDeTexto(bruto: string): { latitude: number; longitude: number } | null {
  const s = bruto.trim();
  if (!s) return null;

  // O ponto marcado ("!3d…!4d…") é o do pino; o `@` do link é o centro da vista — o pino vence.
  const pino = new RegExp(String.raw`!3d(${NUM})!4d(${NUM})`).exec(s);
  const dePino = par(pino?.[1], pino?.[2]);
  if (dePino) return dePino;

  const noLink = [
    new RegExp(String.raw`[?&](?:q|ll|query|destination)=(${NUM})(?:,|%2C)\s*(${NUM})`, "i").exec(s),
    new RegExp(String.raw`@(${NUM}),(${NUM})`).exec(s),
  ];
  for (const m of noLink) {
    const p = par(m?.[1], m?.[2]);
    if (p) return p;
  }

  // Só o par solto: "lat, lng" ou "lat lng" — e nada além disso (um texto qualquer com dois números não vale).
  const solto = new RegExp(String.raw`^(${NUM})\s*[,;\s]\s*(${NUM})$`).exec(s);
  return par(solto?.[1], solto?.[2]);
}
