#!/usr/bin/env bash
# Локальное превью pull request'а.
#
#   npm run preview:pr -- 5          # собрать и запустить PR #5 на http://127.0.0.1:4205
#   npm run preview:pr -- 5 --open   # то же и открыть в браузере
#   PORT=8080 npm run preview:pr -- 5
#   npm run preview:pr -- --list     # открытые PR
#   npm run preview:pr -- --clean    # удалить все превью (worktree и ссылки)
#
# Код PR забирается в отдельный git worktree (.preview/pr-N), ваша рабочая копия и ветка не трогаются.
# Повторный запуск подтягивает свежие коммиты PR. Остановить сервер — Ctrl+C.
set -euo pipefail

ROOT="$(git rev-parse --show-toplevel)"
cd "$ROOT"
PREVIEW_DIR="$ROOT/.preview"

die() { echo "error: $*" >&2; exit 1; }
need() { command -v "$1" >/dev/null 2>&1 || die "нужен '$1', но он не найден в PATH"; }
usage() { sed -n '2,11p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; }

clean() {
  if [ -d "$PREVIEW_DIR" ]; then
    for d in "$PREVIEW_DIR"/pr-*; do
      [ -e "$d" ] || continue
      git worktree remove --force "$d" && echo "removed $(basename "$d")"
    done
  fi
  git worktree prune
  git for-each-ref --format='%(refname)' 'refs/preview/' | while read -r ref; do git update-ref -d "$ref"; done
  rmdir "$PREVIEW_DIR" 2>/dev/null || true
  echo "готово"
}

PR=""; OPEN=0; YES=0
while [ $# -gt 0 ]; do
  case "$1" in
    -h|--help) usage; exit 0 ;;
    --clean) need git; clean; exit 0 ;;
    --list) need gh; gh pr list --state open; exit 0 ;;
    --open) OPEN=1 ;;
    -y|--yes) YES=1 ;;
    -*) die "неизвестный флаг: $1 (см. --help)" ;;
    *) [ -z "$PR" ] || die "можно указать только один PR"; PR="$1" ;;
  esac
  shift
done

[ -n "$PR" ] || { usage; exit 1; }
[[ "$PR" =~ ^[0-9]+$ ]] || die "номер PR должен быть числом, получено: $PR"
need git; need gh; need npm

# --- данные о PR ------------------------------------------------------------
INFO="$(gh pr view "$PR" --json title,state,headRefName,isCrossRepository,author \
  --template '{{.title}}|{{.state}}|{{.headRefName}}|{{.isCrossRepository}}|{{.author.login}}')" \
  || die "не удалось получить PR #$PR (gh auth login? верный номер?)"
IFS='|' read -r TITLE STATE BRANCH CROSS AUTHOR <<<"$INFO"
echo "PR #$PR: $TITLE  [$STATE, $BRANCH, @$AUTHOR]"
[ "$STATE" = "OPEN" ] || echo "предупреждение: PR не открыт ($STATE)"

# Сборка PR выполняет его vite.config.js и скрипты из package.json — это чужой код.
if [ "$CROSS" = "true" ] && [ "$YES" -ne 1 ]; then
  echo "PR из форка: сборка запустит код автора ($AUTHOR) на вашей машине."
  read -r -p "Продолжить? [y/N] " ans
  [[ "$ans" =~ ^[yYдД]$ ]] || die "отменено"
fi

# --- забираем код -----------------------------------------------------------
REF="refs/preview/pr-$PR"
git fetch --quiet origin "pull/$PR/head:$REF" --force
SHA="$(git rev-parse --short "$REF")"
WT="$PREVIEW_DIR/pr-$PR"
mkdir -p "$PREVIEW_DIR"
if [ -d "$WT" ]; then
  git -C "$WT" checkout --quiet --detach --force "$REF"
else
  git worktree add --quiet --detach "$WT" "$REF"
fi
echo "код: $SHA → ${WT#"$ROOT"/}"

# --- зависимости и сборка ---------------------------------------------------
cd "$WT"
LOCK_HASH="$(sha256sum package-lock.json | cut -d' ' -f1)"
if [ ! -d node_modules ] || [ "$(cat .lock-hash 2>/dev/null || true)" != "$LOCK_HASH" ]; then
  echo "npm ci…"
  npm ci --ignore-scripts --no-audit --no-fund --loglevel=error
  echo "$LOCK_HASH" > .lock-hash
fi
echo "npm run build…"
npm run build --silent

# --- запуск -----------------------------------------------------------------
PORT="${PORT:-$((4200 + PR))}"
URL="http://127.0.0.1:$PORT/"
echo
echo "  превью PR #$PR ($SHA): $URL"
echo "  Ctrl+C — остановить"
echo
if [ "$OPEN" -eq 1 ]; then
  ( sleep 2; { xdg-open "$URL" || open "$URL"; } >/dev/null 2>&1 || true ) &
fi
exec npx vite preview --host 127.0.0.1 --port "$PORT" --strictPort --bypass-lock
