/**
 * A LIGAÇÃO QUE O WHATSAPP AVISOU, lida do evento `call.*` do WAHA.
 *
 * ─── O que o WAHA conta, e o que NÃO conta ──────────────────────────────────
 *
 *   `call.received` — tocou uma ligação (voz ou vídeo, de contato ou de grupo);
 *   `call.accepted` — foi atendida, em OUTRO aparelho da conta;
 *   `call.rejected` — recusada OU encerrada ("rejected or terminated").
 *
 * O payload é `{ id, from, timestamp, isVideo, isGroup }`. Não existe ligação FEITA por nós, nem duração, nem um
 * evento "perdida". Por isso o desfecho guardado é o vocabulário curto do WAHA (`received`, `accepted`,
 * `rejected`) e a tela só afirma o que dá para afirmar.
 *
 * ⚠️ Formato do payload vem da documentação do WAHA; nunca foi medido contra uma ligação real desta instalação.
 * A leitura é defensiva: forma desconhecida devolve `null` e o evento é ignorado — nunca derruba o webhook.
 */
import type { WahaPayload } from "./envelope";

export type DesfechoDaLigacao = "received" | "accepted" | "rejected";

export interface LigacaoLida {
  /** O id da ligação no WhatsApp: a chave que impede a mesma ligação de virar duas linhas. */
  externalId: string;
  /** Quem ligou, como o WAHA escreve (`<número>@c.us` ou `<lid>@lid`). */
  chatId: string;
  desfecho: DesfechoDaLigacao;
  isVideo: boolean;
  isGroup: boolean;
  /** Quando a ligação começou (ISO). */
  iniciadaEm: string;
}

const EVENTO_PARA_DESFECHO: Record<string, DesfechoDaLigacao> = {
  "call.received": "received",
  "call.accepted": "accepted",
  "call.rejected": "rejected",
};

/** O evento é um dos de ligação? (o despachante usa isto para decidir o caminho) */
export function ehEventoDeLigacao(eventType: string): boolean {
  return Object.hasOwn(EVENTO_PARA_DESFECHO, eventType);
}

/**
 * Hora do evento em ISO. O WAHA manda segundos (UNIX); se vier em milissegundos (>1e12) também serve. Sem hora
 * válida usa `agora` — a ligação aconteceu, só não sabemos quando com precisão, e perdê-la é pior que errar o minuto.
 */
function horaDoEvento(ts: unknown, agora: Date): string {
  if (typeof ts === "number" && Number.isFinite(ts) && ts > 0) {
    const ms = ts > 1e12 ? ts : ts * 1000;
    const d = new Date(ms);
    // Antes de 2015 ou depois de amanhã não é hora de ligação — é lixo.
    if (d.getFullYear() >= 2015 && ms < agora.getTime() + 86_400_000) return d.toISOString();
  }
  return agora.toISOString();
}

export function lerLigacao(eventType: string, p: WahaPayload, agora: Date = new Date()): LigacaoLida | null {
  const desfecho = EVENTO_PARA_DESFECHO[eventType];
  if (!desfecho) return null;
  const id = typeof p.id === "string" ? p.id.trim() : "";
  const from = typeof p.from === "string" ? p.from.trim() : "";
  if (!id || !from || id.length > 200) return null;
  const extra = p as Record<string, unknown>;
  return {
    externalId: id,
    chatId: from,
    desfecho,
    isVideo: extra.isVideo === true,
    isGroup: extra.isGroup === true || from.endsWith("@g.us"),
    iniciadaEm: horaDoEvento(p.timestamp, agora),
  };
}

/**
 * O desfecho que fica gravado quando chega um evento novo da MESMA ligação.
 *
 * Os webhooks podem chegar fora de ordem e `call.rejected` também fecha ligação atendida; então:
 *   - `accepted` nunca é rebaixado (uma ligação atendida continua atendida quando o "encerrada" chega);
 *   - `received` nunca sobrescreve um desfecho que já saiu (o "tocou" chegando atrasado não desfaz nada);
 *   - `rejected` fecha uma ligação que só tocou.
 */
export function proximoDesfecho(atual: DesfechoDaLigacao | null, novo: DesfechoDaLigacao): DesfechoDaLigacao {
  if (!atual) return novo;
  if (atual === "accepted") return "accepted";
  if (novo === "accepted") return "accepted";
  if (atual === "rejected") return "rejected";
  return novo;
}
