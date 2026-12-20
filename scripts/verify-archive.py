#!/usr/bin/env python3
"""Verifica struttura, CRC e SHA-256 di uno ZIP generato da export-verified.

Non estrae file e non esegue codice dall'archivio. Uso dalla cartella del
progetto: python3 scripts/verify-archive.py /percorso/pacchetto.zip
"""
import argparse
from hashlib import sha256
import json
from pathlib import Path, PurePosixPath
import sys
from zipfile import ZipFile

FORBIDDEN = {'.git', 'node_modules', 'dist', '.output', '.nitro', '.wrangler', '.tanstack', '__pycache__', 'uploads'}
REQUIRED = {'README.md', 'REBUILD.md', 'ADATTARE.md', 'RENDER.md', 'ACCESSIBILITA.md', 'AGENTS.md', 'PROMPT_IA.md',
            'render.yaml', '.env.example', 'package.json', 'pnpm-lock.yaml', 'cornice-dinamica/embed-equazioni-dedicata.html',
            'docs/GUIDA-CLONAZIONE-PROBLEMI.md', 'scripts/clona-app.py', 'scripts/tests/test_clone_app.py',
            'src/lib/numericExercise.ts', 'src/lib/equationProgress.ts', 'src/lib/equationPdf.ts',
            'src/lib/renderRequest.server.ts', 'scripts/test-render-request.ts',
            'public/tipologie-supportate-e-limiti.pdf', 'docs/tipologie-supportate.html',
            'public/fonts/OpenDyslexic-Regular-v2.woff2', 'public/fonts/OpenDyslexic-Bold-v2.woff2',
            'public/models/comer/encoder_int8.onnx', 'public/models/comer/decoder_int8.onnx'}

def fail(message):
    raise ValueError(message)

def check(path: Path):
    with ZipFile(path) as archive:
        entries = archive.infolist()
        names = [entry.filename for entry in entries]
        if len(names) != len(set(names)):
            fail('Nomi duplicati nello ZIP')
        manifest_names = [n for n in names if n.endswith('/MANIFEST-SHA256.json')]
        if len(manifest_names) != 1:
            fail('Serve un solo MANIFEST-SHA256.json in una cartella radice')
        manifest_name = manifest_names[0]
        prefix = manifest_name[:-len('/MANIFEST-SHA256.json')]
        if not prefix or '/' in prefix:
            fail('La radice dello ZIP non è valida')
        if archive.testzip() is not None:
            fail('CRC non valido')
        manifest = json.loads(archive.read(manifest_name))
        if manifest.get('archive_prefix') != prefix:
            fail('Prefisso non coerente con il manifest')
        records = manifest.get('files')
        if not isinstance(records, list):
            fail('Elenco file nel manifest non valido')
        seen = set()
        for info in entries:
            pure = PurePosixPath(info.filename)
            if pure.is_absolute() or '..' in pure.parts or not info.filename.startswith(prefix + '/'):
                fail(f'Percorso non sicuro: {info.filename}')
            if (info.external_attr >> 16) & 0o170000 == 0o120000:
                fail(f'Collegamento simbolico vietato: {info.filename}')
        for record in records:
            relative = record['path']
            pure = PurePosixPath(relative)
            if pure.is_absolute() or '..' in pure.parts or any(x in FORBIDDEN for x in pure.parts):
                fail(f'Percorso non consentito: {relative}')
            if pure.name.startswith('.dev.vars') or (pure.name.startswith('.env') and pure.name != '.env.example'):
                fail(f'File di ambiente non consentito: {relative}')
            if relative in seen:
                fail(f'Duplicato nel manifest: {relative}')
            seen.add(relative)
            payload = archive.read(prefix + '/' + relative)
            if len(payload) != record['size'] or sha256(payload).hexdigest() != record['sha256']:
                fail(f'Dimensione o SHA-256 non corrispondente: {relative}')
        if set(names) != {prefix + '/' + n for n in seen} | {manifest_name}:
            fail('Esistono file non elencati nel manifest')
        missing = REQUIRED - seen
        if missing:
            fail('File necessari mancanti: ' + ', '.join(sorted(missing)))
        return {'archive':str(path), 'payload_files':len(seen), 'manifest':manifest_name,
                'source_commit':manifest.get('source_commit'),
                'zip_sha256':sha256(path.read_bytes()).hexdigest(),
                'crc':'ok', 'payload_sha256':'ok'}

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archive', type=Path)
    args=parser.parse_args()
    try:
        print(json.dumps(check(args.archive), ensure_ascii=False, indent=2))
    except Exception as exc:
        print(f'VERIFICA FALLITA: {exc}', file=sys.stderr)
        return 1
    return 0

if __name__ == '__main__':
    sys.exit(main())

