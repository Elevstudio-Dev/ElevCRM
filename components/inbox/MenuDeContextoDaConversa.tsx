"use client";
import { useRef, useState } from "react";

import { useT } from "@/hooks/i18n/useT";
import { useMarcacoesDaConversa } from "@/hooks/inbox/useMarcacoesDaConversa";
import { useSetores } from "@/hooks/setores/useSetores";
import type { ConversationWithContact } from "@/hooks/inbox/useConversationsRealtime";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ReassignDialog } from "@/components/inbox/ReassignDialog";
import { ItensDeLembrete, rotuloDeLembrete } from "@/components/inbox/SnoozeButton";
import { TransferirParaSetorDialog } from "@/components/setores/TransferirParaSetorDialog";

export interface PontoDoMenu {
  x: number;
  y: number;
}

interface Props {
  conversation: ConversationWithContact;
  /** Onde o botão direito foi apertado, em coordenadas da janela. */
  ponto: PontoDoMenu;
  /** O menu fechou — escolhendo algo, apertando Esc ou clicando fora. */
  onFechar: () => void;
  /** Esta é a conversa aberta ao lado? "Marcar como não lida" nela a fecha (ver `marcarNaoLida`). */
  estaAberta: boolean;
  /** Seleciona uma conversa; `null` fecha a aberta (o "voltar" do celular usa o mesmo). */
  onSelect: (id: string | null) => void;
}

/**
 * O MENU DO BOTÃO DIREITO NA CONVERSA DA LISTA — as ações do dia a dia, sem abrir a conversa.
 *
 * Transferir, lembrar mais tarde, marcar como aguardando equipe e marcar como não lida: o que a
 * atendente faz de passagem, olhando a lista. Os itens são os MESMOS do "Opções" do cabeçalho
 * (mesmos hooks, mesmos diálogos, a mesma lista de durações do lembrete) — um segundo jeito de
 * escrever a mesma ação é a lista que envelhece só de um lado.
 *
 * ─── Por que um `DropdownMenu` ancorado no cursor, e não o menu de contexto do Radix ──────────────
 * O pacote `@radix-ui/react-context-menu` não está nas dependências, e o `DropdownMenu` já tem tudo
 * o que o menu precisa (submenu do lembrete, teclado, colisão com a borda da janela). A âncora é um
 * elemento de 0×0 fixo no ponto do clique.
 *
 * `modal={false}`: o menu modal trava o ponteiro do resto da página enquanto está aberto, e aqui o
 * normal é abrir o menu, mudar de ideia e clicar com o botão direito em OUTRA conversa — o clique
 * tem de chegar nela.
 *
 * ─── Vida curta ───────────────────────────────────────────────────────────────────────────────────
 * O componente só existe enquanto há menu (ou diálogo) aberto: os hooks de setor, lembrete e
 * transferência não rodam nas dezenas de linhas da lista que ninguém clicou. Escolher "Transferir"
 * troca o menu pelo diálogo SEM desmontar quem o hospeda — o diálogo não pode morar dentro do menu,
 * que fecha ao escolher.
 */
