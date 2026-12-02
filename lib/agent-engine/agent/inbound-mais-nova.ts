import type pg from 'pg';

/**
 * A MENSAGEM NOVA QUE CHEGA NO MEIO DO TURNO.
 *
 * ## O defeito que isto conserta
 *
 * O cliente escreve "Ok" e, 12 segundos depois, "Ok obrigado". O drain já junta rajadas — mas só
 * enquanto o job do primeiro "Ok" ainda está ESPERANDO na fila (`run_after` no futuro). Quando o
 * job já está RODANDO, a segunda mensagem ganha o próprio job, e agora há dois turnos para a mesma
 * conversa, cada um lendo um retrato diferente dela:
 *
 *   - o turno do "Ok" escreve a resposta com a conversa como estava quando ele abriu. Se o
 *     "Ok obrigado" chega durante a geração, ele não vê — e responde ao "Ok" que já estava lá;
 *   - o turno do "Ok obrigado" lê a conversa inteira (o rascunho do primeiro já saiu) e responde
 *     a mesma coisa de novo.
 *
 * Medido na VPS, conversa real de 02/12: "Por nada, Dalvana! A equipe vai falar com você…" saiu
 * duas vezes, com 25 s de diferença, de dois jobs diferentes.
 *
 * ## A regra
 *
 * Antes de CADA envio, o turno confere se a mensagem que o disparou ainda é a última do cliente.
 * Se já veio outra, o rascunho está velho: não sai, e o turno da mensagem nova — que já está na
 * fila e lê a conversa inteira — responde por tudo, uma vez só. É a mesma premissa da regra
 * ANTI-BACKLOG do drain (`edge/crm/drain.ts`): "a mensagem nova tem o próprio evento, e o turno
 * dela lê o histórico inteiro".
 *
 * Vale a CADA chamada de `send_message`, não só na primeira: um turno que já enviou uma mensagem
 * e escreve a segunda depois que o cliente respondeu para ali. (As bolhas que uma única mensagem
 * longa vira, dentro de `sendInBubbles`, saem juntas — a conferência não as separa.)
 *
 * ## O que isto NÃO faz
 *
 *   - Não decide sobre "Ok" sem nada pendente (isso é a instrução do agente, não o motor).
 *   - Não bloqueia o que já saiu: o que foi enviado fica.
 *   - Falha ABERTA: se a consulta falhar, o envio segue como sempre foi. Calar o cliente por causa
 *     de um erro de leitura seria pior que o ruído que isto evita.
 */

/**
 * A última mensagem do cliente na conversa. A ORDEM é a do drain, caractere por caractere
 * (`edge/crm/drain.ts`, anti-backlog): se divergir, o drain e o turno discordam sobre qual é "a
 * última" e uma mensagem pode ficar sem ninguém para responder. Vigiado por
 * `tests/unit/inbound-mais-nova.test.ts`, que lê o drain e confere.
 */
export const ULTIMA_INBOUND_SQL = `select id from messages
     where organization_id = $1 and conversation_id = $2 and direction = 'inbound'
     order by coalesce(sent_at, created_at) desc, created_at desc, id desc
     limit 1`;

/** O que o modelo lê quando o envio é descartado — erro de ENSINO, como os demais vetos do turno. */
export const MENSAGEM_DE_INBOUND_MAIS_NOVA =
  'chegou uma mensagem nova do cliente enquanto você escrevia esta resposta, então ela já está velha. ' +
  'NÃO envie esta mensagem nem outra agora — encerre o turno sem escrever nada. ' +
  'O turno da mensagem nova já está na fila e lê a conversa inteira: ele responde por tudo, uma vez só.';

/**
 * O id da mensagem do cliente MAIS NOVA que a que disparou este turno, ou `null` se ela ainda é a
 * última (ou se a consulta falhou — falha aberta, ver o cabeçalho).
 */
export async function inboundMaisNovaQue(
  pool: Pick<pg.Pool, 'query'>,
  args: { tenantId: string; conversationId: string; inboundMessageId: string },
  onError?: (err: unknown) => void,
): Promise<string | null> {
  try {
    const { rows } = await pool.query<{ id: string }>(ULTIMA_INBOUND_SQL, [
      args.tenantId,
      args.conversationId,
    ]);
    const ultima = rows[0]?.id;
    if (ultima === undefined || ultima === args.inboundMessageId) return null;
    return ultima;
  } catch (err) {
    onError?.(err);
    return null;
  }
}
