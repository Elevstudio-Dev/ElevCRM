import type { CANONICAL_LOST_REASONS } from "@/lib/schemas/leads";

/**
 * Como cada motivo de perda aparece para a equipe.
 *
 * Vive aqui (e não dentro do diálogo do funil) porque o botão Arquivar do inbox pergunta o MESMO
 * motivo quando o cliente é marcado como perdido. Duas listas escritas à mão acabariam divergindo:
 * o mesmo motivo com dois rótulos nos relatórios.
 */
export const ROTULO_DO_MOTIVO_DE_PERDA: Record<(typeof CANONICAL_LOST_REASONS)[number], string> = {
  requested_by_customer: "Cliente solicitou cancelamento",
  price: "Preço",
  no_response: "Sem resposta do cliente",
  product_unavailable: "Produto indisponível",
  cancelled_by_store: "Cancelado pela loja",
  cancelled_by_customer: "Cancelado pelo cliente",
  payment_failed: "Falha no pagamento",
  other: "Outro motivo",
};

/** Limite do texto livre do motivo (o mesmo da rota: `lost_reason` aceita até 500). */
export const TAMANHO_MAXIMO_DO_MOTIVO = 500;
