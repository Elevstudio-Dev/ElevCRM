/**
 * A DESPEDIDA do atendimento — o texto e a regra de quando ela pode sair.
 *
 * Módulo PURO, sem servidor: a tela do Arquivar mostra o texto que o cliente vai receber (a equipe
 * precisa ver o que será dito em seu nome antes de confirmar) e a rota usa a mesma constante para
 * enviar. Um texto na tela e outro no envio seria a equipe aprovando uma coisa e o cliente
 * recebendo outra.
 *
 * Contexto e doutrina em `lib/inbox/arquivar-conversa.ts`.
 */

/** O texto que o cliente recebe quando o atendimento é encerrado como perdido. */
export const TEXTO_DE_DESPEDIDA =
  "Vamos encerrar o seu atendimento por aqui. Se tiver interesse em algum outro momento, é só entrar em contato novamente. Obrigado!";

/** Marca a mensagem no `metadata`: é o que a regra "não manda duas" procura. */
export const KIND_DA_DESPEDIDA = "despedida_de_atendimento";

/** Quanto tempo uma despedida já enviada segura outra. */
export const JANELA_ANTI_REPETICAO_MS = 7 * 24 * 60 * 60 * 1000;

export interface FatosDaDespedida {
  is_group: boolean;
  last_inbound_at: string | null;
  contato: {
    is_blocked: boolean | null;
    is_anonymized: boolean | null;
    fora_do_funil_em: string | null;
  } | null;
  /** Já existe uma despedida enviada nesta conversa dentro da janela? */
  despedidaRecente: boolean;
}

export type MotivoDeNaoDespedir =
  | "grupo"
  | "contato_nao_encontrado"
  | "contato_bloqueado"
  | "contato_anonimizado"
  | "fora_do_funil"
  | "cliente_nunca_escreveu"
  | "ja_enviada";

export type DecisaoDaDespedida = { enviar: true } | { enviar: false; motivo: MotivoDeNaoDespedir };

/** Pura: dado o que se sabe da conversa e do contato, a despedida pode sair? */
export function decidirDespedida(f: FatosDaDespedida): DecisaoDaDespedida {
  if (f.is_group) return { enviar: false, motivo: "grupo" };
  if (!f.contato) return { enviar: false, motivo: "contato_nao_encontrado" };
  if (f.contato.is_blocked) return { enviar: false, motivo: "contato_bloqueado" };
  if (f.contato.is_anonymized) return { enviar: false, motivo: "contato_anonimizado" };
  if (f.contato.fora_do_funil_em) return { enviar: false, motivo: "fora_do_funil" };
  if (!f.last_inbound_at) return { enviar: false, motivo: "cliente_nunca_escreveu" };
  if (f.despedidaRecente) return { enviar: false, motivo: "ja_enviada" };
  return { enviar: true };
}

export type SituacaoDaDespedida =
  /** Saiu. */
  | { situacao: "enviada" }
  /** A equipe não pediu (caixa desmarcada) ou o desfecho é ganho. */
  | { situacao: "nao_pedida" }
  /** Pedida, mas a regra a vetou (ver `motivo`). Nada foi tentado. */
  | { situacao: "dispensada"; motivo: MotivoDeNaoDespedir }
  /** Pedida e tentada, mas o envio falhou: a conversa FICOU arquivada. */
  | { situacao: "falhou"; erro: string };

/** O que a rota de perder devolve por conversa arquivada (`conversas_arquivadas`). */
export interface ConversaArquivadaNaResposta {
  conversationId: string;
  despedida: SituacaoDaDespedida | { situacao: "erro"; erro: string };
}

/**
 * Das conversas arquivadas ao perder um negócio, as que a equipe precisa SABER que deram errado: a
 * despedida falhou ou a conversa nem arquivou. `enviada`, `dispensada` e `nao_pedida` são resultados
 * esperados e não pedem aviso.
 */
export function problemasAoArquivar(lista: ConversaArquivadaNaResposta[] | undefined): string[] {
  const problemas: string[] = [];
  for (const c of lista ?? []) {
    if (c.despedida.situacao === "falhou" || c.despedida.situacao === "erro") problemas.push(c.despedida.erro);
  }
  return problemas;
}

/** Por que a despedida não saiu, em português de quem atende (a tela diz isto à pessoa). */
export const ROTULO_DO_MOTIVO_DE_NAO_DESPEDIR: Record<MotivoDeNaoDespedir, string> = {
  grupo: "a conversa é de um grupo",
  contato_nao_encontrado: "o contato não foi encontrado",
  contato_bloqueado: "o contato está bloqueado",
  contato_anonimizado: "o contato foi anonimizado",
  fora_do_funil: "a pessoa está marcada como fora do funil",
  cliente_nunca_escreveu: "o cliente nunca escreveu nesta conversa",
  ja_enviada: "já foi enviada uma despedida há menos de 7 dias",
};
