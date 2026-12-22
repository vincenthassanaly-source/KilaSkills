#!/usr/bin/env bash
# Vérifie et installe ce que le rendu demande. Installe seulement sous Linux (session cloud).
set -uo pipefail
manque=0
ok(){ echo "OK      $1"; }
ko(){ echo "MANQUE  $1"; manque=1; }

if [ "$(uname -s)" = "Linux" ]; then
  SUDO=""; [ "$(id -u)" != "0" ] && SUDO="sudo"
  command -v ffmpeg >/dev/null || { $SUDO apt-get update -qq && $SUDO apt-get install -y -qq ffmpeg; }
  command -v yt-dlp >/dev/null || pip install -q yt-dlp
fi

command -v ffmpeg >/dev/null && ok ffmpeg || ko "ffmpeg (Windows : winget install Gyan.FFmpeg)"
node -e 'process.exit(typeof WebSocket === "undefined" ? 1 : 0)' 2>/dev/null && ok "node 22+" || ko "node 22 ou plus récent"
if [ -n "${CHROME_PATH:-}" ] || [ -x /opt/pw-browsers/chromium ] || command -v chromium >/dev/null \
   || command -v google-chrome >/dev/null || [ -f "/c/Program Files/Google/Chrome/Application/chrome.exe" ]; then
  ok "Chrome ou Chromium"
else
  ko "Chrome ou Chromium (définir CHROME_PATH)"
fi
# Facultatif : seulement pour le skill watch avec --gemini.
if [ -n "${GEMINI_API_KEY:-}" ] || [ -f "$HOME/.config/watch/.env" ]; then
  ok "clé Gemini"
else
  echo "INFO    clé Gemini absente (facultative) : ajouter GEMINI_API_KEY à l'environnement cloud"
fi
exit $manque
