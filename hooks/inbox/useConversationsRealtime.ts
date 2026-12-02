"use client";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { useRealtimeChannel } from "@/hooks/realtime/useRealtimeChannel";
import { useRefetchDeSeguranca } from "@/hooks/realtime/useRefetchDeSeguranca";
import { apiClient } from "@/lib/api/client";
import { showApiError } from "@/components/feedback/ApiErrorToast";
import type { Conversation } from "@/lib/types/messaging";
import type { ComandoDoBanco } from "@/lib/inbox/comando-da-conversa";

export interface ContactSummary {
  id: string;
  display_name: string | null;
  name: string | null;
  phone_number: string | null;
  tags: string[];
  is_blocked: boolean;
  is_anonymized: boolean;
  /** Caminho da foto no bucket privado. A tela nunca usa este valor como src —
   *  só para saber SE existe foto; a imagem vem de /api/v1/contacts/{id}/avatar,
   *  que assina a URL. Opcional: conversas em cache de antes do campo existir. */
  avatar_storage_path?: string | null;
  /**
   * A trava irrevogável pelo agente: ligada, NENHUM envio automático sai (o
   * guard de before-send lê esta coluna). É o sinal mais honesto de "a pessoa
   * está no comando desta conversa" — e o que decide se o botão de devolver o
   * atendimento aparece. Opcional: conversas em cache de antes do campo existir.
   */
  force_human?: boolean | null;
  fora_do_funil_em?: string | null;
  fora_do_funil_tipo_id?: string | null;
  /** De onde o contato veio (meta_ads, qr_code, whatsapp…). Só a etiqueta: o detalhe do anúncio vem do painel. */
  source?: string | null;
}

/**
 * O número POR ONDE a conversa entrou.
 *
 * Não é o número do cliente — é o da empresa. Com um canal só a distinção não
 * existe; com dois, saber por qual linha a pessoa escreveu é o que decide o tom
 * da resposta e qual número ela vai ver respondendo.
 */
export interface ChannelSummary {
  phone_number: string | null;
  display_name: string | null;
  /**
   * Quem impõe a regra deste número. A tela NÃO interpreta este valor — ela o
   * entrega a `estadoDaJanela` (lib/channels), que decide se há relógio a
   * mostrar. Ler o campo não é nomear o provider; o `if (provider === ...)` é
   * que a doutrina proíbe, e ele mora atrás do seam.
   */
  provider: string | null;
}

export type ConversationWithContact = Conversation & {
  contacts?: ContactSummary | null;
  channel_sessions?: ChannelSummary | null;
  /**
   * O nome de quem atende, resolvido no servidor.
   *
   * Opcional e nulável, e as duas coisas significam algo diferente: ausente é
   * resposta em cache de antes deste campo existir; `null` é um estado DECLARADO
   * — self-host sem service role, ou lookup que falhou (ver
   * `lib/users/nome-do-atendente.ts`). Nenhum dos dois quer dizer "sem
   * responsável": o dono é o `assigned_to_user_id`, o nome é a cortesia.
   */
  assigned_to_user_name?: string | null;
};

/** O vocabulário de LEITURA (7), que inclui os dois estados que só o motor escreve. */
export type StatusDeConversa =
  | "open"
  | "pending"
  | "resolved"
  | "claimed"
  | "ai_handling"
  | "closed"
  | "archived";

export interface ConversationsFilters {
  /** Um status ou vários — a aba Fila precisa de dois (open + pending). */
  status?: StatusDeConversa | readonly StatusDeConversa[];
  /** Esconde fechadas/arquivadas — ver `exclude_finished` no schema da rota. */
  exclude_finished?: boolean;
  /** Aba "Aguardando equipe": só conversas com caso esperando a equipe. */
  aguardando_equipe?: boolean;
  assigned_to?: "me" | "unassigned" | string;
  /**
   * QUEM MANDA na conversa — o filtro que as abas Fila e Automático passaram a
   * usar (migration 0203). Pergunta diferente de `status`: aquele é ciclo de
   * vida, este é quem responde a próxima mensagem do cliente.
   */
  comando?: readonly ComandoDoBanco[];
  search?: string;
  channel_session_id?: string;
  tag?: string;
  /**
   * `true` = so grupos; `false` = so conversas de pessoa; ausente = tudo.
   * A visao Grupos manda `true`, todas as outras mandam `false` (decisao do
   * dono: grupo nao se mistura com cliente esperando resposta).
   */
  is_group?: boolean;
  /** Um setor (uuid) ou `"sem"` (sem setor). Ausente = todas. */
  sector_id?: string;
}

export interface ListResponse {
  data: ConversationWithContact[];
  meta?: { cursor?: string | null; has_more?: boolean };
}

/**
 * O que caracteriza o estado da lista na tela, para o refetch de segurança comparar antes e depois.
 *
 * É a contagem de conversas, o maior `last_message_at` e — desde que a linha ganhou os tiques
 * (migration 0219) — o STATUS da última mensagem de cada conversa. Sem o último, um ack perdido pelo
 * canal (✓ virou ✓✓ azul no servidor) não mudava a assinatura: o refetch curava a tela, mas o
 * detector não via a perda, e o tique atrasado ficava sem aviso nenhum. `updated_at` não serviria:
 * ele muda por qualquer motivo, e o que se quer é ser sensível ao que a LINHA mostra.
 */
export function assinaturaDaLista(d: { pages: ListResponse[] } | undefined): string {
  const conversas = d?.pages.flatMap((p) => p.data) ?? [];
  let maior = "";
  for (const c of conversas) {
    const t = c.last_message_at ?? "";
    if (t > maior) maior = t;
  }
  const tiques = conversas.map((c) => c.last_message_status ?? "-").join(",");
  return `${conversas.length}:${maior}:${tiques}`;
}

