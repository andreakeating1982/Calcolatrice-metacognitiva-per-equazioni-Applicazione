"""Clonazione sicura con fixture sintetiche; nessuna chiave o database reale."""
from hashlib import sha256
import importlib.util
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

SCRIPTS = Path(__file__).resolve().parents[1]


def load(name, file):
    spec = importlib.util.spec_from_file_location(name, file)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


clone = load('test_clona_equazioni', SCRIPTS / 'clona-app.py')
exporter = load('test_esporta_equazioni', SCRIPTS / 'export-verified.py')


class CloneSafety(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        self.source = self.root / 'source'
        self.source.mkdir()
        for name in sorted(set(exporter.REQUIRED) | {'src/components/EquationClone.tsx', '.gitignore'}):
            p = self.source / name
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_bytes(('fixture sintetica ' + name + '\n').encode())
        # Il modulo usato dal clone è reale e funziona anche dalla copia test.
        shutil.copy2(SCRIPTS / 'export-verified.py', self.source / 'scripts' / 'export-verified.py')
        (self.source / '.env.example').write_text('DATABASE_URL=\nEASY_PEASY_API_KEY=\n')
        (self.source / '.gitignore').write_text('.env\nnode_modules/\nprivate-extra.txt\n')
        self.records = []
        for path in sorted(self.source.rglob('*')):
            if path.is_file():
                data = path.read_bytes()
                self.records.append({'path':path.relative_to(self.source).as_posix(), 'size':len(data), 'sha256':sha256(data).hexdigest()})
        self.write_manifest()
        # File aggiunti dopo il manifest: non devono mai essere copiati.
        (self.source / '.env').write_text('EASY_PEASY_API_KEY=fixture_local_secret_1234567890\n')
        (self.source / 'private-extra.txt').write_text('non esportare')
        (self.source / 'node_modules').mkdir()
        (self.source / 'node_modules' / 'inutili.js').write_text('non copiare')
        self.dest = self.root / 'clone'

    def tearDown(self):
        self.tmp.cleanup()

    def write_manifest(self):
        doc = {'format':1, 'source_commit':'fixture', 'archive_prefix':'widget', 'files':self.records}
        (self.source / 'MANIFEST-SHA256.json').write_text(json.dumps(doc), encoding='utf-8')

    def test_identical_code_and_no_private_data(self):
        result = clone.clone(self.source, self.dest, 'identica')
        self.assertEqual(result['file_copiati'], len(self.records))
        for record in self.records:
            self.assertEqual((self.dest / record['path']).read_bytes(), (self.source / record['path']).read_bytes())
        self.assertTrue((self.dest / 'MANIFEST-SHA256.json').is_file())
        for path in ['.env', 'node_modules', 'private-extra.txt', '.git', 'BRIEF-VARIANTE.md']:
            self.assertFalse((self.dest / path).exists(), path)

    def test_three_variants_only_add_brief(self):
        for scope in ('matematica', 'geometria', 'fisica'):
            dest = self.root / ('variante-' + scope)
            result = clone.clone(self.source, dest, scope)
            brief = (dest / 'BRIEF-VARIANTE.md').read_text(encoding='utf-8')
            self.assertEqual(result['stato_variante'], 'ancora da sviluppare')
            self.assertIn('NON è ancora implementata', brief)
            self.assertIn(scope.upper(), brief)
            self.assertEqual((dest / 'src/components/EquationClone.tsx').read_bytes(),
                             (self.source / 'src/components/EquationClone.tsx').read_bytes())

    def test_tampering_refused_before_destination_creation(self):
        (self.source / 'README.md').write_text('sorgente alterata')
        with self.assertRaisesRegex(ValueError, 'diverso dal manifest'):
            clone.clone(self.source, self.dest, 'identica')
        self.assertFalse(self.dest.exists())

    def test_existing_destination_is_never_overwritten(self):
        self.dest.mkdir()
        sentinel = self.dest / 'documento-utente.txt'
        sentinel.write_text('non modificare')
        with self.assertRaisesRegex(ValueError, 'esiste già'):
            clone.clone(self.source, self.dest, 'identica')
        self.assertEqual(sentinel.read_text(), 'non modificare')

    def test_destination_cannot_be_inside_source(self):
        with self.assertRaisesRegex(ValueError, 'esterna'):
            clone.clone(self.source, self.source / 'sottocartella', 'identica')
        self.assertFalse((self.source / 'sottocartella').exists())

    def test_path_traversal_and_secrets_are_refused(self):
        for invalid in ('../outside.txt', '/tmp/outside.txt', '.env', 'node_modules/a.js'):
            payload = b'fixture'
            self.records.append({'path':invalid, 'size':len(payload), 'sha256':sha256(payload).hexdigest()})
            self.write_manifest()
            with self.assertRaises(ValueError, msg=invalid):
                clone.clone(self.source, self.dest, 'identica')
            self.assertFalse(self.dest.exists())
            self.records.pop()

    def test_missing_required_file_is_refused(self):
        self.records = [r for r in self.records if r['path'] != 'src/lib/equationPdf.ts']
        self.write_manifest()
        with self.assertRaisesRegex(ValueError, 'Sorgente incompleta'):
            clone.clone(self.source, self.dest, 'identica')
        self.assertFalse(self.dest.exists())

    def test_duplicate_manifest_record_is_refused(self):
        self.records.append(self.records[0].copy())
        self.write_manifest()
        with self.assertRaisesRegex(ValueError, 'duplicato'):
            clone.clone(self.source, self.dest, 'identica')
        self.assertFalse(self.dest.exists())

    def test_symlink_is_refused(self):
        target = self.source / 'README.md'
        # Rimuovere solo il file sintetico appena creato per questa fixture.
        target.unlink()
        target.symlink_to(self.root / 'outside.txt')
        with self.assertRaisesRegex(ValueError, 'simbolico'):
            clone.clone(self.source, self.dest, 'identica')
        self.assertFalse(self.dest.exists())

    def test_git_source_clean_and_dirty(self):
        # Tutto avviene in una repository sintetica nuova, non in quella dell'utente.
        (self.source / 'MANIFEST-SHA256.json').unlink()
        subprocess.run(['git', 'init', '-q', str(self.source)], check=True)
        subprocess.run(['git', '-C', str(self.source), 'config', 'user.email', 'fixture@example.test'], check=True)
        subprocess.run(['git', '-C', str(self.source), 'config', 'user.name', 'Fixture'], check=True)
        subprocess.run(['git', '-C', str(self.source), 'add', '-A'], check=True)
        subprocess.run(['git', '-C', str(self.source), 'commit', '-q', '-m', 'fixture'], check=True)
        result = clone.clone(self.source, self.dest, 'identica')
        self.assertIn('Git pulito', result['origine'])
        self.assertFalse((self.dest / '.git').exists())
        self.assertFalse((self.dest / '.env').exists())
        self.assertFalse((self.source / 'scripts/__pycache__').exists(), 'Il clone non deve sporcare la sorgente')
        (self.source / 'file-non-tracciato.txt').write_text('nuovo')
        with self.assertRaisesRegex(ValueError, 'non è pulita'):
            clone.clone(self.source, self.root / 'altro-clone', 'identica')
        self.assertFalse((self.root / 'altro-clone').exists())


if __name__ == '__main__':
    unittest.main()

