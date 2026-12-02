/**
 * A rolagem lateral do quadro do funil durante um arraste (pedido do dono, 02/12/2026).
 *
 * Duas camadas:
 *  1. as regras PURAS (`lib/kanban/rolagem-no-arraste`): onde fica a faixa da borda e quão rápido rola;
 *  2. o HOOK, no ponto que importa: depois de o quadro rolar `S` px, a biblioteca de arrastar recebe o
 *     mouse em `x + S` (o mundo em que ela mediu as colunas) e o card ganha o `-S` que o devolve para
 *     debaixo do mouse. É isso que impede o defeito que travou a roda lateral em 2026: o card cair
 *     numa etapa que não é a que está sob o mouse.
 *
 * O que NÃO se prova aqui: que a biblioteca de verdade escolha a coluna certa — isso exige layout, e
 * quem cobra é `tests/e2e/funil-rolagem.spec.ts`, que arrasta um card até a sétima etapa de um funil de
 * nove e confere no banco onde o lead foi parar.
 */
import type { DragStart } from "@hello-pangea/dnd";
import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useRolagemLateralNoArraste } from "@/hooks/kanban/useRolagemLateralNoArraste";
import {
  ESPERA_INICIAL_MS,
  TRANSLATE_DO_CARD_ARRASTADO,
  VAR_DO_DESVIO,
  VELOCIDADE_MAXIMA,
  ZONA_DA_BORDA,
  passoDaBorda,
} from "@/lib/kanban/rolagem-no-arraste";

describe("passoDaBorda · as faixas e a velocidade", () => {
  const ESQ = 100;
  const DIR = 1100;

  it("no meio do quadro não rola", () => {
    expect(passoDaBorda(600, ESQ, DIR)).toBe(0);
    expect(passoDaBorda(ESQ + ZONA_DA_BORDA, ESQ, DIR)).toBe(0); // exatamente na fronteira da faixa: fora dela
    expect(passoDaBorda(DIR - ZONA_DA_BORDA, ESQ, DIR)).toBe(0);
  });

  it("perto da borda direita rola para a direita (positivo); da esquerda, para a esquerda (negativo)", () => {
    expect(passoDaBorda(DIR - 10, ESQ, DIR)).toBeGreaterThan(0);
    expect(passoDaBorda(ESQ + 10, ESQ, DIR)).toBeLessThan(0);
  });

  it("na própria borda é a velocidade máxima, e além dela (mouse fora do quadro) não passa disso", () => {
    expect(passoDaBorda(DIR, ESQ, DIR)).toBe(VELOCIDADE_MAXIMA);
    expect(passoDaBorda(DIR + 500, ESQ, DIR)).toBe(VELOCIDADE_MAXIMA);
    expect(passoDaBorda(ESQ, ESQ, DIR)).toBe(-VELOCIDADE_MAXIMA);
    expect(passoDaBorda(ESQ - 500, ESQ, DIR)).toBe(-VELOCIDADE_MAXIMA);
  });

  it("acelera com a proximidade e dentro da faixa nunca é zero (a entrada não é 'morta')", () => {
    const longe = passoDaBorda(DIR - (ZONA_DA_BORDA - 1), ESQ, DIR);
    const meio = passoDaBorda(DIR - ZONA_DA_BORDA / 2, ESQ, DIR);
    const perto = passoDaBorda(DIR - 5, ESQ, DIR);
    expect(longe).toBeGreaterThanOrEqual(1);
    expect(meio).toBeGreaterThan(longe);
    expect(perto).toBeGreaterThan(meio);
  });

  it("quadro tão estreito que as faixas se sobrepõem: vale a borda mais perto do mouse", () => {
    expect(passoDaBorda(120, 100, 200)).toBeLessThan(0);
    expect(passoDaBorda(180, 100, 200)).toBeGreaterThan(0);
  });
});

describe("o `translate` do card arrastado", () => {
  it("lê a variável do desvio e cai em 0 quando ela não existe (sem rolagem, nada muda)", () => {
    expect(TRANSLATE_DO_CARD_ARRASTADO).toBe(`var(${VAR_DO_DESVIO}, 0px) 0`);
  });
});

// ---------------------------------------------------------------------------------------------------
// O hook — o quadro é um elemento de mentira com rolagem que a gente controla.
// ---------------------------------------------------------------------------------------------------

const LARGURA = 1000;
const FIM_DA_ROLAGEM = 2000;

