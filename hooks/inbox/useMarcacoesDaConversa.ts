"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { apiClient } from "@/lib/api/client";

interface Args {
  conversation_id: string;
}

/**
 * As marcações à mão que a atendente faz numa conversa: "não lida" (e "lida", o contrário) e
 * "aguardando equipe" (e tirar dele).
 *
 * Mora num arquivo só porque as duas são consumidas JUNTAS — pelo menu de clique direito da lista e
 * pelo "Opções" do cabeçalho — e as duas terminam do mesmo jeito: a lista e a conversa leem de novo.
 * O canal em tempo real também avisaria (a conversa mudou), mas ele pode atrasar ou cair; ler de novo
 * na volta da resposta é o que faz o clique "pegar" na hora.
 */
export function useMarcacoesDaConversa() {
  const qc = useQueryClient();

  const reler = (conversationId: string) => {
    qc.invalidateQueries({ queryKey: ["conversations"] });
    qc.invalidateQueries({ queryKey: ["conversation", conversationId] });
  };

  const marcarNaoLida = useMutation({
    mutationFn: async (args: Args) =>
      apiClient.post<{ data: { unread_count_for_assignee: number } }>(
        `/api/v1/conversations/${args.conversation_id}/mark-unread`,
        {},
      ),
    onError: showApiError,
    onSuccess: (_data, args) => reler(args.conversation_id),
  });

  // O contrário, para o mesmo item do menu virar "Marcar como lida" quando a bolinha está acesa. O
  // endpoint é o mesmo que `useMarkAsRead` chama sozinho ao abrir a conversa.
  const marcarLida = useMutation({
    mutationFn: async (args: Args) =>
      apiClient.post<{ data: unknown }>(`/api/v1/conversations/${args.conversation_id}/mark-read`, {}),
    onError: showApiError,
    onSuccess: (_data, args) => reler(args.conversation_id),
  });

  const marcarAguardandoEquipe = useMutation({
    mutationFn: async (args: Args) =>
      apiClient.post<{ data: { estado: "marcada" | "ja_aguardando" } }>(
        `/api/v1/conversations/${args.conversation_id}/awaiting-team`,
        {},
      ),
    onError: showApiError,
    onSuccess: (_data, args) => reler(args.conversation_id),
  });

  const tirarDeAguardandoEquipe = useMutation({
    mutationFn: async (args: Args) =>
      apiClient.delete<{ data: { fechados: number } }>(
        `/api/v1/conversations/${args.conversation_id}/awaiting-team`,
      ),
    onError: showApiError,
    onSuccess: (_data, args) => reler(args.conversation_id),
  });

  return { marcarNaoLida, marcarLida, marcarAguardandoEquipe, tirarDeAguardandoEquipe };
}