export function MenuDeContextoDaConversa({ conversation, ponto, onFechar, estaAberta, onSelect }: Props) {
  const t = useT();
  const [fase, setFase] = useState<"menu" | "transferir" | "setor">("menu");
  // Escolher "Transferir" fecha o menu (o Radix avisa `onOpenChange(false)`) e o mesmo clique pede o
  // diálogo. Sem esta trava, o aviso de "fechou" chamaria `onFechar` e desmontaria o diálogo antes de
  // ele aparecer. É uma ref, e não o estado, porque o `setFase` ainda não vale dentro do mesmo clique.
  const abrindoDialogo = useRef(false);
  const irParaDialogo = (qual: "transferir" | "setor") => {
    abrindoDialogo.current = true;
    setFase(qual);
  };
  const { marcarNaoLida, marcarLida, marcarAguardandoEquipe, tirarDeAguardandoEquipe } = useMarcacoesDaConversa();
  const { data: setoresDaOrg } = useSetores();
  const temSetores = (setoresDaOrg?.length ?? 0) > 0;

  // Conversa encerrada não aceita ação de atendimento — a mesma régua do cabeçalho.
  const estaViva = conversation.status !== "closed" && conversation.status !== "archived";
  const naoLida = (conversation.unread_count_for_assignee ?? 0) > 0;
  const aguardandoEquipe = Boolean(conversation.aguardando_equipe_desde);

  if (fase === "transferir") {
    return (
      <ReassignDialog
        conversationId={conversation.id}
        open
        onOpenChange={(aberto) => !aberto && onFechar()}
      />
    );
  }
  if (fase === "setor") {
    return (
      <TransferirParaSetorDialog
        conversationId={conversation.id}
        setorAtualId={conversation.sector_id ?? null}
        open
        onOpenChange={(aberto) => !aberto && onFechar()}
      />
    );
  }

  return (
    <DropdownMenu
      open
      modal={false}
      onOpenChange={(aberto) => {
        if (!aberto && !abrindoDialogo.current) onFechar();
      }}
    >
      <DropdownMenuTrigger asChild>
        <span
          aria-hidden
          style={{ position: "fixed", left: ponto.x, top: ponto.y, width: 0, height: 0, pointerEvents: "none" }}
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        sideOffset={2}
        className="w-60"
        data-testid="menu-de-contexto-da-conversa"
        // O foco volta para onde estava, não para a âncora que já saiu da tela.
        onCloseAutoFocus={(e) => e.preventDefault()}
      >
        {estaViva && (
          <DropdownMenuItem data-testid="contexto-transferir" onClick={() => irParaDialogo("transferir")}>
            {t("Transferir")}
          </DropdownMenuItem>
        )}
        {estaViva && temSetores && (
          <DropdownMenuItem data-testid="contexto-transferir-setor" onClick={() => irParaDialogo("setor")}>
            {t("Transferir para setor…")}
          </DropdownMenuItem>
        )}
        {estaViva && (
          // SUBMENU, como no cabeçalho: as três durações do lembrete não viram três itens aqui.
          <DropdownMenuSub>
            <DropdownMenuSubTrigger data-testid="contexto-lembrar">
              {rotuloDeLembrete(conversation.snooze_until ?? null, t)}
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <ItensDeLembrete
                conversationId={conversation.id}
                snoozeUntil={conversation.snooze_until ?? null}
              />
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        )}
        {estaViva &&
          (aguardandoEquipe ? (
            <DropdownMenuItem
              data-testid="contexto-tirar-de-aguardando-equipe"
              onClick={() => tirarDeAguardandoEquipe.mutate({ conversation_id: conversation.id })}
            >
              {t("Tirar de aguardando equipe")}
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem
              data-testid="contexto-marcar-aguardando-equipe"
              onClick={() => marcarAguardandoEquipe.mutate({ conversation_id: conversation.id })}
            >
              {t("Marcar como aguardando equipe")}
            </DropdownMenuItem>
          ))}
        {naoLida ? (
          <DropdownMenuItem
            data-testid="contexto-marcar-lida"
            onClick={() => marcarLida.mutate({ conversation_id: conversation.id })}
          >
            {t("Marcar como lida")}
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem
            data-testid="contexto-marcar-nao-lida"
            onClick={() => {
              // A conversa ABERTA é lida sozinha 1,5s depois de aparecer (`useMarkAsRead`): marcá-la
              // como não lida sem sair dela duraria um segundo e meio. Então ela fecha — como no
              // WhatsApp, a bolinha volta quando você sai da conversa.
              if (estaAberta) onSelect(null);
              marcarNaoLida.mutate({ conversation_id: conversation.id });
            }}
          >
            {t("Marcar como não lida")}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
