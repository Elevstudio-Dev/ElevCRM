-- 0235 — quem veio de anúncio ganha a tag "anúncio", inclusive quem já chegou.
--
-- Pedido do dono (01/12/2026): "todos os leads que vierem de anúncios tenham
-- tag de anúncios, inclusive os que já chegaram antes". Até aqui só o CARTÃO do
-- funil nascia com "Meta_ads"/"Google_ads" (`lib/leads/nascimento-do-lead.ts`);
-- o CONTATO, que é onde a tag serve para filtrar e montar público de campanha,
-- não ganhava nada.
--
-- 1. `fn_estampar_atribuicao_de_anuncio` (0164) passa a pôr a tag no contato no
--    MESMO update do carimbo de primeiro toque, e nos cartões ABERTOS desse
--    contato (o que nasceu antes do carimbo — importação de histórico, cartão
--    aberto à mão). Cartão ganho/perdido fica como está: a negociação acabou
--    antes de a pessoa clicar no anúncio. Mesma assinatura e retorno, então
--    `create or replace` basta e os grants da 0164 continuam valendo.
--
-- 2. A passada nos que já chegaram. O baseline é reaplicado a cada `update.sh`,
--    então a passada roda de novo a cada atualização. Para que tirar a tag à mão
--    não seja desfeito na próxima atualização, cada linha tocada recebe a marca
--    `source_metadata.tag_anuncio_em`, e a passada só olha quem não tem a marca.
--    A função do item 1 grava a mesma marca.
--
-- Não toca em `conversations.tags` (vocabulário canônico da IA) nem tira o
-- "Meta_ads" dos cartões. Vigiada por `tests/invariants/tag-de-anuncio.test.ts`.

create or replace function public.fn_estampar_atribuicao_de_anuncio(
  p_contact uuid,
  p_platform text,
  p_metadata jsonb
) returns void
  language plpgsql
  security definer
  set search_path to 'public'
as $$
declare
  v_marca jsonb := jsonb_build_object('tag_anuncio_em', now());
begin
  update public.contacts
  set
    source = p_platform,
    source_metadata = source_metadata || p_metadata || v_marca,
    tags = case when 'anúncio' = any(tags) then tags else array_append(tags, 'anúncio') end,
    updated_at = now()
  where id = p_contact
    -- Primeiro toque: se já tem `ad_platform`, este UPDATE casa zero linhas.
    and source_metadata->>'ad_platform' is null;

  if found then
    update public.crm_leads
    set
      tags = array_append(tags, 'anúncio'),
      source_metadata = source_metadata || v_marca
    where contact_id = p_contact
      and status = 'open'
      and not ('anúncio' = any(tags));
  end if;
end;
$$;

comment on function public.fn_estampar_atribuicao_de_anuncio(uuid, text, jsonb) is
  'Grava de qual anúncio (Meta Ads / Google Ads) um contato veio — só na primeira vez — e põe a tag "anúncio" no contato e nos cartões abertos dele (0235). `source_metadata = source_metadata || p_metadata` faz merge, nunca sobrescreve o que fn_upsert_wa_contact já gravou (waha_lid, waha_chat_id, notify_name). A guarda `source_metadata->>''ad_platform'' is null` é o primeiro-toque: clicar em outro anúncio meses depois não reescreve de onde a pessoa veio nem devolve a tag que a equipe tirou. security definer + revoke de anon/authenticated: só o backend (admin client no ingest de canal) chama isto.';

-- A passada nos que já chegaram (idempotente pela marca `tag_anuncio_em`).
update public.contacts c
set
  tags = case when 'anúncio' = any(c.tags) then c.tags else array_append(c.tags, 'anúncio') end,
  source_metadata = c.source_metadata || jsonb_build_object('tag_anuncio_em', now())
where (c.source in ('meta_ads', 'google_ads') or c.source_metadata ? 'ad_platform')
  and not (c.source_metadata ? 'tag_anuncio_em');

update public.crm_leads l
set
  tags = case when 'anúncio' = any(l.tags) then l.tags else array_append(l.tags, 'anúncio') end,
  source_metadata = l.source_metadata || jsonb_build_object('tag_anuncio_em', now())
where not (l.source_metadata ? 'tag_anuncio_em')
  and (
    l.source in ('meta_ads', 'google_ads')
    or (
      l.status = 'open'
      and exists (
        select 1 from public.contacts c
        where c.id = l.contact_id
          and (c.source in ('meta_ads', 'google_ads') or c.source_metadata ? 'ad_platform')
      )
    )
  );

notify pgrst, 'reload schema';
