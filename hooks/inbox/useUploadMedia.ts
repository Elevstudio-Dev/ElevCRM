"use client";
import { useMutation } from "@tanstack/react-query";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { ApiError, type ApiErrorBody } from "@/lib/api/types";

export interface UploadedMedia {
  storage_path: string;
  media_mime: string;
  media_size_bytes: number;
  kind: "image" | "video" | "audio" | "document";
}

export function useUploadMedia() {
  return useMutation({
    mutationFn: async (args: { conversationId: string; file: File | Blob; filename?: string }) => {
      const form = new FormData();
      form.append("file", args.file, args.filename ?? (args.file instanceof File ? args.file.name : "audio"));
      let res: Response;
      try {
        res = await fetch(`/api/v1/conversations/${args.conversationId}/media`, {
          method: "POST",
          body: form,
        });
      } catch {
        // Sem rede / servidor fora: a pessoa lê a causa, e não "Erro inesperado".
        throw new ApiError(0, "upload_failed", undefined, "", "Não consegui enviar o arquivo: sem conexão com o servidor. Tente de novo.");
      }
      // Resposta que não é JSON (o proxy devolvendo uma página de erro, por exemplo) também tem que dizer o que houve.
      const json = (await res.json().catch(() => null)) as (Partial<ApiErrorBody> & { data?: UploadedMedia }) | null;
      if (!json) {
        throw new ApiError(
          res.status,
          "upload_failed",
          undefined,
          "",
          `O servidor não respondeu direito ao subir o arquivo (código ${res.status}). Tente de novo; se repetir, avise o suporte.`,
        );
      }
      if (!res.ok || !json.data) {
        const e = json.error;
        throw new ApiError(res.status, e?.code ?? "upload_failed", e?.details, e?.request_id ?? "", e?.message);
      }
      return json.data;
    },
    onError: (err) => showApiError(err),
  });
}