/**
 * A lista de conversas SEM o canal em tempo real — só a consulta.
 *
 * Existe para a Fila em blocos (`FilaEmBlocos`): ela mostra três listas ao mesmo tempo, e abrir um
 * canal por lista seria três assinaturas do mesmo `inbox-<org>`. O canal que `useConversationsRealtime`
 * abre invalida TUDO sob `["conversations"]`, então as consultas dos outros blocos, que têm a mesma
 * chave-raiz, são atualizadas por ele — não precisam de canal próprio. `enabled` liga só quando o
 * bloco está na tela.
 */
export function useListaDeConversas(filters: ConversationsFilters, enabled = true) {
  const queryKey = ["conversations", filters] as const;

  const query = useInfiniteQuery({
    enabled,
    queryKey,
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) => {
      const qs = new URLSearchParams();
      // Lista vira `open,pending`; valor único continua saindo como antes.
      if (filters.status) {
        const lista: readonly StatusDeConversa[] =
          typeof filters.status === "string" ? [filters.status] : filters.status;
        qs.set("status", lista.join(","));
      }
      // O `qs.set` é metade do trabalho, e é a metade que o typecheck NÃO pega:
      // com o campo no tipo e sem esta linha, a aba Fila pediria filtro nenhum e
      // mostraria a lista inteira — parecendo funcionar.
      if (filters.comando && filters.comando.length > 0) {
        qs.set("comando", filters.comando.join(","));
      }
      if (filters.exclude_finished) qs.set("exclude_finished", "true");
      if (filters.aguardando_equipe) qs.set("aguardando_equipe", "true");
      if (filters.assigned_to) qs.set("assigned_to", filters.assigned_to);
      if (filters.search) qs.set("search", filters.search);
      if (filters.channel_session_id) qs.set("channel_session_id", filters.channel_session_id);
      if (filters.tag) qs.set("tag", filters.tag);
      // `!== undefined`, nao truthiness: `false` e o valor que quase toda visao
      // manda, e um `if (filters.is_group)` o engoliria em silencio — a lista
      // voltaria com os grupos no meio da Fila e nada apontaria para aqui.
      if (filters.is_group !== undefined) qs.set("is_group", String(filters.is_group));
      if (filters.sector_id) qs.set("sector_id", filters.sector_id);
      if (pageParam) qs.set("cursor", pageParam);
      qs.set("limit", "50");
      try {
        return await apiClient.get<ListResponse>(`/api/v1/conversations?${qs.toString()}`);
      } catch (err) {
        showApiError(err);
        throw err;
      }
    },
    getNextPageParam: (last) =>
      last.meta?.has_more && last.meta.cursor ? last.meta.cursor : undefined,
    // Mesma razão do hilo de mensagens: o inbox é a tela em que a informação
    // chega de fora enquanto ninguém olha, e voltar para a aba é quando a
    // defasagem aparece. Segunda rede — a primeira é o Realtime.
    refetchOnWindowFocus: true,
  });

  return { query, queryKey };
}

export function useConversationsRealtime(
  filters: ConversationsFilters,
  orgId: string | null,
) {
  const qc = useQueryClient();
  const { query, queryKey } = useListaDeConversas(filters);

  const onChange = useCallback(() => {
    qc.invalidateQueries({ queryKey: ["conversations"] });
  }, [qc]);

  // G4-01 (visibility_mode): a subscription postgres_changes HERDA a RLS de
  // SELECT de `conversations` — o Supabase Realtime avalia as policies do usuário
  // autenticado antes de entregar cada change (docs: "Realtime respects RLS
  // policies"; requer a tabela na publication `supabase_realtime` + REPLICA
  // IDENTITY, já configurados na migration 0025). Como a policy `conversations_select`
  // (migration 0035) agora aplica fn_can_view_conversation(role + visibility_mode +
  // assigned_to), um agent NÃO recebe changes de conversa fora do seu escopo, mesmo
  // com o filtro amplo `organization_id=eq.<org>` abaixo. Prova do filtro em
  // tests/invariants/gov-5-visibility-scope.test.ts (SELECT sob role agent = 0 rows
  // para conversa de outro atendente — o mesmo SELECT que o Realtime executa).
  const { status: realtimeStatus, ultimaEntrega } = useRealtimeChannel({
    name: orgId ? `inbox-${orgId}` : "inbox-disabled",
    postgresChanges: orgId
      ? {
          event: "*",
          schema: "public",
          table: "conversations",
          filter: `organization_id=eq.${orgId}`,
        }
      : undefined,
    onChange,
    enabled: !!orgId,
  });

  /**
   * A REDE DE SEGURANÇA — o inbox era a única tela viva que não tinha.
   *
   * O board e a linha do tempo do lead já a usavam; a lista de conversas só
   * tinha `refetchOnWindowFocus`, que exige a pessoa TROCAR DE ABA para
   * ressincronizar. Só que o inbox é a tela em que se fica parado olhando: com
   * o canal morto e a aba em foco, ela ficava congelada indefinidamente num
   * passado que parece presente — e o único conserto era o F5, que foi
   * exatamente o sintoma relatado.
   *
   * A assinatura é a contagem de conversas mais o maior `last_message_at`: é
   * sensível a tudo que o canal deveria ter trazido (conversa nova, mensagem
   * nova numa existente) e barata de calcular. `updated_at` não serviria
   * sozinho — o que muda a ordem da lista é a última mensagem.
   */
  const seguranca = useRefetchDeSeguranca<{ pages: ListResponse[] }>({
    queryKey,
    assinatura: assinaturaDaLista,
    ultimaEntrega,
    enabled: !!orgId,
  });

  return { ...query, realtimeStatus, seguranca };
}
