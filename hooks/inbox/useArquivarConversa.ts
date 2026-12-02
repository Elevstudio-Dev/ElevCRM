"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { apiClient } from "@/lib/api/client";
import type { SituacaoDaDespedida } from "@/lib/inbox/despedida";
import type { Conversation } from "@/lib/types/messaging";

export interface ArquivarArgs {
  conversation_id: string;
  desfecho: "won" | "lost";
  /** Obrigatório no perdido. */
  lost_reason?: string;
  /** Só vale no perdido; ausente = marcada. */
  send_farewell?: boolean;
}

export interface ArquivadoNaTela {
  conversation: Conversation;
  negocios_encerrados: number;
  despedida: SituacaoDaDespedida;
}

/** O botão Arquivar: desfecho (ganho/perdido) + motivo + despedida, numa chamada só. */
export function useArquivarConversa() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async ({ conversation_id, ...corpo }: ArquivarArgs) =>
      apiClient.post<{ data: ArquivadoNaTela }>(`/api/v1/conversations/${conversation_id}/archive`, corpo),
    onError: (err, args) => {
      qc.invalidateQueries({ queryKey: ["conversations"] });
      qc.invalidateQueries({ queryKey: ["conversation", args.conversation_id] });
      showApiError(err);
    },
    onSuccess: (_data, args) => {
      qc.invalidateQueries({ queryKey: ["conversations"] });
      qc.invalidateQueries({ queryKey: ["conversation", args.conversation_id] });
      // O desfecho mexe no funil: o quadro e o cartão do contato precisam recarregar.
      qc.invalidateQueries({ queryKey: ["board"] });
    },
  });
}
