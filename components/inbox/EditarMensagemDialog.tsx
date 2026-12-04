"use client";
import { useEffect, useState } from "react";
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
import { useT } from "@/hooks/i18n/useT";
import { useEditarMensagem } from "@/hooks/inbox/useEditarMensagem";
import { podeEditar, restanteEmTexto, TAMANHO_MAXIMO_DA_EDICAO } from "@/lib/messaging/editar";
import type { Message } from "@/lib/types/messaging";

interface Props {
  /** A mensagem a editar; `null` = diálogo fechado. */
  message: Message | null;
  onClose: () => void;
}

/**
 * O editor de uma mensagem já enviada.
 *
 * Diz de saída até quando dá (a janela de 15 min do WhatsApp) e deixa claro o que vai acontecer: o cliente passa a
 * ver o texto novo, com a marca "editada". O texto só troca na conversa depois que o WhatsApp aceita — por isso o
 * botão mostra "Salvando…" e o diálogo só fecha no sucesso.
 */
export function EditarMensagemDialog({ message, onClose }: Props) {
  const t = useT();
  const editar = useEditarMensagem();
  const [texto, setTexto] = useState("");
  // Quanto resta da janela, medido ao ABRIR: o relógio não corre na tela, e a rota confere de novo ao salvar.
  const [restante, setRestante] = useState<string | null>(null);

  useEffect(() => {
    if (!message) return;
    setTexto(message.body ?? "");
    const pode = podeEditar(message, true);
    setRestante(pode.ok ? restanteEmTexto(pode.restanteMs) : null);
  }, [message]);

  const original = (message?.body ?? "").trim();
  const novo = texto.trim();
  const podeSalvar = novo.length > 0 && novo !== original && novo.length <= TAMANHO_MAXIMO_DA_EDICAO && !editar.isPending;

  function salvar() {
    if (!message || !podeSalvar) return;
    editar.mutate(
      { message_id: message.id, conversation_id: message.conversation_id, body: novo },
      {
        onSuccess: () => {
          toast.success(t("Mensagem editada."));
          onClose();
        },
      },
    );
  }

  return (
    <Dialog open={message !== null} onOpenChange={(aberto) => (!aberto && !editar.isPending ? onClose() : undefined)}>
      <DialogContent data-testid="editar-mensagem-dialog">
        <DialogHeader>
          <DialogTitle>{t("Editar mensagem")}</DialogTitle>
          <DialogDescription>
            {t("O cliente vai ver o texto novo na mesma mensagem, com a marca “editada”.")}
            {restante ? ` ${t("Ainda dá para editar por")} ${restante}.` : ""}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="editar-mensagem-texto">{t("Texto")}</Label>
          <Textarea
            id="editar-mensagem-texto"
            data-testid="editar-mensagem-texto"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            rows={5}
            maxLength={TAMANHO_MAXIMO_DA_EDICAO}
            autoFocus
            onKeyDown={(e) => {
              // Ctrl/Cmd + Enter salva, como no resto do CRM; Enter sozinho quebra linha.
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter") salvar();
            }}
          />
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose} disabled={editar.isPending}>
            {t("Cancelar")}
          </Button>
          <Button type="button" onClick={salvar} disabled={!podeSalvar} data-testid="editar-mensagem-salvar">
            {editar.isPending ? t("Salvando…") : t("Salvar edição")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