function quadroDeMentira() {
  const el = document.createElement("div");
  let rolagem = 0;
  Object.defineProperty(el, "scrollLeft", {
    configurable: true,
    get: () => rolagem,
    set: (v: number) => {
      rolagem = Math.min(FIM_DA_ROLAGEM, Math.max(0, v));
    },
  });
  el.scrollTo = ((opts: ScrollToOptions) => {
    rolagem = Math.min(FIM_DA_ROLAGEM, Math.max(0, opts.left ?? 0));
  }) as typeof el.scrollTo;
  el.getBoundingClientRect = () =>
    ({ left: 0, right: LARGURA, top: 0, bottom: 600, width: LARGURA, height: 600, x: 0, y: 0, toJSON() {} }) as DOMRect;
  return el;
}

const mouseEm = (x: number, y: number) =>
  window.dispatchEvent(new MouseEvent("mousemove", { clientX: x, clientY: y, bubbles: true, cancelable: true }));

const levantar = (mode: "FLUID" | "SNAP" = "FLUID"): DragStart =>
  ({ draggableId: "lead-1", type: "LEAD", mode, source: { droppableId: "etapa-1", index: 0 } }) as DragStart;

function apertarComPonteiro(pointerType: string) {
  const e = new Event("pointerdown", { bubbles: true });
  Object.defineProperty(e, "pointerType", { value: pointerType });
  window.dispatchEvent(e);
}

