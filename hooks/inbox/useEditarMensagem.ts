"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { apiClient } from "@/lib/api/client";
import type { Message } from "@/lib/types/messaging";

export interface EditarArgs {
  message_id: string;
  conversation_id: string;
  body: string;
}

/**
 * Corrige o texto de uma mensagem que a equipe já enviou (`PATCH /api/v1/messages/[id]`).
 *
 * Só recarrega a conversa DEPOIS que o servidor confirmou: a bolha não muda antes de o WhatsApp aceitar a edição,
 * porque "editada" sobre algo que o cliente não recebeu é pior que esperar um instante. Em erro, a mensagem do
 * servidor (janela fechada, WhatsApp fora do ar…) vai para o aviso e a bolha continua como estava.
 */
export function useEditarMensagem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ message_id, body }: EditarArgs) =>
      apiClient.patch<{ data: Message }>(`/api/v1/messages/${message_id}`, { body }),
    onError: (err) => showApiError(err),
    onSuccess: (_data, args) => {
      qc.invalidateQueries({ queryKey: ["messages", args.conversation_id] });
      qc.invalidateQueries({ queryKey: ["conversations"] });
    },
  });
}
