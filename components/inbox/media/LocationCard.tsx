"use client";

import { useT } from "@/hooks/i18n/useT";
import { coordenadasEmTexto, linkDoMapa, type LocalizacaoDaMensagem } from "@/lib/inbox/localizacao";
import { MapPin } from "@/lib/ui/icons";

interface Props {
  localizacao: LocalizacaoDaMensagem;
}

/**
 * A localização na bolha: o nome do lugar, o endereço e as coordenadas, com um link para abrir no mapa.
 *
 * É um CARTÃO e não um mapa embutido, de propósito: um mapa dentro da bolha pediria a um serviço de
 * terceiros a imagem do lugar de cada cliente, a cada abertura da conversa. O link só sai quando alguém
 * clica — e abre em outra aba, sem passar o endereço da página do CRM (`noreferrer`).
 *
 * Nome e endereço vêm do WhatsApp do cliente: entram como TEXTO, nunca como HTML.
 */
export function LocationCard({ localizacao }: Props) {
  const t = useT();
  const { latitude, longitude, name, address, live } = localizacao;
  const titulo = name ?? (live ? t("Localização em tempo real") : t("Localização"));
  return (
    <a
      href={linkDoMapa(latitude, longitude)}
      target="_blank"
      rel="noopener noreferrer"
      data-testid="cartao-de-localizacao"
      aria-label={`${t("Abrir no mapa")}: ${titulo}`}
      className="flex min-w-[200px] items-start gap-2 rounded-lg border border-current/20 bg-background/10 px-3 py-2 text-left no-underline hover:bg-background/20 focus-visible:outline focus-visible:outline-2"
    >
      <MapPin size={20} weight="fill" aria-hidden className="mt-0.5 shrink-0" />
      <span className="min-w-0">
        <span className="block break-words text-sm font-medium leading-snug">{titulo}</span>
        {address && <span className="block break-words text-xs leading-snug opacity-80">{address}</span>}
        <span className="block text-xs tabular-nums opacity-70">{coordenadasEmTexto(latitude, longitude)}</span>
        <span className="mt-0.5 block text-xs font-medium underline">{t("Abrir no mapa")}</span>
      </span>
    </a>
  );
}