describe("useRolagemLateralNoArraste · o mundo que a biblioteca mediu", () => {
  let quadro: HTMLDivElement;
  /** O que a biblioteca de arrastar enxergaria: ouve a janela DEPOIS do hook, como ela faz. */
  let vistoPelaBiblioteca: Array<{ x: number; y: number }>;
  let ouvinte: (e: MouseEvent) => void;

  const montar = () => {
    const h = renderHook(() => useRolagemLateralNoArraste());
    h.result.current.aoMontarQuadro(quadro);
    // A biblioteca liga os ouvintes dela no `mousedown`, depois de o hook já ter ligado os dele.
    ouvinte = (e) => vistoPelaBiblioteca.push({ x: e.clientX, y: e.clientY });
    window.addEventListener("mousemove", ouvinte, true);
    return h;
  };

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"] });
    quadro = quadroDeMentira() as HTMLDivElement;
    vistoPelaBiblioteca = [];
  });

  afterEach(() => {
    window.removeEventListener("mousemove", ouvinte, true);
    vi.useRealTimers();
  });

  const passar = (ms: number) => vi.advanceTimersByTime(ms);

  it("sem rolagem feita, o mouse passa INTACTO — o caminho de quem nunca chega à borda é o de antes", () => {
    const h = montar();
    h.result.current.aoComecarArraste(levantar());
    mouseEm(500, 100);
    mouseEm(520, 110);
    expect(vistoPelaBiblioteca).toEqual([
      { x: 500, y: 100 },
      { x: 520, y: 110 },
    ]);
    h.unmount();
  });

  it("espera um instante antes de rolar: pegar um card perto da borda não faz o quadro sair andando", () => {
    const h = montar();
    h.result.current.aoComecarArraste(levantar());
    mouseEm(LARGURA - 5, 100);
    passar(ESPERA_INICIAL_MS - 50);
    expect(quadro.scrollLeft).toBe(0);
    h.unmount();
  });

  it("com o mouse na borda direita o quadro rola, e a biblioteca recebe o mouse em x + o quanto rolou", () => {
    const h = montar();
    h.result.current.aoComecarArraste(levantar());
    mouseEm(LARGURA - 5, 100);
    passar(ESPERA_INICIAL_MS + 100);

    const rolado = quadro.scrollLeft;
    expect(rolado).toBeGreaterThan(0);
    // Para a biblioteca o mundo é o do levantar: o mouse está `rolado` px adiante.
    const ultimo = vistoPelaBiblioteca.at(-1)!;
    expect(ultimo).toEqual({ x: LARGURA - 5 + rolado, y: 100 });
    // E o card ganha o -S que o devolve para debaixo do mouse de verdade.
    expect(quadro.style.getPropertyValue(VAR_DO_DESVIO)).toBe(`${-rolado}px`);
    h.unmount();
  });

  it("depois de rolar, o `mousemove` de verdade é SUBSTITUÍDO — a biblioteca nunca vê a coordenada crua", () => {
    const h = montar();
    h.result.current.aoComecarArraste(levantar());
    mouseEm(LARGURA - 5, 100);
    passar(ESPERA_INICIAL_MS + 100);
    const rolado = quadro.scrollLeft;
    vistoPelaBiblioteca = [];

    mouseEm(LARGURA - 40, 100); // ainda na faixa, mas um pouco para dentro
    expect(vistoPelaBiblioteca).toEqual([{ x: LARGURA - 40 + rolado, y: 100 }]);
    expect(vistoPelaBiblioteca.some((v) => v.x === LARGURA - 40)).toBe(false);
    h.unmount();
  });

  it("rola para a esquerda na borda esquerda, e para ao chegar ao começo do quadro", () => {
    const h = montar();
    quadro.scrollLeft = 300;
    h.result.current.aoComecarArraste(levantar());
    mouseEm(4, 100);
    passar(ESPERA_INICIAL_MS + 1000);
    expect(quadro.scrollLeft).toBe(0);
    // O desvio é relativo ao levantar: rolou 300 para trás, então a biblioteca vê o mouse 300 px antes.
    expect(quadro.style.getPropertyValue(VAR_DO_DESVIO)).toBe("300px");
    h.unmount();
  });

  it("para ao chegar ao fim do quadro", () => {
    const h = montar();
    h.result.current.aoComecarArraste(levantar());
    mouseEm(LARGURA, 100);
    passar(ESPERA_INICIAL_MS + 5000);
    expect(quadro.scrollLeft).toBe(FIM_DA_ROLAGEM);
    const vistos = vistoPelaBiblioteca.length;
    passar(1000);
    expect(vistoPelaBiblioteca.length).toBe(vistos); // nada mais a reemitir: o mundo parou
    h.unmount();
  });

  it("soltar o mouse para a rolagem NA HORA — o quadro não anda debaixo do card enquanto ele assenta", () => {
    const h = montar();
    h.result.current.aoComecarArraste(levantar());
    mouseEm(LARGURA - 5, 100);
    passar(ESPERA_INICIAL_MS + 100);
    window.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    const parado = quadro.scrollLeft;
    passar(1000);
    expect(quadro.scrollLeft).toBe(parado);
    // O desvio fica: o card ainda anima até o lugar dele e precisa da correção até assentar.
    expect(quadro.style.getPropertyValue(VAR_DO_DESVIO)).toBe(`${-parado}px`);
    h.unmount();
  });

  it("Esc também para; e o fim do arraste destrava a roda e desliga tudo", () => {
    const h = montar();
    h.result.current.aoComecarArraste(levantar());
    mouseEm(LARGURA - 5, 100);
    passar(ESPERA_INICIAL_MS + 100);
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    const parado = quadro.scrollLeft;
    passar(500);
    expect(quadro.scrollLeft).toBe(parado);
    h.result.current.aoTerminarArraste();
    passar(500);
    expect(quadro.scrollLeft).toBe(parado);
    h.unmount();
  });

  it("o próximo arraste recomeça do zero: a variável volta a 0 e o desvio é medido do novo levantar", () => {
    const h = montar();
    h.result.current.aoComecarArraste(levantar());
    mouseEm(LARGURA - 5, 100);
    passar(ESPERA_INICIAL_MS + 100);
    window.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    h.result.current.aoTerminarArraste();

    h.result.current.aoComecarArraste(levantar());
    expect(quadro.style.getPropertyValue(VAR_DO_DESVIO)).toBe("0px");
    vistoPelaBiblioteca = [];
    mouseEm(500, 100);
    expect(vistoPelaBiblioteca).toEqual([{ x: 500, y: 100 }]); // sem desvio: intacto de novo
    h.unmount();
  });

  it("só vale com o mouse na altura do quadro: arrastar até a barra de filtros não é 'ir à borda'", () => {
    const h = montar();
    h.result.current.aoComecarArraste(levantar());
    mouseEm(LARGURA - 5, -40);
    passar(ESPERA_INICIAL_MS + 500);
    expect(quadro.scrollLeft).toBe(0);
    h.unmount();
  });

  it("arraste por TOQUE não rola: o dedo não faz `mousemove`, e o esquema não se aplica", () => {
    const h = montar();
    apertarComPonteiro("touch");
    h.result.current.aoComecarArraste(levantar());
    mouseEm(LARGURA - 5, 100);
    passar(ESPERA_INICIAL_MS + 500);
    expect(quadro.scrollLeft).toBe(0);
    h.unmount();
  });

  it("arraste por TECLADO (modo SNAP) não rola", () => {
    const h = montar();
    h.result.current.aoComecarArraste(levantar("SNAP"));
    mouseEm(LARGURA - 5, 100);
    passar(ESPERA_INICIAL_MS + 500);
    expect(quadro.scrollLeft).toBe(0);
    h.unmount();
  });

  it("a roda lateral fica travada durante o arraste e livre fora dele", () => {
    const h = montar();
    const roda = () => {
      const e = new WheelEvent("wheel", { deltaX: 120, cancelable: true, bubbles: true });
      quadro.dispatchEvent(e);
      return e.defaultPrevented;
    };
    expect(roda()).toBe(false);
    h.result.current.aoComecarArraste(levantar());
    expect(roda()).toBe(true);
    h.result.current.aoTerminarArraste();
    expect(roda()).toBe(false);
    h.unmount();
  });
});
