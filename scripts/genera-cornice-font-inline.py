#!/usr/bin/env python3
"""Genera la cornice Blogger autosufficiente a partire dal modello e dai font locali.

Uso: python3 scripts/genera-cornice-font-inline.py [--check]
Non contatta servizi, non pubblica nulla e non modifica dati studente. I font
sono incorporati in due stringhe CSS con continuazione di riga, così il
blocco si può copiare integralmente nel post senza richieste CORS dei font.
"""
from __future__ import annotations
import argparse
import base64
from hashlib import sha256
from pathlib import Path
import re
import sys
import textwrap
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent.parent
MODELLO = ROOT / 'cornice-dinamica/embed-equazioni-template.html'
DEST = ROOT / 'cornice-dinamica/embed-equazioni-dedicata.html'
FONT = {
    '__REGULAR_WOFF2_DATA__': ROOT / 'public/fonts/OpenDyslexic-Regular-v2.woff2',
    '__BOLD_WOFF2_DATA__': ROOT / 'public/fonts/OpenDyslexic-Bold-v2.woff2',
}

def inline_data(path: Path) -> str:
    raw = path.read_bytes()
    if raw[:4] != b'wOF2':
        raise ValueError(f'Il font non è un WOFF2 valido: {path.name}')
    encoded = base64.b64encode(raw).decode('ascii')
    return 'data:font/woff2;base64,' + '\\\n'.join(textwrap.wrap(encoded, 160))

def build() -> str:
    text = MODELLO.read_text(encoding='utf-8')
    for placeholder, path in FONT.items():
        if text.count(placeholder) != 1:
            raise ValueError(f'Segnaposto assente o duplicato: {placeholder}')
        text = text.replace(placeholder, inline_data(path))
    if '__REGULAR_WOFF2_DATA__' in text or '__BOLD_WOFF2_DATA__' in text:
        raise ValueError('Segnaposto di font rimasto nel documento')
    if text.count("font-family: 'OpenDyslexicEquazioniCornice'") != 3:
        raise ValueError('Famiglia dei font non isolata per la cornice')
    if text.count('data:font/woff2;base64,') != 2:
        raise ValueError('I due pesi del font non sono incorporati')
    for contract in ('labvisivo:height', 'labvisivo:ping', 'e.source',
                     'allow="microphone"', 'var valorePrecedente = ultimoValore',
                     'setTimeout(ping, 350)'):
        if contract not in text:
            raise ValueError(f'Contratto cornice assente: {contract}')
    # La copia su un nuovo dominio (per esempio Render) deve poter cambiare
    # APP_URL, senza allentare i controlli sul protocollo o accettare JS.
    app_urls = re.findall(r"\bvar\s+APP_URL\s*=\s*'([^']+)'\s*;", text)
    if len(app_urls) != 1:
        raise ValueError('Serve un solo APP_URL nella cornice')
    address = urlsplit(app_urls[0])
    localhost = address.hostname in ('localhost', '127.0.0.1', '::1')
    if (not address.hostname or address.username or address.password or address.fragment
        or re.search(r'[\\\s\x00-\x1f\x7f]', app_urls[0])
        or (address.scheme != 'https' and not (address.scheme == 'http' and localhost))):
        raise ValueError('APP_URL deve essere un URL HTTPS valido senza credenziali né frammento')
    if 'easy-peasy.site/fonts/OpenDyslexic' in text:
        raise ValueError('Dipendenza CORS dai font ancora presente')
    data = re.findall(r"url\('(data:font/woff2;base64,[^']+)'\)\s+format\('woff2'\)", text)
    if len(data) != 2:
        raise ValueError('Blocchi font CSS inattesi')
    for token, path in zip(data, FONT.values()):
        decoded = base64.b64decode(token.split(',', 1)[1].replace('\\\n', ''), validate=True)
        if decoded != path.read_bytes():
            raise ValueError(f'Font incorporato diverso dall’originale: {path.name}')
    return text if text.endswith('\n') else text + '\n'

def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='verifica senza scrivere')
    args = parser.parse_args()
    text = build()
    if args.check:
        if not DEST.is_file() or DEST.read_text(encoding='utf-8') != text:
            print('ERRORE: il file della cornice non corrisponde al modello.', file=sys.stderr)
            return 1
    else:
        DEST.write_text(text, encoding='utf-8')
    print(f'PASS: cornice autosufficiente, 2 font WOFF2 originali, {len(text.encode())} byte, SHA-256 {sha256(text.encode()).hexdigest()}')
    return 0

if __name__ == '__main__':
    raise SystemExit(main())

