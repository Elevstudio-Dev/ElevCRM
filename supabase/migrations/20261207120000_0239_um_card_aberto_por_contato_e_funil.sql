-- ============================================================================
-- 0239 — um card ABERTO por contato e funil.
--
-- Medido na produção (07/12/2026): 7 contatos com DOIS cards abertos no mesmo funil. Três nasceram no mesmo segundo
-- (duas mensagens juntas: as duas perguntaram "já existe card aberto?", as duas ouviram "não", as duas inseriram —
-- pergunta e escrita são dois passos e entre eles não havia nada). Os outros quatro vieram de caminhos que nem
-- perguntavam: o gatilho `fn_crm_lead_close_on_stage` reabre um card ganho/perdido que volta a uma etapa ativa mesmo
-- com outro já aberto do mesmo contato, e a criação manual não olhava os cards do contato.
--
-- ## A regra
--
-- Único em (pipeline_id, contact_id) para card ABERTO com contato. Card ganho/perdido fica de fora (o histórico do
-- mesmo contato pode ter vários, e a pessoa que volta depois de fechar abre uma demanda nova), e card sem contato
-- também. O código reconhece a recusa (23505 citando este índice) em `lib/leads/um-card-aberto.ts`: a criação
-- automática trata "perdi a disputa" como "o card já existe"; a criação manual e o movimento de card respondem 409
-- com uma frase que diz o que fazer.
--
-- ## Se o banco ainda tiver duplicados
--
-- A migration NÃO derruba a atualização: sem a trava a plataforma continua funcionando como antes. Ela avisa e pula
-- a criação do índice; depois de unir os cards duplicados, reaplicá-la (ou rodar a atualização de novo) cria a trava.
-- Em produção os 7 pares já foram unidos antes desta migration (backup tirado antes, histórico dos dois cards
-- preservado no que ficou).
--
-- Aditiva e idempotente; nenhum dado é tocado. Mesmo bloco no baseline.
-- ============================================================================

do $$
declare
  duplicados int;
begin
  select count(*) into duplicados
    from (
      select 1
        from public.crm_leads
       where status = 'open' and contact_id is not null
       group by pipeline_id, contact_id
      having count(*) > 1
    ) t;

  if duplicados > 0 then
    raise warning '0239: % contato(s) com mais de um card aberto no mesmo funil — a trava NÃO foi criada. Una os cards duplicados e reaplique esta migration.', duplicados;
  else
    create unique index if not exists uniq_crm_leads_um_aberto_por_contato_e_funil
      on public.crm_leads (pipeline_id, contact_id)
      where status = 'open' and contact_id is not null;
  end if;
end $$;
