"use client";

import { format } from "date-fns";

import { useLocaleDeData } from "@/hooks/i18n/useLocaleDeData";
import { useT } from "@/hooks/i18n/useT";
import type { ConversationCall } from "@/hooks/inbox/useConversationCalls";
import { PhoneDisconnect, PhoneIncoming, VideoCamera } from "@/lib/ui/icons";

interface Props {
  ligacao: ConversationCall;
}

/**
 * "O cliente ligou" — a linha do sistema no meio do thread, do mesmo peso do aviso de responsável (centrada,
 * pequena, cinza): é um fato que se reconhece de relance, não texto a ler.
 *
 * O que ela AFIRMA é só o que o WhatsApp informa: tocou; foi atendida em outro aparelho; terminou sem ser
 * atendida OU foi encerrada (o WhatsApp usa o mesmo aviso para as duas). Duração e "perdida" não existem no
 * canal, e inventá-las faria a equipe cobrar retorno de uma ligação que, na verdade, foi atendida.
 */
export function LigacaoNaConversa({ ligacao }: Props) {
  const localeDaData = useLocaleDeData();
  const t = useT();
  const hora = format(new Date(ligacao.started_at), "HH:mm", { locale: localeDaData });

  const tipo = ligacao.is_video ? t("Ligação de vídeo do cliente") : t("Ligação de voz do cliente");
  const estado =
    ligacao.outcome === "accepted"
      ? t("atendida em outro aparelho")
      : ligacao.outcome === "rejected"
        ? t("não atendida ou encerrada")
        : null;
  const Icone = ligacao.is_video ? VideoCamera : ligacao.outcome === "rejected" ? PhoneDisconnect : PhoneIncoming;

  return (
    <div className="flex w-full justify-center px-4 py-1">
      <div
        className="flex max-w-[85%] items-center gap-1.5 rounded-full bg-black/[0.06] px-3 py-1 text-[11px] text-muted-foreground dark:bg-white/[0.08]"
        data-testid="ligacao-na-conversa"
        data-outcome={ligacao.outcome}
      >
        <Icone size={13} aria-hidden />
        <span className="truncate">{estado ? `${tipo} · ${estado}` : tipo}</span>
        <span aria-hidden>·</span>
        <span className="tabular-nums opacity-80">{hora}</span>
      </div>
    </div>
  );
}
