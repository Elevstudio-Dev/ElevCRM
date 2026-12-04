"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useT } from "@/hooks/i18n/useT";
import {
  coordenadasEmTexto,
  coordenadasValidas,
  lerCoordenadasDeTexto,
  linkDoMapa,
} from "@/lib/inbox/localizacao";
import { Crosshair, MapPin } from "@/lib/ui/icons";

export interface LocalizacaoParaEnviar {
  latitude: number;
  longitude: number;
  name?: string;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sending?: boolean;
  onSend: (l: LocalizacaoParaEnviar) => void;
}

/**
 * Enviar um ponto no mapa ao cliente.
 *
 * Três jeitos de dizer onde fica, do mais comum ao mais raro: colar o link do Google Maps (ou "lat, lng") — o que
 * a clínica faz com o endereço dela —, usar a localização deste computador (o navegador pergunta antes) ou digitar.
 * Tudo cai no MESMO campo de coordenadas, e o link de conferência abaixo mostra o que o cliente vai receber: errar o
 * ponto de uma clínica manda o cliente para a rua errada, então vale uma olhada antes do envio.
 */
export function LocalizacaoDialog({ open, onOpenChange, sending, onSend }: Props) {
  const t = useT();
  const [colado, setColado] = useState("");
  const [nome, setNome] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [buscando, setBuscando] = useState(false);

  useEffect(() => {
    if (!open) {
      setColado("");
      setNome("");
      setErro(null);
      setBuscando(false);
    }
  }, [open]);

  const ponto = lerCoordenadasDeTexto(colado);
  const parecendoLinkCurto = !ponto && /^https?:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps)\//i.test(colado.trim());

  function usarMinhaLocalizacao() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setErro(t("Este navegador não informa a localização. Cole o link do mapa ou as coordenadas."));
      return;
    }
    setErro(null);
    setBuscando(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setBuscando(false);
        const { latitude, longitude } = pos.coords;
        if (coordenadasValidas(latitude, longitude)) setColado(coordenadasEmTexto(latitude, longitude));
        else setErro(t("Não foi possível ler a localização. Cole o link do mapa ou as coordenadas."));
      },
      () => {
        setBuscando(false);
        setErro(t("Sem permissão para ver a localização. Cole o link do mapa ou as coordenadas."));
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    );
  }

  function enviar() {
    if (!ponto || sending) return;
    const name = nome.trim();
    onSend({ ...ponto, ...(name ? { name } : {}) });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="localizacao-dialog">
        <DialogHeader>
          <DialogTitle>{t("Enviar localização")}</DialogTitle>
          <DialogDescription>
            {t("Cole o link do Google Maps, as coordenadas ou use a localização deste computador.")}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="localizacao-coordenadas">{t("Link do mapa ou coordenadas")}</Label>
            <Input
              id="localizacao-coordenadas"
              data-testid="localizacao-coordenadas"
              value={colado}
              onChange={(e) => {
                setColado(e.target.value);
                setErro(null);
              }}
              placeholder="-8.047600, -34.877000"
              autoFocus
            />
            {parecendoLinkCurto && (
              <p className="text-xs text-destructive">
                {t("Esse é um link curto. Abra-o, copie o endereço completo da barra do navegador e cole aqui.")}
              </p>
            )}
            {!ponto && !parecendoLinkCurto && colado.trim() !== "" && (
              <p className="text-xs text-muted-foreground">{t("Não encontrei coordenadas nesse texto.")}</p>
            )}
          </div>

          <Button type="button" variant="outline" size="sm" onClick={usarMinhaLocalizacao} disabled={buscando}>
            <Crosshair size={16} aria-hidden />
            {buscando ? t("Buscando…") : t("Usar minha localização atual")}
          </Button>
          {erro && <p className="text-xs text-destructive">{erro}</p>}

          <div className="space-y-1.5">
            <Label htmlFor="localizacao-nome">{t("Nome do lugar (opcional)")}</Label>
            <Input
              id="localizacao-nome"
              data-testid="localizacao-nome"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              maxLength={200}
              placeholder={t("Ex.: Clínica — Rua das Flores, 120")}
            />
          </div>

          {ponto && (
            <a
              href={linkDoMapa(ponto.latitude, ponto.longitude)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm text-primary hover:bg-muted"
              data-testid="localizacao-conferir"
            >
              <MapPin size={16} aria-hidden />
              {t("Conferir no mapa")} · {coordenadasEmTexto(ponto.latitude, ponto.longitude)}
            </a>
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={sending}>
            {t("Cancelar")}
          </Button>
          <Button type="button" onClick={enviar} disabled={!ponto || sending} data-testid="localizacao-enviar">
            {sending ? t("Enviando…") : t("Enviar localização")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
