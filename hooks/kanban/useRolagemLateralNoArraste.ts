"use client";
import { useCallback, useEffect, useRef } from "react";
import type { DragStart } from "@hello-pangea/dnd";

import {
  ESPERA_INICIAL_MS,
  VAR_DO_DESVIO,
  passoDaBorda,
} from "@/lib/kanban/rolagem-no-arraste";

/**
 * A ROLAGEM LATERAL DO QUADRO DO FUNIL DURANTE UM ARRASTE.
 *
 * Funil com mais etapas do que cabem na tela: quem arrasta um card até a borda precisa que o quadro
 * ande sozinho, para levar o card da primeira etapa à última numa arrastada só. A biblioteca de
 * arrastar NÃO faz isso — ela rola sozinha a lista de cada coluna (o contêiner de rolagem do
 * Droppable) e a janela, e documenta como não suportada a rolagem aninhada: o quadro é um terceiro
 * contêiner, por fora das colunas.
 *
 * ─── Por que não basta rolar o quadro ───────────────────────────────────────────────────────────
 * A biblioteca mede onde cada coluna está UMA vez, ao levantar o card. Se o quadro andar `S` px no
 * meio do arraste, as colunas passam a estar `S` px mais para a esquerda do que ela acha — e ela
 * segue dizendo que o mouse está sobre a coluna que estava ali antes. Medido (Chromium, mouse real):
 * depois de rolar 664 px o mouse estava sobre "Em separação" e a biblioteca seguia dizendo
 * "Aguardando pagamento"; soltar ali moveria o lead para a etapa errada, em silêncio. Foi por isso
 * que a roda lateral passou a ser TRAVADA durante o arraste (ver mais abaixo), e é por isso que esta
 * rolagem não pode ser só `scrollLeft += n`.
 *
 * ─── O que este hook faz para a conta fechar ────────────────────────────────────────────────────
 * Para a biblioteca, o mundo é o do instante do levantar. Então, a cada `S` px rolados:
 *
 *   1. entrega a ela o mouse em `x + S` — a posição que o mouse teria no mundo que ela mediu. A coluna
 *      sob `x + S` ali é exatamente a que está sob `x` aqui, agora. Feito reemitindo o `mousemove`
 *      (o sensor de mouse da biblioteca só lê `button`, `clientX` e `clientY` dele);
 *   2. desloca o card arrastado `S` px de volta (`translate: -S`, pela variável CSS
 *      `--desvio-do-arraste`), porque a biblioteca o desenha no `x + S` que ela recebeu e ele tem de
 *      ficar debaixo do mouse de verdade. A animação de soltar herda a mesma correção.
 *
 * O destino que a biblioteca devolve em `onDragEnd` passa a ser o da coluna sob o mouse — e é isso que
 * `tests/e2e/funil-rolagem.spec.ts` confere no banco, com um funil de nove etapas.
 *
 * ─── Só mouse ───────────────────────────────────────────────────────────────────────────────────
 * Arraste por teclado (modo SNAP) e por toque (o dedo não faz `mousemove`) ficam como sempre foram:
 * sem rolagem automática, e sem tocar em nenhum evento.
 *
 * ─── A roda lateral continua TRAVADA durante o arraste ─────────────────────────────────────────
 * Rolar à mão no meio do arraste mudaria o quadro sem passar por aqui, e a conta acima não fecharia.
 * A rolagem lateral por roda/trackpad fora do arraste segue livre.
 */
