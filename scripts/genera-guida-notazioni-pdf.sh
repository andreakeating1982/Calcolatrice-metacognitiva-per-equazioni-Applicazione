#!/usr/bin/env bash
# Rigenera solo la guida statica: nessuna sessione, DB o produzione.
set -euo pipefail
cd "$(dirname "$0")/.."
command -v weasyprint >/dev/null || { echo 'Installa WeasyPrint per rigenerare il PDF.' >&2; exit 1; }
weasyprint --pdf-variant pdf/ua-1 docs/guida-notazioni-matematiche.html public/guida-notazioni-matematiche.pdf
printf 'Creato public/guida-notazioni-matematiche.pdf; controllare testo, pagine, font e collegamenti.\n'

