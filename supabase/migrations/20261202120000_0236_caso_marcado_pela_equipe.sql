-- 0236 — o caso que uma PESSOA da equipe abre: "marcar como aguardando equipe".
--
-- Pedido do dono (02/12/2026): a atendente precisa poder marcar uma conversa como
-- "aguardando a resposta da equipe" à mão — o selo roxo e o bloco do topo da Fila
-- só existiam quando a IA abria o caso (`open_human_case`).
--
-- O caso (`agent_cases`) JÁ é a fonte da verdade do "aguardando equipe"
-- (`lib/inbox/aguardando-equipe.ts`): o selo, a aba, o bloco da Fila e o "a
-- resposta de uma pessoa fecha o caso" leem dele. Marcar à mão, portanto, é abrir
-- um caso — não criar uma coluna nova na conversa, que seria um segundo lugar para
-- ficar fora de sincronia. Só faltava dizer QUEM abriu: `source` ganha `'manual'`.
--
-- Aditiva: amplia o vocabulário de um CHECK, nenhuma linha é tocada. As linhas que
-- existem têm 'agent' ou 'guardrail_autofallback', que continuam valendo. O mesmo
-- bloco está no baseline (reaplicado a cada `update.sh`), e a constraint aparece UMA
-- vez lá — ver `tests/unit/baseline-constraint-reconstruida.test.ts`.
--
-- Vigiada por `tests/invariants/caso-marcado-pela-equipe.test.ts`.

alter table public.agent_cases drop constraint if exists agent_cases_source_check;
alter table public.agent_cases
  add constraint agent_cases_source_check
  check (source in ('agent', 'guardrail_autofallback', 'manual'));

notify pgrst, 'reload schema';
