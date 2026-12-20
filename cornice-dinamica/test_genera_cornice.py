#!/usr/bin/env python3
"""Test stdlib per cornice-dinamica/genera-cornice.py (nessuna rete, nessun effetto sul repo)."""

import importlib.util
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
_spec = importlib.util.spec_from_file_location("genera_cornice", HERE / "genera-cornice.py")
assert _spec and _spec.loader
gc = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(gc)


class TestGeneraCornice(unittest.TestCase):
    def test_check_modello_proporzioni(self):
        rep = gc.verifica_html(
            gc.TEMPLATE.read_text(encoding="utf-8"),
            atteso_url=gc.DONOR_URL,
            atteso_titolo=gc.DONOR_TITLE,
            attesa_famiglia=gc.DONOR_FONT,
        )
        self.assertTrue(rep["ok"])
        self.assertEqual(rep["righe"], 612)
        self.assertEqual(rep["famiglia_font"], "OpenDyslexicProporzioniCornice")

    def test_genera_cornice_equazioni_cdn(self):
        html_eq = gc.genera_contenuto(
            url="https://widget-metacognitivo-equazioni.easy-peasy.site",
            titolo="CALCOLATRICE METACOGNITIVA PER EQUAZIONI",
            famiglia_font="OpenDyslexicEquazioniCornice",
        )
        self.assertIn("var APP_URL = 'https://widget-metacognitivo-equazioni.easy-peasy.site/';", html_eq)
        self.assertIn("font-family: 'OpenDyslexicEquazioniCornice';", html_eq)
        self.assertIn("type: 'labvisivo:fullscreen'", html_eq)
        self.assertIn("position: sticky;", html_eq)
        self.assertIn("flex: 1 0 auto;", html_eq)
        self.assertIn("congelatoFino = 0;", html_eq)
        self.assertIn('allow="microphone"', html_eq)
        self.assertNotIn("widget-metacognitivo-proporzioni", html_eq)
        self.assertNotIn("OpenDyslexicProporzioniCornice", html_eq)
        self.assertNotIn("Codice 16", html_eq)

    def test_schermo_intero_resiste_al_selettore_di_file(self):
        """19/12/2026: CARICA UNA FOTO apre una finestra del sistema e il browser chiude lo schermo intero: la cornice resta a tutto schermo."""
        html_eq = gc.genera_contenuto(
            url="https://widget-metacognitivo-equazioni.easy-peasy.site",
            titolo="CALCOLATRICE METACOGNITIVA PER EQUAZIONI",
            famiglia_font="OpenDyslexicEquazioniCornice",
        )
        for ago in (
            ".lf-cornice.lf-fs-finto {",
            "position: fixed;",
            "e.data.type === 'labvisivo:picker'",
            "e.data.type === 'labvisivo:gesture'",
            "finto: fsFinto",
            "uscitaVolontaria",
            "document.hasFocus()",
            "function entraFullscreen()",
        ):
            self.assertIn(ago, html_eq)
        # i controlli storici restano: filtro e.source, token, messaggio di schermo intero per istanza
        self.assertIn("var attivo = fsEl === cornice;", html_eq)
        self.assertIn("document.addEventListener('fullscreenchange', notificaFullscreen);", html_eq)
        rep = gc.verifica_html(html_eq, escludi_residui_donatore=True, richiedi_selettore=True)
        self.assertTrue(rep["schermo_intero_resiste_al_selettore"])
        # il donatore (Proporzioni) NON si tocca
        self.assertNotIn("lf-fs-finto", gc.TEMPLATE.read_text(encoding="utf-8"))
        # una cornice senza la patch non passa la verifica richiesta
        with self.assertRaises(ValueError):
            gc.verifica_html(gc.TEMPLATE.read_text(encoding="utf-8"), richiedi_selettore=True)

    def test_cornice_equazioni_senza_schermo_intero_e_con_ripresa(self):
        """20/12/2026: il Codice 2 (Equazioni) ha perso per sempre il pulsante SCHERMO INTERO e riprende il calcolo al ritorno con
        «indietro». Non è più l'output del generatore (che resta per le altre app, con lo schermo intero): è mantenuta a mano."""
        attuale = (HERE / "embed-equazioni-dedicata.html").read_text(encoding="utf-8")
        rep = gc.verifica_html(
            attuale,
            atteso_url="https://widget-metacognitivo-equazioni.easy-peasy.site/",
            atteso_titolo="CALCOLATRICE METACOGNITIVA PER EQUAZIONI",
            attesa_famiglia="OpenDyslexicEquazioniCornice",
            escludi_residui_donatore=True,
            senza_schermo_intero=True,
        )
        self.assertTrue(rep["ok"])
        self.assertFalse(rep["fullscreen_labvisivo"])
        self.assertTrue(rep["senza_schermo_intero"])
        self.assertTrue(rep["ripresa_al_ritorno"])
        for parola in ("fullscreen", "schermo intero", "lf-fs-finto", "labvisivo:picker", "labvisivo:gesture"):
            self.assertNotIn(parola, attuale.lower(), f"{parola!r} non deve comparire nemmeno nei commenti della cornice di Equazioni")
        # il profilo con lo schermo intero NON la accetta: non va scambiata per una cornice generata
        with self.assertRaises(ValueError):
            gc.verifica_html(attuale, escludi_residui_donatore=True)

    def test_profilo_senza_schermo_intero_rifiuta_il_pulsante_ma_non_i_commenti(self):
        attuale = (HERE / "embed-equazioni-dedicata.html").read_text(encoding="utf-8")
        # un commento che racconta la rimozione NON è un pulsante
        con_commento = attuale.replace("<script>", "<script>\n/* nessuno schermo intero (fullscreen): eliminato il 20/12/2026 */", 1)
        self.assertNotEqual(con_commento, attuale)
        self.assertTrue(gc.verifica_html(con_commento, senza_schermo_intero=True)["ok"])
        # codice che lo riporta: rifiutato
        con_codice = attuale.replace("<script>", "<script>\nvar fsx = document.documentElement.requestFullscreen;", 1)
        with self.assertRaises(ValueError) as ctx:
            gc.verifica_html(con_codice, senza_schermo_intero=True)
        self.assertIn("fullscreen", str(ctx.exception).lower())
        # il generatore (per le altre app) produce ancora lo schermo intero: il profilo nuovo lo rifiuta
        html_con = gc.genera_contenuto(
            url="https://widget-metacognitivo-equazioni.easy-peasy.site/",
            titolo="CALCOLATRICE METACOGNITIVA PER EQUAZIONI",
            famiglia_font="OpenDyslexicEquazioniCornice",
        )
        with self.assertRaises(ValueError):
            gc.verifica_html(html_con, senza_schermo_intero=True)
        # senza la ripresa al ritorno la cornice non passa
        senza_ripresa = attuale.replace("'&ripresa=1'", "''")
        self.assertNotEqual(senza_ripresa, attuale)
        with self.assertRaises(ValueError) as ctx2:
            gc.verifica_html(senza_ripresa, senza_schermo_intero=True)
        self.assertIn("ripresa", str(ctx2.exception).lower())
        # il profilo senza schermo intero e la richiesta del selettore di file sono incompatibili
        with self.assertRaises(ValueError):
            gc.verifica_html(attuale, senza_schermo_intero=True, richiedi_selettore=True)

    def test_codice_della_cornice_e_solo_ascii(self):
        """Blogger non decodifica le entità dentro <script>: il codice (non i commenti) deve restare ASCII."""
        import re
        html_eq = (HERE / "embed-equazioni-dedicata.html").read_text(encoding="utf-8")
        js = re.search(r"<script>(.*?)</script>", html_eq, re.S).group(1)
        codice = re.sub(r"/\*.*?\*/", "", js, flags=re.S)
        codice = re.sub(r"(?m)(^|\s)//[^\n]*$", "", codice)   # commenti di riga (anche dopo il codice); «https://» non ha spazi davanti
        self.assertEqual(sorted({c for c in codice if ord(c) > 127}), [])

    def test_genera_cornice_espressioni_cdn_e_app(self):
        html_es = gc.genera_contenuto(
            url="https://espressioni-monomi-polinomi.easy-peasy.site/",
            titolo="WIDGET METACOGNITIVO PER IL CALCOLO DI ESPRESSIONI",
            famiglia_font="OpenDyslexicEspressioniCornice",
            font_source="app",
        )
        self.assertIn("var APP_URL = 'https://espressioni-monomi-polinomi.easy-peasy.site/';", html_es)
        self.assertIn(
            "https://espressioni-monomi-polinomi.easy-peasy.site/fonts/OpenDyslexic-Regular-v2.woff2",
            html_es,
        )
        self.assertIn("font-family: 'OpenDyslexicEspressioniCornice';", html_es)
        self.assertNotIn("widget-metacognitivo-proporzioni", html_es)

    def test_rifiuta_famiglia_generica_opendyslexic(self):
        with self.assertRaises(ValueError):
            gc.genera_contenuto(
                url="https://widget-metacognitivo-equazioni.easy-peasy.site/",
                titolo="CALCOLATRICE METACOGNITIVA PER EQUAZIONI",
                famiglia_font="OpenDyslexic",
            )

    def test_rifiuta_url_non_https_senza_flag_locale(self):
        with self.assertRaises(ValueError):
            gc.genera_contenuto(
                url="http://localhost:3000/",
                titolo="TEST LOCALE EQUAZIONI",
                famiglia_font="OpenDyslexicTestCornice",
            )
        # Con allow_http_locale invece funziona per prove locali
        html_loc = gc.genera_contenuto(
            url="http://localhost:3000/",
            titolo="TEST LOCALE EQUAZIONI",
            famiglia_font="OpenDyslexicTestCornice",
            allow_http_locale=True,
        )
        self.assertIn("var APP_URL = 'http://localhost:3000/';", html_loc)

    def test_cli_genera_e_verifica(self):
        with tempfile.TemporaryDirectory() as td:
            out = Path(td) / "embed-equazioni-nuova.html"
            res = subprocess.run(
                [
                    sys.executable,
                    str(HERE / "genera-cornice.py"),
                    "--url",
                    "https://widget-metacognitivo-equazioni.easy-peasy.site/",
                    "--titolo",
                    "CALCOLATRICE METACOGNITIVA PER EQUAZIONI",
                    "--famiglia-font",
                    "OpenDyslexicEquazioniCornice",
                    "--out",
                    str(out),
                ],
                capture_output=True,
                text=True,
                check=True,
            )
            self.assertIn('"ok": true', res.stdout)
            self.assertTrue(out.is_file())
            ver = subprocess.run(
                [
                    sys.executable,
                    str(HERE / "genera-cornice.py"),
                    "--verifica",
                    str(out),
                    "--url",
                    "https://widget-metacognitivo-equazioni.easy-peasy.site/",
                ],
                capture_output=True,
                text=True,
                check=True,
            )
            self.assertIn('"fullscreen_labvisivo": true', ver.stdout)
            self.assertIn('"schermo_intero_resiste_al_selettore": true', ver.stdout)

    def test_cli_verifica_la_cornice_di_equazioni_senza_schermo_intero(self):
        ver = subprocess.run(
            [
                sys.executable,
                str(HERE / "genera-cornice.py"),
                "--verifica",
                str(HERE / "embed-equazioni-dedicata.html"),
                "--url",
                "https://widget-metacognitivo-equazioni.easy-peasy.site/",
                "--senza-schermo-intero",
            ],
            capture_output=True,
            text=True,
            check=True,
        )
        self.assertIn('"senza_schermo_intero": true', ver.stdout)
        self.assertIn('"fullscreen_labvisivo": false', ver.stdout)
        self.assertIn('"ripresa_al_ritorno": true', ver.stdout)
        # senza il flag la stessa cornice NON passa (non deve tornare a essere richiesta con lo schermo intero)
        senza_flag = subprocess.run(
            [
                sys.executable,
                str(HERE / "genera-cornice.py"),
                "--verifica",
                str(HERE / "embed-equazioni-dedicata.html"),
                "--url",
                "https://widget-metacognitivo-equazioni.easy-peasy.site/",
            ],
            capture_output=True,
            text=True,
        )
        self.assertNotEqual(senza_flag.returncode, 0)


if __name__ == "__main__":
    unittest.main()
