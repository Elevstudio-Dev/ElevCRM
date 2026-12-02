/**
 * "MARCAR COMO AGUARDANDO EQUIPE" À MÃO — e desfazer.
 *
 * O selo roxo, a aba e o bloco do topo da Fila leem `agent_cases` em
 * `awaiting_human` (`lib/inbox/aguardando-equipe.ts`). Marcar uma conversa é,
 * portanto, ABRIR UM CASO — com `source = 'manual'`, para a tela de Casos e o
 * histórico dizerem que foi uma pessoa, e não o agente nem a trava de segurança.
 * Não existe coluna nova na conversa: seria um segundo lugar para ficar fora de
 * sincronia com o caso.
 *
 * ─── Uma instrução SQL cada, como `openCase` ─────────────────────────────────
 * Abrir e fechar o caso e gravar o evento andam num único statement (CTE): a guarda
 * "não abrir um segundo caso para a mesma conversa" mora no `where not exists` do
 * próprio INSERT, então checagem e escrita são a MESMA operação.
 *
 * ─── Por que `pg` e não o cliente do Supabase ───────────────────────────────
 * Mesma razão das rotas de caso (`app/api/v1/ai/cases/[id]/reply`): o repositório
 * de casos fala `pg`, e o filtro de organização é explícito em toda cláusula — a
 * conversa só é encontrada se for da organização de quem pediu.
 *
 * ─── Quando a marca sai ─────────────────────────────────────────────────────
 * Sozinha, quando uma pessoa da equipe responde (`fecharCasosAoResponder`); ou à
 * mão, por `tirarDeAguardandoEquipe` (status `cancelled`: "não procede mais").
 */
import type { Queryable } from "@/lib/agent-engine/queue/queue";

/** O que o caso conta sobre si. Texto de gente, porque a tela de Casos o mostra. */
const TITULO = "Marcada pela equipe como aguardando resposta";
const RESUMO = "Uma pessoa da equipe marcou esta conversa como aguardando a resposta da equipe.";
const BLOQUEIO = "Marcado à mão por uma pessoa da equipe.";
const TEXTO_AO_TIRAR = "Uma pessoa da equipe tirou a conversa de \"aguardando equipe\".";

export type ResultadoDaMarcacao =
  /** A conversa não existe nesta organização. */
  | { estado: "conversa_inexistente" }
  /** Já havia caso aberto (da IA ou de outra pessoa): nada a fazer, e nada a duplicar. */
  | { estado: "ja_aguardando" }
  | { estado: "marcada"; caseId: string };

export async function marcarAguardandoEquipe(
  db: Queryable,
  input: { organizationId: string; conversationId: string; userId: string },
): Promise<ResultadoDaMarcacao> {
  const { rows } = await db.query<{ conversa: string; case_id: string | null }>(
    `with conversa as (
       select id, organization_id
         from conversations
        where id = $2 and organization_id = $1
     ),
     novo as (
       insert into agent_cases
         (organization_id, conversation_id, title, summary, blocker, context_snapshot, source)
       select c.organization_id, c.id, $3::text, $4::text, $5::text, $6::jsonb, 'manual'
         from conversa c
        where not exists (
          select 1 from agent_cases
           where organization_id = $1 and conversation_id = $2
             and status in ('awaiting_human', 'awaiting_lead')
        )
       returning id
     ),
     evento as (
       insert into agent_case_events (organization_id, case_id, kind, actor_kind, actor_user_id, body)
       select $1::uuid, n.id, 'opened', 'human', $7::uuid, $4::text from novo n
     )
     select (select count(*) from conversa)::text as conversa,
            (select id from novo) as case_id`,
    [
      input.organizationId,
      input.conversationId,
      TITULO,
      RESUMO,
      BLOQUEIO,
      JSON.stringify({ marcado_por: input.userId }),
      input.userId,
    ],
  );
  const linha = rows[0];
  if (!linha || linha.conversa === "0") return { estado: "conversa_inexistente" };
  if (linha.case_id === null) return { estado: "ja_aguardando" };
  return { estado: "marcada", caseId: linha.case_id };
}

/**
 * Tira a conversa de "aguardando equipe": os casos que esperavam a equipe nesta
 * conversa viram `cancelled`, com o evento de quem tirou. Devolve quantos fechou
 * (0 = não havia o que tirar, e tudo bem: desfazer é idempotente).
 *
 * Só mexe em `awaiting_human`. Um caso `awaiting_lead` (a equipe pediu algo ao
 * cliente e espera a resposta DELE) não é "aguardando a equipe" — fechá-lo aqui
 * soltaria o agente de uma espera que a pessoa pediu.
 */
export async function tirarDeAguardandoEquipe(
  db: Queryable,
  input: { organizationId: string; conversationId: string; userId: string },
): Promise<number> {
  const { rows } = await db.query<{ case_id: string }>(
    `with fechados as (
       update agent_cases
          set status = 'cancelled', closed_at = now(), updated_at = now()
        where organization_id = $1 and conversation_id = $2 and status = 'awaiting_human'
        returning id
     )
     insert into agent_case_events (organization_id, case_id, kind, actor_kind, actor_user_id, body)
     select $1::uuid, f.id, 'cancelled', 'human', $3::uuid, $4::text from fechados f
     returning case_id`,
    [input.organizationId, input.conversationId, input.userId, TEXTO_AO_TIRAR],
  );
  return rows.length;
}
