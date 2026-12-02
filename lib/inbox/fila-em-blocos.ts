/**
 * A FILA EM TRÊS BLOCOS — o que cada bloco pergunta e como as repetidas se resolvem.
 *
 * Pedido do dono (01/12/2026): "os atendimentos automáticos ficam na fila", para a atendente acompanhar
 * o que o automático está fazendo e saber a hora de entrar. Só que a Fila sempre foi a lista de quem
 * ESPERA UMA PESSOA — em agosto ela foi separada do automático de propósito, porque o número dela
 * mostrava 83 enquanto 47 eram do robô e a equipe corria atrás de trabalho que não existia. Misturar
 * tudo numa lista só desfaz isso. A saída são blocos, um sob o outro, cada um com a sua pergunta:
 *
 *   1. `equipe`  — "Aguardando a resposta da equipe": a IA passou um pedido (ex.: agendar) e ninguém da
 *                  equipe respondeu. É o selo roxo. Sempre no topo: é o que a clínica quer ver primeiro.
 *   2. `pessoa`  — "Precisam de uma pessoa": a Fila de antes (`comando = aguardando`), por tempo de espera.
 *   3. `ia`      — "Com a IA": o que o automático conduz (`comando = automatico`), por atividade recente.
 *
 * Os blocos vêm de consultas SEPARADAS (a ordenação e a paginação de cada um são próprias), então a mesma
 * conversa pode cair em dois: a que espera a equipe costuma estar com o automático no comando, e portanto
 * também responderia ao bloco 3. Cada conversa aparece UMA vez, no primeiro bloco que a pede.
 */
import type {
  ConversationsFilters,
  ConversationWithContact,
} from "@/hooks/inbox/useConversationsRealtime";

export type ChaveDoBloco = "equipe" | "pessoa" | "ia";

/** A ordem na tela. */
export const ORDEM_DOS_BLOCOS: readonly ChaveDoBloco[] = ["equipe", "pessoa", "ia"];

/**
 * Os blocos que existem para esta organização.
 *
 * Sem automático de pé (`automaticoDaOrg === false`) o bloco "Com a IA" não tem o que mostrar, e pior: a
 * Fila já inclui `automatico` nesse caso (`comandosDaFila`), então listá-lo duplicaria tudo.
 * `undefined` ("não sei ainda") segue a convenção da regra: assume que há.
 */
export function blocosDaFila(automaticoDaOrg: boolean | undefined): ChaveDoBloco[] {
  return automaticoDaOrg === false ? ["equipe", "pessoa"] : [...ORDEM_DOS_BLOCOS];
}

/**
 * Tira de cada bloco o que um bloco ANTERIOR já mostrou. Recebe as listas na ordem da tela e devolve, na
 * mesma ordem, cada uma sem as repetidas. Não muda a ordem interna de nenhuma.
 */
export function semRepetidasEntreBlocos(
  listas: readonly (readonly ConversationWithContact[])[],
): ConversationWithContact[][] {
  const vistos = new Set<string>();
  return listas.map((lista) => {
    const daVez = lista.filter((c) => !vistos.has(c.id));
    for (const c of daVez) vistos.add(c.id);
    return daVez;
  });
}

/** Os filtros que valem para os três blocos: busca, número, tag e setor. Os próprios de cada bloco vêm por cima. */
export function filtrosComunsDaLista(f: ConversationsFilters): ConversationsFilters {
  const comuns: ConversationsFilters = {};
  if (f.search) comuns.search = f.search;
  if (f.channel_session_id) comuns.channel_session_id = f.channel_session_id;
  if (f.tag) comuns.tag = f.tag;
  if (f.sector_id) comuns.sector_id = f.sector_id;
  return comuns;
}
