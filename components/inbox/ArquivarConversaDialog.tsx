"use client";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useArquivarConversa, type ArquivadoNaTela } from "@/hooks/inbox/useArquivarConversa";
import { useT } from "@/hooks/i18n/useT";
import {
  ROTULO_DO_MOTIVO_DE_NAO_DESPEDIR,
  TEXTO_DE_DESPEDIDA,
} from "@/lib/inbox/despedida";
import { ROTULO_DO_MOTIVO_DE_PERDA, TAMANHO_MAXIMO_DO_MOTIVO } from "@/lib/leads/motivos-de-perda";
import { CANONICAL_LOST_REASONS } from "@/lib/schemas/leads";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  conversationId: string;
  /** Grupo não recebe despedida: a caixa nem aparece. */
  isGroup: boolean;
}

type Desfecho = "won" | "lost";

/**
 * O que a pessoa lê depois de arquivar. A despedida é a única parte que fala com o cliente sem
 * ninguém digitar, então o resultado dela NUNCA fica implícito: saiu, foi dispensada (e por quê),
 * ou falhou (a conversa ficou arquivada do mesmo jeito).
 */
export function mensagemDoArquivamento(r: ArquivadoNaTela, t: (s: string) => string): {
  nivel: "sucesso" | "aviso";
  texto: string;
} {
  const d = r.despedida;
  if (d.situacao === "enviada") {
    return { nivel: "sucesso", texto: t("Conversa arquivada. A despedida foi enviada ao cliente.") };
  }
  if (d.situacao === "dispensada") {
    return {
      nivel: "aviso",
      texto: `${t("Conversa arquivada. A despedida não foi enviada")}: ${t(ROTULO_DO_MOTIVO_DE_NAO_DESPEDIR[d.motivo])}.`,
    };
  }
  if (d.situacao === "falhou") {
    return {
      nivel: "aviso",
      texto: `${t("Conversa arquivada, mas a despedida NÃO saiu")}: ${d.erro}`,
    };
  }
  return { nivel: "sucesso", texto: t("Conversa arquivada.") };
}

/**
 * O botão Arquivar pergunta como o atendimento terminou — "cliente ganho (atendimento finalizado)"
 * ou "cliente perdido" — e, no perdido, o motivo. Ganho não manda nada ao cliente; perdido manda a
 * despedida, a menos que a equipe desmarque a caixa.
 */
export function ArquivarConversaDialog({ open, onOpenChange, conversationId, isGroup }: Props) {
  const t = useT();
  const arquivar = useArquivarConversa();
  const [desfecho, setDesfecho] = useState<Desfecho | null>(null);
  const [codigo, setCodigo] = useState("");
  const [detalhe, setDetalhe] = useState("");
  const [despedir, setDespedir] = useState(true);

  const motivo = codigo === "other" ? detalhe.trim() || "other" : codigo;
  const faltaMotivo = desfecho === "lost" && (!codigo || motivo.length === 0 || motivo.length > TAMANHO_MAXIMO_DO_MOTIVO);
  const desabilitado = !desfecho || faltaMotivo || arquivar.isPending;

  const confirmar = async () => {
    if (desabilitado || !desfecho) return;
    try {
      const r = await arquivar.mutateAsync({
        conversation_id: conversationId,
        desfecho,
        ...(desfecho === "lost" ? { lost_reason: motivo, send_farewell: !isGroup && despedir } : {}),
      });
      const msg = mensagemDoArquivamento(r.data, t);
      if (msg.nivel === "aviso") toast.warning(msg.texto);
      else toast.success(msg.texto);
      onOpenChange(false);
    } catch {
      // O erro já foi mostrado pelo hook (showApiError); o diálogo fica aberto para corrigir.
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !arquivar.isPending && onOpenChange(v)}>
      <DialogContent data-testid="arquivar-conversa-dialog">
        <DialogHeader>
          <DialogTitle>{t("Arquivar conversa")}</DialogTitle>
          <DialogDescription>{t("Como terminou este atendimento?")}</DialogDescription>
        </DialogHeader>

        <div className="grid gap-2" role="radiogroup" aria-label={t("Desfecho do atendimento")}>
          <label className="flex cursor-pointer items-start gap-2 rounded-md border px-3 py-2 text-sm hover:bg-accent">
            <input
              type="radio"
              name="desfecho-do-arquivamento"
              data-testid="desfecho-ganho"
              className="mt-1"
              checked={desfecho === "won"}
              onChange={() => setDesfecho("won")}
            />
            <span>
              <span className="font-medium">{t("Cliente ganho")}</span>
              <span className="block text-xs text-muted-foreground">
                {t("Atendimento finalizado. Nenhuma mensagem é enviada ao cliente.")}
              </span>
            </span>
          </label>
          <label className="flex cursor-pointer items-start gap-2 rounded-md border px-3 py-2 text-sm hover:bg-accent">
            <input
              type="radio"
              name="desfecho-do-arquivamento"
              data-testid="desfecho-perdido"
              className="mt-1"
              checked={desfecho === "lost"}
              onChange={() => setDesfecho("lost")}
            />
            <span>
              <span className="font-medium">{t("Cliente perdido")}</span>
              <span className="block text-xs text-muted-foreground">
                {t("A conversa volta para a fila só se o cliente escrever de novo.")}
              </span>
            </span>
          </label>
        </div>

        {desfecho === "lost" && (
          <div className="grid gap-3" data-testid="arquivar-motivo-da-perda">
            <Label>{t("Por que o cliente foi perdido?")}</Label>
            <div className="grid grid-cols-1 gap-1.5">
              {CANONICAL_LOST_REASONS.map((cod) => (
                <label
                  key={cod}
                  className="flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-accent"
                >
                  <input
                    type="radio"
                    name="motivo-da-perda-ao-arquivar"
                    value={cod}
                    checked={codigo === cod}
                    onChange={(e) => setCodigo(e.target.value)}
                  />
                  <span>{t(ROTULO_DO_MOTIVO_DE_PERDA[cod])}</span>
                </label>
              ))}
            </div>
            {codigo === "other" && (
              <div className="grid gap-1.5">
                <Label htmlFor="arquivar-motivo-outro">{t("Detalhe (opcional)")}</Label>
                <Textarea
                  id="arquivar-motivo-outro"
                  value={detalhe}
                  onChange={(e) => setDetalhe(e.target.value)}
                  placeholder={t("Ex: Cliente desistiu por X motivo")}
                  maxLength={TAMANHO_MAXIMO_DO_MOTIVO}
                  rows={3}
                />
                <div className="text-right text-[11px] text-muted-foreground tabular-nums">
                  {detalhe.length}/{TAMANHO_MAXIMO_DO_MOTIVO}
                </div>
              </div>
            )}

            {!isGroup && (
              <div className="grid gap-1.5 rounded-md border bg-muted/40 p-3">
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    data-testid="arquivar-enviar-despedida"
                    checked={despedir}
                    onChange={(e) => setDespedir(e.target.checked)}
                  />
                  <span className="font-medium">{t("Enviar mensagem de despedida ao cliente")}</span>
                </label>
                {despedir && (
                  <p className="text-xs text-muted-foreground" data-testid="arquivar-texto-da-despedida">
                    “{TEXTO_DE_DESPEDIDA}”
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={arquivar.isPending}>
            {t("Cancelar")}
          </Button>
          <Button onClick={confirmar} disabled={desabilitado} data-testid="arquivar-confirmar">
            {arquivar.isPending ? t("Arquivando...") : t("Arquivar")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
