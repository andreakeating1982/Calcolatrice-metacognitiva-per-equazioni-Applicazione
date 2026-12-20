"""Test locali degli strumenti ZIP; solo fixture create temporaneamente."""
from hashlib import sha256
import importlib.util
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
import warnings
from unittest.mock import patch
from zipfile import ZipFile, ZipInfo

SCRIPTS = Path(__file__).resolve().parents[1]

def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module

exporter = load('exporter', SCRIPTS / 'export-verified.py')
verifier = load('verifier', SCRIPTS / 'verify-archive.py')
cornice = load('cornice', SCRIPTS / 'genera-cornice-font-inline.py')

class ArchiveSafety(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.path = Path(self.tmp.name) / 'fixture.zip'
        self.payloads = {name: ('fixture ' + name).encode() for name in verifier.REQUIRED}

    def tearDown(self):
        self.tmp.cleanup()

    def make(self, *, omit=None, tamper=None, extra=None, duplicate=False, unsafe=None, symlink=None):
        source = {k: v for k, v in self.payloads.items() if k != omit}
        manifest = {'format':1, 'archive_prefix':'widget', 'source_commit':'synthetic',
                    'files':[{'path':name,'size':len(data),'sha256':sha256(data).hexdigest()} for name,data in source.items()]}
        with warnings.catch_warnings():
            warnings.simplefilter('ignore', UserWarning)
            with ZipFile(self.path, 'w') as z:
                for name, data in source.items():
                    z.writestr('widget/' + name, b'alterato' if tamper == name else data)
                if extra: z.writestr('widget/' + extra, 'non nel manifest')
                if unsafe: z.writestr(unsafe, 'fuori cartella')
                if symlink:
                    link=ZipInfo('widget/' + symlink); link.external_attr = 0o120777 << 16
                    z.writestr(link, '/etc/none')
                if duplicate: z.writestr('widget/README.md', source['README.md'])
                z.writestr('widget/MANIFEST-SHA256.json', json.dumps(manifest))

    def test_exclusion_rules(self):
        self.assertIsNone(exporter.exclusion('.env.example'))
        for path in ['.env', '.env.production', '.dev.vars', 'node_modules/a.js', '.output/a', 'secret.pem', 'test.sqlite']:
            self.assertIsNotNone(exporter.exclusion(path), path)

    def test_empty_examples_only(self):
        exporter.verify_payload('.env.example', b'DATABASE_URL=\nEASY_PEASY_API_KEY=\n', set())
        with self.assertRaises(RuntimeError):
            exporter.verify_payload('.env.example', b'DATABASE_URL=not-empty\n', set())

    def test_scans_known_secret_without_printing(self):
        marker = b'local-secret-' + b'A' * 30
        with self.assertRaises(RuntimeError):
            exporter.verify_payload('fixture.txt', b'prefix ' + marker, {marker})

    def test_scans_recognisable_secret_pattern(self):
        marker = b'sk' + b'-' + b'A' * 30
        with self.assertRaises(RuntimeError):
            exporter.verify_payload('fixture.txt', marker, set())

    def test_cornice_accepts_new_https_domain(self):
        original = cornice.MODELLO.read_text(encoding='utf-8')
        new_url = 'https://widget-fisica-test.onrender.com/'
        old_url = 'https://widget-metacognitivo-equazioni.easy-peasy.site/'
        self.assertIn(old_url, original)
        template = Path(self.tmp.name) / 'template.html'
        template.write_text(original.replace(old_url, new_url), encoding='utf-8')
        with patch.object(cornice, 'MODELLO', template):
            result = cornice.build()
        self.assertIn("var APP_URL = '" + new_url + "';", result)
        self.assertEqual(result.count('data:font/woff2;base64,'), 2)

    def test_cornice_cli_after_domain_change(self):
        # Esercita davvero i comandi documentati su una mini-copia isolata.
        root = Path(self.tmp.name) / 'app'
        for folder in ['scripts', 'cornice-dinamica', 'public/fonts']:
            (root / folder).mkdir(parents=True, exist_ok=True)
        shutil.copy2(SCRIPTS / 'genera-cornice-font-inline.py', root / 'scripts')
        for source in cornice.FONT.values():
            shutil.copy2(source, root / 'public/fonts')
        old = 'https://widget-metacognitivo-equazioni.easy-peasy.site/'
        new = 'https://widget-fisica-test.onrender.com/'
        (root / 'cornice-dinamica/embed-equazioni-template.html').write_text(
            cornice.MODELLO.read_text(encoding='utf-8').replace(old, new), encoding='utf-8')
        command = [sys.executable, 'scripts/genera-cornice-font-inline.py']
        subprocess.run(command, cwd=root, check=True, capture_output=True)
        subprocess.run(command + ['--check'], cwd=root, check=True, capture_output=True)
        generated = (root / 'cornice-dinamica/embed-equazioni-dedicata.html').read_text(encoding='utf-8')
        self.assertIn("var APP_URL = '" + new + "';", generated)
        self.assertEqual(generated.count('data:font/woff2;base64,'), 2)

    def test_cornice_rejects_unsafe_domain(self):
        template = Path(self.tmp.name) / 'template.html'
        template.write_text(cornice.MODELLO.read_text(encoding='utf-8').replace(
            'https://widget-metacognitivo-equazioni.easy-peasy.site/', 'javascript:alert(1)'), encoding='utf-8')
        with patch.object(cornice, 'MODELLO', template), self.assertRaises(ValueError):
            cornice.build()

    def test_valid(self):
        self.make()
        result=verifier.check(self.path)
        self.assertEqual(result['payload_files'], len(verifier.REQUIRED))
        self.assertEqual(result['payload_sha256'],'ok')

    def test_tampering(self):
        self.make(tamper='README.md')
        with self.assertRaises(ValueError): verifier.check(self.path)

    def test_extra_file(self):
        self.make(extra='other.txt')
        with self.assertRaises(ValueError): verifier.check(self.path)

    def test_missing_required(self):
        self.make(omit='RENDER.md')
        with self.assertRaises(ValueError): verifier.check(self.path)

    def test_unsafe_path(self):
        self.make(unsafe='widget/../outside.txt')
        with self.assertRaises(ValueError): verifier.check(self.path)

    def test_duplicate(self):
        self.make(duplicate=True)
        with self.assertRaises(ValueError): verifier.check(self.path)

    def test_symlink(self):
        self.make(symlink='link')
        with self.assertRaises(ValueError): verifier.check(self.path)

if __name__ == '__main__':
    unittest.main()

