/**
 * A parte PURA da rolagem lateral do quadro durante um arraste (o hook que a usa é
 * `hooks/kanban/useRolagemLateralNoArraste`). Mora aqui para ser testada sem montar tela.
 */

/** Largura, em px, da faixa junto de cada borda do quadro em que o card arrastado faz o quadro rolar. */
export const ZONA_DA_BORDA = 96;

/** Velocidade na própria borda, em px por quadro de animação (≈ 1.400 px/s a 60 quadros). */
export const VELOCIDADE_MAXIMA = 24;

/**
 * Quanto tempo o mouse precisa já estar arrastando antes de a rolagem começar. Quem pega um card
 * perto da borda não quer ver o quadro sair andando antes de decidir para onde ir.
 */
export const ESPERA_INICIAL_MS = 200;

/**
 * O nome da variável CSS que leva o desvio da rolagem até o card arrastado (em px, já com o sinal
 * certo para somar ao `translate` dele). Escrita no quadro a cada passo — sem passar pelo React, que
 * remontaria as dezenas de cards de cada coluna a cada quadro de animação.
 */
export const VAR_DO_DESVIO = "--desvio-do-arraste";

/** O `translate` que devolve o card arrastado para debaixo do mouse. Ver `useRolagemLateralNoArraste`. */
export const TRANSLATE_DO_CARD_ARRASTADO = `var(${VAR_DO_DESVIO}, 0px) 0`;

/**
 * Quantos px rolar neste quadro de animação, dado onde o mouse está.
 *
 * Negativo = para a esquerda; positivo = para a direita; 0 = o mouse está fora das duas faixas.
 * A velocidade cresce com o QUADRADO da proximidade da borda: devagar ao entrar na faixa (dá para
 * parar com precisão) e rápido na borda (dá para atravessar um funil de dez etapas sem arrastar o
 * mouse até a janela acabar). Dentro da faixa nunca é 0 — 1 px é o mínimo —, ou a entrada nela
 * pareceria "morta" até o mouse avançar mais.
 *
 * `x` além da borda (mouse fora do quadro, ou fora da janela) conta como a velocidade máxima.
 */
export function passoDaBorda(
  x: number,
  esquerda: number,
  direita: number,
  zona: number = ZONA_DA_BORDA,
  maximo: number = VELOCIDADE_MAXIMA,
): number {
  const distanciaEsquerda = x - esquerda;
  const distanciaDireita = direita - x;
  const ritmo = (distancia: number) => {
    const proximidade = Math.min(1, Math.max(0, (zona - distancia) / zona));
    return Math.max(1, Math.round(proximidade * proximidade * maximo));
  };
  // Quadro estreito (as duas faixas se sobrepõem): vale a borda MAIS PERTO do mouse.
  if (distanciaEsquerda < zona && distanciaEsquerda <= distanciaDireita) return -ritmo(distanciaEsquerda);
  if (distanciaDireita < zona) return ritmo(distanciaDireita);
  return 0;
}
