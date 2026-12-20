#!/usr/bin/env python3
"""Copia completa e isolata della sorgente per IA, senza credenziali né dati.

Uso dalla cartella estratta dallo ZIP o da una repository Git pulita:
  python3 scripts/clona-app.py --dest ../mia-copia --scopo identica
  python3 scripts/clona-app.py --dest ../nuova-fisica --scopo fisica

La variante contiene ancora il widget per equazioni: il BRIEF-VARIANTE.md è
un incarico di sviluppo, non un risolutore di problemi già implementato.
Non pubblica, non accede a database e non modifica la sorgente. La cartella
richiesta non deve esistere; su errore non vengono cancellati file creati.
"""
from __future__ import annotations

import argparse
import hashlib
import importlib.util
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parent.parent
SCOPI = {
    'matematica': ('PROBLEMI DI MATEMATICA', 'problemi aritmetici con quantità esplicite e conversioni semplici'),
    'geometria': ('PROBLEMI DI GEOMETRIA', 'perimetro e area del rettangolo con lunghezze note'),
    'fisica': ('PROBLEMI ED ESERCIZI DI FISICA', 'moto rettilineo uniforme e seconda legge della dinamica'),
}


def load_exporter(root: Path):
    path = root / 'scripts' / 'export-verified.py'
    if not path.is_file() or path.is_symlink():
        raise ValueError('Manca lo strumento di esportazione affidabile della sorgente.')
    spec = importlib.util.spec_from_file_location('widget_export_verified', path)
    if spec is None or spec.loader is None:
        raise ValueError('Impossibile caricare lo strumento di esportazione.')
    mod = importlib.util.module_from_spec(spec)
    # Il controllo della sorgente non deve creare __pycache__ né sporcare Git.
    previous = sys.dont_write_bytecode
    try:
        sys.dont_write_bytecode = True
        spec.loader.exec_module(mod)
    finally:
        sys.dont_write_bytecode = previous
    return mod


def safe_path(root: Path, name: str, exporter):
    if not isinstance(name, str) or not name or '\\' in name or '\x00' in name:
        raise ValueError('Percorso non valido nell’elenco dei file.')
    pure = PurePosixPath(name)
    if pure.is_absolute() or '..' in pure.parts or name != pure.as_posix():
        raise ValueError(f'Percorso non sicuro: {name}')
    reason = exporter.exclusion(name)
    if reason:
        raise ValueError(f'File non consentito nel clone: {name}')
    current = root
    for part in pure.parts:
        current = current / part
        if current.is_symlink():
            raise ValueError(f'Collegamento simbolico non consentito: {name}')
    if not current.is_file() or not current.resolve().is_relative_to(root):
        raise ValueError(f'File mancante o esterno alla sorgente: {name}')
    return current


def inventory(root: Path, exporter):
    """Preferisce il manifest dell'archivio, altrimenti usa solo Git pulito."""
    manifest_path = root / 'MANIFEST-SHA256.json'
    expected = {}
    if manifest_path.is_symlink():
        raise ValueError('Il manifest non può essere un collegamento simbolico.')
    if manifest_path.is_file():
        manifest = json.loads(manifest_path.read_text(encoding='utf-8'))
        records = manifest.get('files')
        if not isinstance(records, list) or not records:
            raise ValueError('Manifest assente o senza file validi.')
        for record in records:
            if not isinstance(record, dict):
                raise ValueError('Voce del manifest non valida.')
            name, digest, size = record.get('path'), record.get('sha256'), record.get('size')
            if not isinstance(name, str) or name in expected:
                raise ValueError('Percorso duplicato o non valido nel manifest.')
            if not isinstance(digest, str) or not re.fullmatch(r'[a-f0-9]{64}', digest):
                raise ValueError('SHA-256 non valido nel manifest.')
            if not isinstance(size, int) or isinstance(size, bool) or size < 0:
                raise ValueError('Dimensione non valida nel manifest.')
            expected[name] = (size, digest)
        origin = f"manifest; commit {manifest.get('source_commit', 'non indicato')}"
    else:
        try:
            git_root = subprocess.check_output(['git', '-C', str(root), 'rev-parse', '--show-toplevel'], stderr=subprocess.DEVNULL).decode().strip()
            if Path(git_root).resolve() != root:
                raise ValueError('La sorgente deve essere la radice della repository.')
            dirty = subprocess.check_output(['git', '-C', str(root), 'status', '--porcelain=v1', '--untracked-files=all'])
            if dirty.strip():
                raise ValueError('La repository non è pulita: salvare prima un checkpoint senza eliminare file.')
            raw = subprocess.check_output(['git', '-C', str(root), 'ls-files', '-z'])
            names = [name for name in raw.decode().split('\0') if name]
            expected = {name: None for name in names if not exporter.exclusion(name)}
            commit = subprocess.check_output(['git', '-C', str(root), 'rev-parse', 'HEAD']).decode().strip()
            origin = f'Git pulito; commit {commit}'
        except (subprocess.CalledProcessError, FileNotFoundError) as exc:
            raise ValueError('Serve lo ZIP estratto con manifest oppure una repository Git pulita.') from exc
    missing = set(exporter.REQUIRED) - set(expected)
    if missing:
        raise ValueError('Sorgente incompleta: ' + ', '.join(sorted(missing)))
    return expected, origin, manifest_path.is_file()


