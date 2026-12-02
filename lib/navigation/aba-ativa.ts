/**
 * A aba do menu está ativa para esta rota?
 *
 * A regra de sempre é o prefixo: `/app/contacts` vale para `/app/contacts/123`. A exceção é o funil:
 * a aba "Funis" aponta para `/app/kanban` (a LISTA), mas o QUADRO de cada funil mora em
 * `/app/pipelines/[id]` — outra árvore de rotas. Sem esta ponte, abrir um funil apagava a aba que
 * acabou de levar até ele, e com um funil só (o menu abre o quadro direto, sem passar pela lista)
 * a aba NUNCA acenderia.
 *
 * Só o funil precisa disso; se aparecer um segundo caso, entra no mapa, não numa condição solta
 * em cada componente de menu.
 */
const ROTAS_FILHAS: Readonly<Record<string, readonly string[]>> = {
  "/app/kanban": ["/app/pipelines"],
};

function casa(pathname: string, base: string): boolean {
  return pathname === base || pathname.startsWith(base + "/");
}

export function abaEstaAtiva(pathname: string, href: string): boolean {
  if (casa(pathname, href)) return true;
  return (ROTAS_FILHAS[href] ?? []).some((filha) => casa(pathname, filha));
}
