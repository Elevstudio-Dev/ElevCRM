-- 0237 — a conversa arquivada REABRE quando o cliente escreve de novo.
--
-- Pedido do dono (02/12/2026): ao marcar o cliente como perdido a conversa é arquivada, e "só é
-- reaberta caso o cliente mande mensagem novamente".
--
-- Medido antes de escrever: NADA reabria. `fn_upsert_wa_conversation` reaproveita a linha com
-- `on conflict do update set updated_at = now()` (não toca o status), `fn_mark_conversation_message`
-- só mexe em contadores e a ingestão não escreve status. Uma conversa arquivada continuava
-- arquivada para sempre, com o cliente escrevendo nela: a mensagem entrava, o contador de não
-- lidas subia, e a aba "Arquivadas" era o único lugar onde ela aparecia. Na VPS havia 8
-- arquivadas e nenhuma recebeu mensagem depois — o defeito nunca tinha sido exercido.
--
-- ## Por que TRIGGER na mensagem, e não na função de carimbo
--
-- Entrada de mensagem tem mais de um caminho (WAHA, Meta, rota de mensagens, seeds). Um trigger
-- AFTER INSERT em `messages` cobre todos de uma vez e não depende de alguém lembrar — é o mesmo
-- desenho de `trg_demanda_abre_no_inbound` (0138), que já abre a DEMANDA nesta mesma hora. Sem
-- este, a demanda reabria e a conversa ficava arquivada: duas verdades.
--
-- ## O que ele deliberadamente NÃO faz
--
--   * Só INBOUND. Mensagem que a equipe manda (inclusive a despedida do arquivamento) não reabre.
--   * Só conversa 1:1. Grupo arquivado fica arquivado: grupo escreve o tempo todo e reabrir a cada
--     mensagem desfaria uma decisão da equipe sem que ninguém tenha "voltado".
--   * Só mensagem FRESCA (sent_at nos últimos 15 minutos). A importação de histórico insere
--     inbound antigo; sem esta guarda, importar o passado reabriria conversa que a equipe
--     arquivou de propósito.
--   * Não solta o dono, não mexe em `force_human` nem em silêncio do automático. Quem arquivou já
--     soltou o silêncio do episódio (rota de arquivar); a trava de escalação, essa fica.
--
-- Idempotente: `create or replace` + `drop trigger if exists`.

create or replace function public.fn_conversa_reabre_no_inbound()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.direction <> 'inbound' then
    return new;
  end if;

  if new.sent_at is not null and new.sent_at < now() - interval '15 minutes' then
    return new;
  end if;

  update public.conversations c
     set status = 'open',
         status_changed_at = now()
   where c.id = new.conversation_id
     and c.status in ('closed', 'archived')
     and c.is_group = false;

  return new;
end;
$$;

revoke all     on function public.fn_conversa_reabre_no_inbound() from public;
revoke execute on function public.fn_conversa_reabre_no_inbound() from anon, authenticated;

drop trigger if exists trg_conversa_reabre_no_inbound on public.messages;
create trigger trg_conversa_reabre_no_inbound
  after insert on public.messages
  for each row
  when (new.direction = 'inbound')
  execute function public.fn_conversa_reabre_no_inbound();

notify pgrst, 'reload schema';
