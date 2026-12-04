-- ============================================================================
-- 0238 — as ligações do WhatsApp aparecem na conversa.
--
-- Pedido do dono (03/12/2026): "ver as ligações que foram feitas na conversa". O cliente liga pelo WhatsApp, a
-- ligação toca no celular da clínica, e hoje o CRM não sabe de nada: a conversa mostra só texto. Quem abre o
-- atendimento depois não vê que o cliente tentou ligar às 14h e ninguém atendeu.
--
-- ## O que o WhatsApp (WAHA) conta, e o que NÃO conta
--
--   * `call.received` — tocou uma ligação (voz ou vídeo, de contato ou de grupo).
--   * `call.accepted` — foi atendida (em OUTRO aparelho da conta).
--   * `call.rejected` — recusada OU encerrada ("rejected or terminated").
--
-- Não há evento de ligação FEITA por nós, nem duração, nem "perdida". Por isso a tabela guarda o que se sabe,
-- com o mesmo vocabulário curto do WAHA, e a tela fala só o que dá para afirmar: "o cliente ligou", "foi atendida
-- em outro aparelho", "terminou sem ser atendida ou foi encerrada". `rejected` nunca rebaixa `accepted`: ligação
-- atendida também termina com `call.rejected`, e a ordem dos webhooks não é garantida.
--
-- ## Por que tabela própria, e não uma mensagem
--
-- `messages.type` não tem "ligação", e a mensagem carrega coisas que ligação não tem (status de envio, ack,
-- direção só inbound/outbound, resposta citável, encaminhar). Misturar faria cada regra de mensagem ter que
-- se defender de uma linha que não é mensagem. A tela já mescla linhas de outras fontes (notas, trocas de
-- responsável) na mesma linha do tempo; ligação entra do mesmo jeito.
--
-- ## Segurança
--
-- Só o backend grava (service role, a partir do webhook assinado). Quem lê é quem enxerga a conversa: o `exists`
-- sobre `conversations` HERDA a regra de visibilidade dela (molde de `messages_select` e `cae_select`), e o filtro
-- de organização fica junto porque responde outra pergunta (a linha é do seu tenant?). Sem policy de
-- INSERT/UPDATE/DELETE para `authenticated`; `anon` sem nada. O número de telefone NÃO é copiado para cá: o
-- vínculo é com o contato/conversa, que já têm as regras de LGPD (anonimizar o contato apaga em cascata).
--
-- Aditiva e idempotente; nenhum dado é tocado.
-- ============================================================================

create table if not exists public.conversation_calls (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  contact_id uuid not null references public.contacts(id) on delete cascade,
  channel_session_id uuid references public.channel_sessions(id) on delete set null,
  -- O id da ligação no WhatsApp: o mesmo `call.received` reentregue não vira duas linhas.
  external_id text not null,
  is_video boolean not null default false,
  is_group boolean not null default false,
  -- received = tocou; accepted = atendida em outro aparelho; rejected = recusada ou encerrada.
  outcome text not null default 'received',
  -- Quando a ligação começou (o `timestamp` do evento), não quando o CRM soube.
  started_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint conversation_calls_outcome_check check (outcome in ('received', 'accepted', 'rejected')),
  constraint conversation_calls_external_id_check check (length(btrim(external_id)) between 1 and 200)
);

create unique index if not exists conversation_calls_external_key
  on public.conversation_calls (organization_id, external_id);
create index if not exists conversation_calls_conversation_idx
  on public.conversation_calls (conversation_id, started_at desc);

drop trigger if exists trg_conversation_calls_updated_at on public.conversation_calls;
create trigger trg_conversation_calls_updated_at before update on public.conversation_calls
  for each row execute function public.fn_set_updated_at();

alter table public.conversation_calls enable row level security;

drop policy if exists conversation_calls_select on public.conversation_calls;
create policy conversation_calls_select on public.conversation_calls
  for select to authenticated using (
    public.fn_is_platform_admin()
    or (
      organization_id in (select public.fn_user_org_ids())
      and exists (
        select 1
          from public.conversations c
         where c.id = conversation_calls.conversation_id
      )
    )
  );
-- Sem policy de INSERT/UPDATE/DELETE: quem grava é o webhook (service role).

revoke all on public.conversation_calls from anon;

-- A tela abre a conversa e precisa ver a ligação chegar sem recarregar: a tabela entra na publicação do realtime
-- (a policy acima é `to authenticated`, como pede a varredura da 0209).
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = 'conversation_calls'
     ) then
    alter publication supabase_realtime add table public.conversation_calls;
  end if;
end
$$;

notify pgrst, 'reload schema';
