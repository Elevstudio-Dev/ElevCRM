"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { useRealtimeChannel } from "@/hooks/realtime/useRealtimeChannel";
import { apiClient } from "@/lib/api/client";

/**
 * Uma ligação do WhatsApp nesta conversa.
 *
 * `outcome` é o que o WhatsApp conta e nada além: `received` (tocou), `accepted` (atendida em outro aparelho) e
 * `rejected` (recusada ou encerrada). Não há duração nem ligação feita por nós — ver `lib/waha/ligacao.ts`.
 */
export interface ConversationCall {
  id: string;
  is_video: boolean;
  outcome: "received" | "accepted" | "rejected";
  started_at: string;
}

/**
 * As ligações da conversa, para a mesma linha do tempo das mensagens. Poucas linhas por conversa: query simples,
 * sem paginação (o mesmo desenho dos eventos de responsável). O realtime faz a ligação aparecer — e mudar de
 * "tocou" para "atendida" — sem recarregar a tela.
 */
export function useConversationCalls(conversationId: string | null) {
  const qc = useQueryClient();
  const queryKey = ["conversation-calls", conversationId] as const;

  const query = useQuery({
    queryKey,
    enabled: !!conversationId,
    queryFn: async () => {
      try {
        return await apiClient.get<{ data: ConversationCall[] }>(`/api/v1/conversations/${conversationId}/calls`);
      } catch (err) {
        showApiError(err);
        throw err;
      }
    },
    select: (res) => res.data,
  });

  const onChange = useCallback(() => {
    if (conversationId) qc.invalidateQueries({ queryKey: ["conversation-calls", conversationId] });
  }, [qc, conversationId]);

  useRealtimeChannel({
    name: conversationId ? `conversation-calls-${conversationId}` : "conversation-calls-disabled",
    postgresChanges: conversationId
      ? {
          event: "*",
          schema: "public",
          table: "conversation_calls",
          filter: `conversation_id=eq.${conversationId}`,
        }
      : undefined,
    onChange,
    enabled: !!conversationId,
  });

  return query.data ?? [];
}
