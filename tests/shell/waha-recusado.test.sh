#!/usr/bin/env bash
# Prova de `migrar_waha_recusado` (hostgator-setup-kit/_common.sh).
#
#   bash tests/shell/waha-recusado.test.sh
#
# Em 30/11/2026 o WhatsApp passou a recusar o WAHA 2026.7.2: toda sessão caía
# com "Connection Failure" antes do QR. O `update.sh` não tocava em WAHA_IMAGE,
# então toda instalação existente ficaria com o WhatsApp parado para sempre.
# A migração troca SÓ a versão recusada; qualquer outra escolha do dono fica.
set -uo pipefail

KIT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../hostgator-setup-kit" && pwd)"
REPO_ROOT="$(cd "$KIT_DIR/.." && pwd)"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

FAILS=0
check() { if "${@:2}"; then printf '  ✓ %s\n' "$1"; else printf '  ✗ %s\n' "$1"; FAILS=$((FAILS + 1)); fi; }

# shellcheck source=/dev/null
source "$KIT_DIR/_common.sh" >/dev/null 2>&1 || true
# O _common.sh liga `set -e`, e o update.sh roda assim: a função tem de
# sobreviver a ele. Mas um `check` que falha não pode encerrar a suíte em
# silêncio com rc 0 — por isso o errexit só vale DENTRO da chamada provada.
set +e
sob_errexit() { ( set -euo pipefail; migrar_waha_recusado "$@" >/dev/null ); }
[ -n "${WAHA_IMAGE_PADRAO:-}" ] || { echo "WAHA_IMAGE_PADRAO não saiu de _common.sh"; exit 1; }

valor() { grep -E '^WAHA_IMAGE=' "$1" | tail -1 | cut -d= -f2- | tr -d "'\""; }

echo "migrar_waha_recusado"

# 1. a versão recusada, com aspas (como estava na VPS de produção), é trocada
printf 'SEGREDO=nao-mexe\nWAHA_IMAGE="devlikeapro/waha:latest-2026.7.2"\nOUTRA=1\n' > "$WORK/a.env"
saida="$(migrar_waha_recusado "$WORK/a.env")"
check "a 2026.7.2 vira o padrão do kit" [ "$(valor "$WORK/a.env")" = "$WAHA_IMAGE_PADRAO" ]
check "avisa o que trocou" [ "$saida" = "devlikeapro/waha:latest-2026.7.2 -> $WAHA_IMAGE_PADRAO" ]
check "não duplica a chave" [ "$(grep -c '^WAHA_IMAGE=' "$WORK/a.env")" = "1" ]
check "as outras linhas ficam" grep -qx 'SEGREDO=nao-mexe' "$WORK/a.env"
check "o .env segue só do dono (600)" [ "$(stat -c %a "$WORK/a.env")" = "600" ]

# 2. sem aspas também
printf 'WAHA_IMAGE=devlikeapro/waha:latest-2026.7.2\n' > "$WORK/b.env"
migrar_waha_recusado "$WORK/b.env" >/dev/null
check "sem aspas também troca" [ "$(valor "$WORK/b.env")" = "$WAHA_IMAGE_PADRAO" ]

# 3. escolha do dono que funciona não sai do lugar
for escolha in "devlikeapro/waha-plus:latest-2026.7.2" "devlikeapro/waha:latest-2026.11.1" "meu-registro/waha:custom"; do
  printf 'WAHA_IMAGE=%s\n' "$escolha" > "$WORK/c.env"
  antes="$(cat "$WORK/c.env")"
  saida="$(migrar_waha_recusado "$WORK/c.env")"
  check "não toca em $escolha" [ "$(cat "$WORK/c.env")" = "$antes" ]
  check "e não avisa nada para $escolha" [ -z "$saida" ]
done

# 4. sem a chave, ou sem .env, não cria nada
printf 'OUTRA=1\n' > "$WORK/d.env"
# Chamada FORA do `check`: dentro de um `if` o bash desliga o errexit (até no
# subshell), e a prova passaria mesmo com a função quebrando (medido).
sob_errexit "$WORK/d.env"; rc_d=$?
check "sem WAHA_IMAGE não derruba quem roda com set -e" [ "$rc_d" = "0" ]
check "sem WAHA_IMAGE não cria a chave" [ "$(cat "$WORK/d.env")" = "OUTRA=1" ]
sob_errexit "$WORK/nao-existe.env"; rc_n=$?
check "sem .env não quebra" [ "$rc_n" = "0" ]
printf 'WAHA_IMAGE=devlikeapro/waha:latest-2026.7.2\n' > "$WORK/e.env"
sob_errexit "$WORK/e.env"; rc_e=$?
check "a troca também funciona sob set -e" [ "$rc_e" = "0" ]
check "e grava o padrão" [ "$(valor "$WORK/e.env")" = "$WAHA_IMAGE_PADRAO" ]

# 5. o padrão não é uma versão recusada, e o compose diz o mesmo que o kit
case " $WAHA_IMAGENS_RECUSADAS " in *" $WAHA_IMAGE_PADRAO "*) padrao_recusado=1 ;; *) padrao_recusado=0 ;; esac
check "o padrão não está na lista de recusadas" [ "$padrao_recusado" = "0" ]
check "docker-compose.prod.yml usa o mesmo padrão do kit" \
  grep -qF "\${WAHA_IMAGE:-$WAHA_IMAGE_PADRAO}" "$REPO_ROOT/docker-compose.prod.yml"
check "o update.sh chama a migração" grep -q 'migrar_waha_recusado .env' "$KIT_DIR/update.sh"
check "o install.sh grava o padrão do kit" grep -qF 'WAHA_IMAGE:-$WAHA_IMAGE_PADRAO' "$KIT_DIR/install.sh"

if [ "$FAILS" -gt 0 ]; then echo "FALHOU: $FAILS"; exit 1; fi
echo "ok"
