"use client";
import { useState } from "react";
import { toast } from "sonner";
import { useT } from "@/hooks/i18n/useT";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useLoseLead } from "@/hooks/kanban/useUpdateLead";
import { problemasAoArquivar, TEXTO_DE_DESPEDIDA, type ConversaArquivadaNaResposta } from "@/lib/inbox/despedida";
import { ROTULO_DO_MOTIVO_DE_PERDA, TAMANHO_MAXIMO_DO_MOTIVO } from "@/lib/leads/motivos-de-perda";
import { CANONICAL_LOST_REASONS } from "@/lib/schemas/leads";

interface LoseLeadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  leadId: string;
  pipelineId: string;
}

const MAX_LEN = TAMANHO_MAXIMO_DO_MOTIVO;

export function LoseLeadDialog({
  open,
  onOpenChange,
  leadId,
  pipelineId,
}: LoseLeadDialogProps) {
  const t = useT();
  const [reasonCode, setReasonCode] = useState<string>("");
  const [otherText, setOtherText] = useState("");
  // Perder arquiva a conversa do cliente; a despedida vai junto, a menos que a equipe desmarque.
  const [despedir, setDespedir] = useState(true);
  const mutation = useLoseLead(pipelineId);

  const finalReason = reasonCode === "other" ? otherText.trim() || "other" : reasonCode;
  const disabled = !reasonCode || finalReason.length === 0 || finalReason.length > MAX_LEN || mutation.isPending;

  const handleSubmit = async () => {
    if (disabled) return;
    try {
      const resposta = await mutation.mutateAsync({ leadId, lostReason: finalReason, sendFarewell: despedir });
      // O negócio JÁ está perdido. Se a conversa não arquivou ou a despedida não saiu, a equipe é
      // avisada — nunca fica achando que o cliente recebeu o que não recebeu.
      const problemas = problemasAoArquivar(
        (resposta.data as unknown as { conversas_arquivadas?: ConversaArquivadaNaResposta[] }).conversas_arquivadas,
      );
      if (problemas.length > 0) {
        toast.warning(`${t("Negócio perdido, mas a despedida NÃO saiu")}: ${problemas[0]}`);
      }
      setReasonCode("");
      setOtherText("");
      onOpenChange(false);
    } catch {
      // error already toasted
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("Marcar como perdido")}</DialogTitle>
          <DialogDescription>
            {t("Informe o motivo. Essa informação ajuda a melhorar o funil.")}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-3">
          <Label>{t("Motivo")}</Label>
          <div className="grid grid-cols-1 gap-1.5">
            {CANONICAL_LOST_REASONS.map((code) => (
              <label
                key={code}
                className="flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-accent"
              >
                <input
                  type="radio"
                  name="lost-reason"
                  value={code}
                  checked={reasonCode === code}
                  onChange={(e) => setReasonCode(e.target.value)}
                />
                <span>{t(ROTULO_DO_MOTIVO_DE_PERDA[code])}</span>
              </label>
            ))}
          </div>
          {reasonCode === "other" && (
            <div className="grid gap-1.5">
              <Label htmlFor="lost-reason-other">{t("Detalhe (opcional)")}</Label>
              <Textarea
                id="lost-reason-other"
                value={otherText}
                onChange={(e) => setOtherText(e.target.value)}
                placeholder={t("Ex: Cliente desistiu por X motivo")}
                maxLength={MAX_LEN}
                rows={3}
              />
              <div className="text-right text-[11px] text-muted-foreground tabular-nums">
                {otherText.length}/{MAX_LEN}
              </div>
            </div>
          )}

          <div className="grid gap-1.5 rounded-md border bg-muted/40 p-3">
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                data-testid="perder-enviar-despedida"
                checked={despedir}
                onChange={(e) => setDespedir(e.target.checked)}
              />
              <span className="font-medium">{t("Enviar mensagem de despedida ao cliente")}</span>
            </label>
            <p className="text-xs text-muted-foreground">
              {t("A conversa do cliente é arquivada e só volta para a fila se ele escrever de novo.")}
            </p>
            {despedir && (
              <p className="text-xs text-muted-foreground" data-testid="perder-texto-da-despedida">
                “{TEXTO_DE_DESPEDIDA}”
              </p>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={mutation.isPending}
          >
            {t("Cancelar")}
          </Button>
          <Button onClick={handleSubmit} disabled={disabled}>
            {mutation.isPending ? t("Salvando...") : t("Confirmar")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
