/**
 * EDITAR UMA MENSAGEM JÁ ENVIADA — as regras, sem tela e sem rede.
 *
 * O WhatsApp deixa corrigir o texto de uma mensagem SUA por 15 minutos depois de enviada. Passou disso, ou se a
 * mensagem não é de texto, não há edição — e a tela precisa dizer isso ANTES de abrir o campo, não depois de a
 * pessoa digitar e o canal recusar. Esta função é a mesma que a tela e a rota consultam: se ela diz "pode",
 * a tela abre o editor; se a rota a consulta de novo e a janela fechou no meio, devolve o motivo em vez de
 * chamar o canal à toa.
 *
 * O que a edição NÃO faz: não reenvia (o cliente vê a mesma bolha, com "editada"), não mexe em mensagem que o
 * cliente mandou, nem em mensagem que nunca saiu (fila, falha) — essas se reenviam, não se editam.
 */
import type { Message } from "@/lib/types/messaging";

/** A janela do WhatsApp para editar o que se enviou. É do aplicativo, não do canal: igual para todos. */
export const JANELA_DE_EDICAO_MS = 15 * 60 * 1000;

/** Tamanho máximo do texto — o mesmo teto do envio (`sendMessageSchema.body`). */
export const TAMANHO_MAXIMO_DA_EDICAO = 4096;

export type MotivoDeNaoEditar =
  | "do_cliente"
  | "nao_e_texto"
  | "apagada"
  | "nao_saiu"
  | "sem_id_no_canal"
  | "janela_fechada"
  | "canal_nao_edita"
  | "de_modelo"
  | "com_marcacao";

/** O texto que a tela mostra para cada motivo (em português; passa por `t()` na tela). */
export const TEXTO_DO_MOTIVO_DE_NAO_EDITAR: Record<MotivoDeNaoEditar, string> = {
  do_cliente: "Só é possível editar mensagens que a equipe enviou",
  nao_e_texto: "Só mensagens de texto podem ser editadas",
  apagada: "Mensagem apagada não pode ser editada",
  nao_saiu: "Esta mensagem ainda não foi enviada — envie de novo em vez de editar",
  sem_id_no_canal: "O WhatsApp não devolveu o identificador desta mensagem, então ela não pode ser editada",
  janela_fechada: "O WhatsApp só permite editar até 15 minutos depois do envio",
  canal_nao_edita: "Este canal não permite editar mensagens",
  de_modelo: "Mensagem de modelo não pode ser editada",
  com_marcacao: "Mensagem com marcação (@) num grupo não pode ser editada",
};

type Editavel = Pick<Message, "type" | "direction" | "status" | "sent_at" | "revoked_at" | "external_id"> & {
  metadata?: Record<string, unknown> | null;
};

export type PodeEditar = { ok: true; restanteMs: number } | { ok: false; motivo: MotivoDeNaoEditar };

/**
 * Esta mensagem pode ser editada agora?
 *
 * `canalEdita` vem de `capabilitiesOf(provider).canEditMessage` — a função não conhece o canal, só a resposta.
 * `agora` é injetado: a janela é uma conta de tempo, e teste que depende do relógio real fica vermelho à meia-noite.
 */
export function podeEditar(m: Editavel, canalEdita: boolean, agora: Date = new Date()): PodeEditar {
  if (m.direction !== "outbound") return { ok: false, motivo: "do_cliente" };
  if (m.revoked_at) return { ok: false, motivo: "apagada" };
  if (m.type === "template" || (m.metadata as Record<string, unknown> | null | undefined)?.template_name) {
    return { ok: false, motivo: "de_modelo" };
  }
  if (m.type !== "text") return { ok: false, motivo: "nao_e_texto" };
  // A edição que o canal recebe é só o texto: a lista de quem foi marcado não viaja, e o grupo deixaria de avisar
  // a pessoa. Mais seguro recusar do que editar e perder a marcação sem ninguém ver.
  const marcados = (m.metadata as Record<string, unknown> | null | undefined)?.mentions;
  if (Array.isArray(marcados) && marcados.length > 0) return { ok: false, motivo: "com_marcacao" };
  // Enviada de verdade: o canal já aceitou (sent) ou o cliente já recebeu/leu. `queued`, `sending` e `failed` nunca
  // chegaram — não há mensagem no WhatsApp para editar.
  if (m.status !== "sent" && m.status !== "delivered" && m.status !== "read") {
    return { ok: false, motivo: "nao_saiu" };
  }
  if (!m.external_id) return { ok: false, motivo: "sem_id_no_canal" };
  if (!canalEdita) return { ok: false, motivo: "canal_nao_edita" };

  const enviada = new Date(m.sent_at).getTime();
  if (!Number.isFinite(enviada)) return { ok: false, motivo: "janela_fechada" };
  const restanteMs = enviada + JANELA_DE_EDICAO_MS - agora.getTime();
  if (restanteMs <= 0) return { ok: false, motivo: "janela_fechada" };
  return { ok: true, restanteMs };
}

/** "14 min" / "45 s" — quanto resta da janela, para a dica do editor. */
export function restanteEmTexto(restanteMs: number): string {
  const s = Math.max(0, Math.floor(restanteMs / 1000));
  if (s >= 60) return `${Math.ceil(s / 60)} min`;
  return `${s} s`;
}