export function useRolagemLateralNoArraste() {
  const quadro = useRef<HTMLDivElement | null>(null);
  const desligaTravaLateral = useRef<(() => void) | null>(null);
  // Um card está levantado: a roda lateral fica travada.
  const arrastando = useRef(false);
  // A rolagem automática está viva: só enquanto o mouse segura um arraste.
  const rolando = useRef(false);
  const origem = useRef(0); // scrollLeft do quadro no instante do levantar
  const desvio = useRef(0); // quanto o quadro rolou desde então
  const ponteiro = useRef<{ x: number; y: number } | null>(null); // o mouse DE VERDADE
  const tipoDoPonteiro = useRef<string>("mouse");
  const inicio = useRef(0);
  const quadroDeAnimacao = useRef(0);
  // Os `mousemove` que ESTE hook fabricou — para não interceptar os próprios.
  const fabricados = useRef(new WeakSet<Event>());

  /** Entrega à biblioteca o mouse no mundo que ela mediu (`x + desvio`). */
  const reemitir = useCallback((x: number, y: number) => {
    const evento = new MouseEvent("mousemove", {
      clientX: x + desvio.current,
      clientY: y,
      button: 0,
      buttons: 1,
      bubbles: true,
      cancelable: true,
    });
    fabricados.current.add(evento);
    window.dispatchEvent(evento);
  }, []);

  const pararDeRolar = useCallback(() => {
    rolando.current = false;
    cancelAnimationFrame(quadroDeAnimacao.current);
  }, []);

  /** Liga o laço de animação que rola o quadro enquanto o mouse está na faixa de uma borda. */
  const iniciarLaco = useCallback(() => {
    function passo() {
      const q = quadro.current;
      if (!rolando.current || !q) return;
      quadroDeAnimacao.current = requestAnimationFrame(passo);

      const mouse = ponteiro.current;
      if (!mouse || performance.now() - inicio.current < ESPERA_INICIAL_MS) return;
      const caixa = q.getBoundingClientRect();
      // Só vale com o mouse na altura do quadro: arrastar um card até a barra de filtros não é "ir à borda".
      if (mouse.y < caixa.top || mouse.y > caixa.bottom) return;
      const dx = passoDaBorda(mouse.x, caixa.left, caixa.right);
      if (dx === 0) return;

      const antes = q.scrollLeft;
      // `instant` e não `scrollLeft = …`: um `scroll-behavior: smooth` herdado deixaria a rolagem
      // acontecer DEPOIS da leitura abaixo, e o desvio medido não seria o real.
      q.scrollTo({ left: antes + dx, behavior: "instant" });
      if (q.scrollLeft === antes) return; // chegou ao fim do quadro

      desvio.current = q.scrollLeft - origem.current;
      q.style.setProperty(VAR_DO_DESVIO, `${-desvio.current}px`);
      // O mouse não se mexeu, mas o mundo sim: a biblioteca precisa saber, ou só descobriria no
      // próximo movimento — e soltar sem mexer o mouse cairia na coluna de antes.
      reemitir(mouse.x, mouse.y);
    }
    quadroDeAnimacao.current = requestAnimationFrame(passo);
  }, [reemitir]);

  useEffect(() => {
    // Quem digitou o toque: o arraste de TOQUE não gera `mousemove`, então não entra neste esquema.
    const aoApertar = (e: PointerEvent) => {
      tipoDoPonteiro.current = e.pointerType;
    };
    // Registrado no CAPTURE da janela e ANTES de a biblioteca ligar os dela (que só entram no
    // `mousedown`): a ordem de registro é a ordem de execução, então este vê o `mousemove` primeiro.
    const aoMoverMouse = (e: MouseEvent) => {
      if (fabricados.current.has(e)) return;
      ponteiro.current = { x: e.clientX, y: e.clientY };
      // Sem rolagem feita (desvio 0) o evento segue INTACTO — o caminho de quem nunca chega à borda
      // é exatamente o de antes deste hook.
      if (!rolando.current || desvio.current === 0) return;
      e.stopImmediatePropagation();
      reemitir(e.clientX, e.clientY);
    };
    // Soltar ou cancelar: a rolagem para JÁ, não só quando a biblioteca avisar que acabou (ela avisa no
    // fim da animação de soltar, e o quadro andaria debaixo do card enquanto ele assenta).
    const aoSoltar = () => pararDeRolar();
    const aoApertarTecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") pararDeRolar();
    };

    window.addEventListener("pointerdown", aoApertar, true);
    window.addEventListener("mousemove", aoMoverMouse, true);
    window.addEventListener("mouseup", aoSoltar, true);
    window.addEventListener("keydown", aoApertarTecla, true);
    return () => {
      window.removeEventListener("pointerdown", aoApertar, true);
      window.removeEventListener("mousemove", aoMoverMouse, true);
      window.removeEventListener("mouseup", aoSoltar, true);
      window.removeEventListener("keydown", aoApertarTecla, true);
      pararDeRolar();
    };
  }, [pararDeRolar, reemitir]);

  /** `ref` do quadro: guarda o elemento e liga a trava da roda lateral. */
  const aoMontarQuadro = useCallback((el: HTMLDivElement | null) => {
    desligaTravaLateral.current?.();
    desligaTravaLateral.current = null;
    quadro.current = el;
    if (!el) return;
    const trava = (e: WheelEvent) => {
      if (arrastando.current && (e.deltaX !== 0 || e.shiftKey)) e.preventDefault();
    };
    // Não-passivo de propósito: `preventDefault` num ouvinte passivo é ignorado em silêncio.
    el.addEventListener("wheel", trava, { passive: false });
    desligaTravaLateral.current = () => el.removeEventListener("wheel", trava);
  }, []);

  /** `onDragStart` do `DragDropContext`. */
  const aoComecarArraste = useCallback(
    (inicioDoArraste: DragStart) => {
      arrastando.current = true;
      desvio.current = 0;
      origem.current = quadro.current?.scrollLeft ?? 0;
      quadro.current?.style.setProperty(VAR_DO_DESVIO, "0px");
      // SNAP = teclado. Toque não faz `mousemove`. Só o mouse (e a caneta, que também o gera) rola.
      const porMouse = inicioDoArraste.mode === "FLUID" && tipoDoPonteiro.current !== "touch";
      pararDeRolar();
      if (!porMouse) return;
      rolando.current = true;
      inicio.current = performance.now();
      iniciarLaco();
    },
    [iniciarLaco, pararDeRolar],
  );

  /**
   * O fim do arraste — soltar, cancelar com Esc, soltar fora. Destrava a roda e desliga a rolagem.
   * A variável do desvio fica como está DE PROPÓSITO: o card ainda anima até o lugar dele e precisa
   * da correção até assentar; o próximo arraste a zera.
   */
  const aoTerminarArraste = useCallback(() => {
    arrastando.current = false;
    pararDeRolar();
  }, [pararDeRolar]);

  return { aoMontarQuadro, aoComecarArraste, aoTerminarArraste };
}
