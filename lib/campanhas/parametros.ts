/**
 * O que uma campanha guarda (em `followup_flow_pointers.trigger_config.params`)
 * e o corpo do pedido de criação.
 */
import { z } from "zod";

import { ritmoDaCampanhaSchema } from "./horarios";

/** Estados de `channel_sessions.status` em que o número não envia nada (tela e servidor). */
export const STATUS_DE_CANAL_PARADO: ReadonlySet<string> = new Set(["STOPPED", "FAILED"]);

export const ESTADOS_DA_CAMPANHA = ["enviando", "pausada", "cancelada"] as const;
export type EstadoDaCampanha = (typeof ESTADOS_DA_CAMPANHA)[number];

const etiquetasSchema = z.array(z.string().trim().min(1).max(60)).min(1).max(10);

/** A arte da campanha, já guardada pela rota de upload em `{org}/campanhas/…`. */
export const imagemDaCampanhaSchema = z.strictObject({
  storage_path: z.string().min(1).max(300),
  mime: z.string().regex(/^image\/(jpeg|png)$/),
});
export type ImagemDaCampanha = z.infer<typeof imagemDaCampanhaSchema>;

/** Formatos que a tela aceita no upload (webp vira jpg no servidor). */
export const MIMES_DE_IMAGEM_ACEITOS = ["image/jpeg", "image/png", "image/webp"] as const;
/** O WhatsApp recusa imagem acima de 5 MB. */
export const MAX_BYTES_DA_IMAGEM = 5 * 1024 * 1024;

export const campanhaParamsSchema = z.strictObject({
  etiquetas: etiquetasSchema,
  canal_id: z.string().uuid(),
  objetivo: z.string().trim().min(10).max(800),
  ritmo: ritmoDaCampanhaSchema,
  estado: z.enum(ESTADOS_DA_CAMPANHA),
  imagem: imagemDaCampanhaSchema.optional(),
});
export type CampanhaParams = z.infer<typeof campanhaParamsSchema>;

export const previaDaCampanhaSchema = z.strictObject({
  etiquetas: etiquetasSchema,
  ritmo: ritmoDaCampanhaSchema.optional(),
  canal_id: z.string().uuid().optional(),
});

export const criarCampanhaSchema = z.strictObject({
  nome: z.string().trim().min(1).max(60),
  etiquetas: etiquetasSchema,
  canal_id: z.string().uuid(),
  objetivo: z.string().trim().min(10).max(800),
  ritmo: ritmoDaCampanhaSchema,
  imagem: imagemDaCampanhaSchema.optional(),
});
export type CriarCampanha = z.infer<typeof criarCampanhaSchema>;