def variant_brief(scope: str) -> str:
    title, example = SCOPI[scope]
    return f'''# Brief della nuova variante — {title}

**Stato iniziale:** questa cartella è una copia del widget per equazioni. La
variante per problemi NON è ancora implementata, testata o pubblicata. Non
usare l'indirizzo, la cornice, le credenziali o il database dell'app sorgente.

## Incarico all'agente IA

1. Leggi `AGENTS.md`, `ADATTARE.md`, `docs/GUIDA-CLONAZIONE-PROBLEMI.md`,
   `FILOSOFIA-DSA.md`, `ACCESSIBILITA.md`, `REBUILD.md` e `RENDER.md`.
2. Concorda livello, destinatari, famiglie ammesse e unità. Esempio minimo:
   **{example}**. Chiedi chiarimenti per enunciati o dati ambigui.
3. Implementa modello, validazione, motore deterministico e percorso guidato
   specifici del dominio: il solo titolo/prompt non risolve i problemi.
4. Conserva interfaccia, accessibilità, input multipli, un calcolo per box,
   risposta volontaria reversibile, progresso blu e PDF fedele ai soli passi
   confermati; non anticipare risposte visibili o vocali. Adegua i testi.
5. Per geometria/fisica definisci grandezze, dimensioni, unità e conversioni
   verificabili; conserva segni, ipotesi e condizioni. Non inventare dati.
6. Verifica esattezza, equivalenze, unità, input errati, non anticipazione,
   PDF parziale/completo, accessibilità, mobile e iframe con dati fittizi;
   distingui IA simulata da quella reale e chiedi revisione a un docente.
7. Prepara repository, ambiente e database nuovi solo se necessari; aggiorna
   URL della cornice e chiavi di storage. Condividi prima una preview e attendi
   consenso esplicito successivo prima di qualsiasi deploy in produzione.

Riferimento tecnico e casi di prova per ogni materia sono nella guida dedicata.
'''


def clone(source: Path, destination: Path, scope: str):
    root = source.resolve(strict=True)
    if not root.is_dir():
        raise ValueError('La sorgente non è una cartella.')
    parent = destination.parent.resolve(strict=True)
    dest = parent / destination.name
    if not destination.name or os.path.lexists(dest):
        raise ValueError('La cartella destinazione esiste già: scegline una nuova.')
    if dest.is_relative_to(root) or root.is_relative_to(dest):
        raise ValueError('La destinazione deve essere esterna e separata dalla sorgente.')
    exporter = load_exporter(root)
    expected, origin, has_manifest = inventory(root, exporter)
    if scope != 'identica' and 'BRIEF-VARIANTE.md' in expected:
        raise ValueError('La sorgente contiene già BRIEF-VARIANTE.md: non lo sovrascrivo.')
    secrets = exporter.known_secrets(root)
    snapshots = {}
    # Prima di creare qualunque destinazione verificare tutti i file.
    for name in sorted(expected):
        src = safe_path(root, name, exporter)
        data = src.read_bytes()
        exporter.verify_payload(name, data, secrets)
        digest = hashlib.sha256(data).hexdigest()
        if expected[name] is not None and expected[name] != (len(data), digest):
            raise ValueError(f'File diverso dal manifest: {name}')
        snapshots[name] = digest
    dest.mkdir()  # Solo destinazione nuova; mai svuotare o sostituire file.
    for name, digest in snapshots.items():
        src = safe_path(root, name, exporter)
        output = dest.joinpath(*PurePosixPath(name).parts)
        output.parent.mkdir(parents=True, exist_ok=True)
        with src.open('rb') as reader, output.open('xb') as writer:
            shutil.copyfileobj(reader, writer, length=1024 * 1024)
        shutil.copymode(src, output)
        if hashlib.sha256(output.read_bytes()).hexdigest() != digest:
            raise ValueError(f'Copia non identica: {name}; la cartella parziale non è stata eliminata.')
    if has_manifest:
        with manifest_path_open(root) as reader, (dest / 'MANIFEST-SHA256.json').open('xb') as writer:
            shutil.copyfileobj(reader, writer)
    if scope != 'identica':
        (dest / 'BRIEF-VARIANTE.md').write_text(variant_brief(scope), encoding='utf-8')
    return {'destinazione': str(dest), 'file_copiati': len(snapshots), 'origine': origin,
            'scopo': scope, 'dati_credenziali_database': 'non copiati',
            'stato_variante': 'ancora da sviluppare' if scope != 'identica' else 'copia del codice sorgente',
            'pubblicazione': 'nessuna'}


def manifest_path_open(root: Path):
    path = root / 'MANIFEST-SHA256.json'
    if path.is_symlink() or not path.is_file():
        raise ValueError('Il manifest è stato modificato durante la copia.')
    return path.open('rb')


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--dest', type=Path, required=True, help='Cartella nuova, esterna alla sorgente')
    parser.add_argument('--scopo', choices=['identica', 'matematica', 'geometria', 'fisica'], default='identica')
    parser.add_argument('--source', type=Path, default=ROOT, help='Radice dello ZIP estratto o repository Git pulita')
    args = parser.parse_args()
    try:
        print(json.dumps(clone(args.source, args.dest, args.scopo), ensure_ascii=False, indent=2))
    except (OSError, ValueError, RuntimeError, json.JSONDecodeError) as exc:
        print(f'CLONAZIONE INTERROTTA: {exc}', file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    raise SystemExit(main())

