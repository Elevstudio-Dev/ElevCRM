/**
 * POR QUE A GRAVAÇÃO DE VOZ NÃO COMEÇOU — em palavras de quem atende.
 *
 * O gravador montava a frase certa ("Não consegui acessar o microfone…") e a entregava a `showApiError`, que só
 * conhece `ApiError`: qualquer outro erro vira "Erro inesperado. Tente novamente." — e a pessoa fica sem saber se o
 * problema é a permissão do navegador, um microfone ausente ou outro programa usando o aparelho. Sem servidor no
 * meio, sem log: era um defeito sem nenhum rastro. Aqui o erro do NAVEGADOR (um `DOMException`, pelo `name`) vira a
 * instrução que resolve, e o nome técnico vai junto no fim — é ele que o suporte precisa quando a instrução não basta.
 */
export function motivoDoErroDoGravador(err: unknown, t: (texto: string) => string = (x) => x): string {
  const nome = err instanceof Error || (typeof err === "object" && err !== null && "name" in err)
    ? String((err as { name?: unknown }).name ?? "")
    : "";
  const base = (() => {
    switch (nome) {
      case "NotAllowedError":
      case "SecurityError":
      case "PermissionDeniedError":
        return t("O navegador bloqueou o microfone. Clique no cadeado ao lado do endereço, permita o microfone e tente de novo.");
      case "NotFoundError":
      case "DevicesNotFoundError":
      case "OverconstrainedError":
        return t("Nenhum microfone foi encontrado neste computador.");
      case "NotReadableError":
      case "TrackStartError":
      case "AbortError":
        return t("O microfone está em uso por outro programa. Feche-o e tente de novo.");
      case "NotSupportedError":
        return t("Este navegador não grava áudio. Use o Chrome ou o Edge.");
      case "GravadorIndisponivel":
        return t("Este navegador não grava áudio. Use o Chrome ou o Edge.");
      case "ConexaoInsegura":
        return t("O navegador só libera o microfone em conexão segura (https).");
      default:
        return t("Não consegui iniciar a gravação.");
    }
  })();
  return nome && !["GravadorIndisponivel", "ConexaoInsegura"].includes(nome) ? `${base} (${nome})` : base;
}
