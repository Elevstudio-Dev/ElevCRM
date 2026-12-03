import { describe, expect, it } from "vitest";

import { motivoDoErroDoGravador } from "./erro-do-gravador";

const erro = (name: string) => Object.assign(new Error("x"), { name });

describe("motivoDoErroDoGravador", () => {
  it("permissão negada diz como liberar, com o nome técnico no fim", () => {
    const m = motivoDoErroDoGravador(erro("NotAllowedError"));
    expect(m).toContain("bloqueou o microfone");
    expect(m).toContain("(NotAllowedError)");
  });

  it("sem microfone, microfone ocupado, navegador sem gravador, conexão insegura", () => {
    expect(motivoDoErroDoGravador(erro("NotFoundError"))).toContain("Nenhum microfone");
    expect(motivoDoErroDoGravador(erro("NotReadableError"))).toContain("em uso por outro programa");
    expect(motivoDoErroDoGravador(erro("NotSupportedError"))).toContain("não grava áudio");
    expect(motivoDoErroDoGravador(erro("GravadorIndisponivel"))).not.toContain("(");
    expect(motivoDoErroDoGravador(erro("ConexaoInsegura"))).toContain("https");
  });

  it("erro desconhecido nunca vira texto vazio e mostra o nome para o suporte", () => {
    expect(motivoDoErroDoGravador(erro("Estranho"))).toBe("Não consegui iniciar a gravação. (Estranho)");
    expect(motivoDoErroDoGravador("lixo")).toBe("Não consegui iniciar a gravação.");
    expect(motivoDoErroDoGravador(null)).toBe("Não consegui iniciar a gravação.");
  });

  it("passa pela tradução recebida", () => {
    expect(motivoDoErroDoGravador(erro("NotFoundError"), () => "TRAD")).toBe("TRAD (NotFoundError)");
  });
});
