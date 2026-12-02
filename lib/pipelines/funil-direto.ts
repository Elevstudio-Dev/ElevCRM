/**
 * "Funis" no menu abre o quadro direto quando a empresa tem UM funil só.
 *
 * A lista de funis (`/app/kanban`) existe para escolher — e com um funil só não há o que escolher:
 * era um clique a mais, todo dia, para chegar ao mesmo lugar (pedido do dono, 02/12/2026; o caso
 * real é uma clínica com um funil só, o de agendamento).
 *
 * A lista continua a um clique: `?lista=1` a mostra sempre, e é para onde "Todos os funis", no topo
 * do quadro, aponta. É nela que o gestor cria o segundo funil, renomeia, reordena e importa a
 * planilha — tirá-la do caminho de quem tem um funil só tiraria também a única porta para criar o
 * segundo.
 *
 * Quem chama passa os funis JÁ filtrados pela organização ativa e sem os arquivados: "um funil" é um
 * funil que ainda recebe negócio, e não uma linha qualquer que a RLS deixou passar.
 */
export function destinoDaListaDeFunis(
  funis: readonly { id: string }[],
  /** O valor de `?lista=` (`undefined` = o parâmetro não veio). Qualquer valor pede a lista. */
  lista: string | string[] | undefined,
): string | null {
  if (lista !== undefined) return null;
  const unico = funis.length === 1 ? funis[0] : undefined;
  return unico ? `/app/pipelines/${unico.id}` : null;
}
