"""Tests de l'application Pousse-toi (profil, cultures, démo).
Lancement : python -m unittest discover -s tests"""
import json
import re
import sys
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import application  # noqa: E402
import base         # noqa: E402
import config       # noqa: E402
import serveur      # noqa: E402
from test_serveur import EXEMPLE_CONTRAT  # noqa: E402


class TestApplication(unittest.TestCase):
    def setUp(self):
        self._mesures_demo = config.MESURES_DEMO
        config.MESURES_DEMO = True
        self.dossier = tempfile.TemporaryDirectory()
        self.chemin_base = Path(self.dossier.name) / "serre.db"
        self.serveur = serveur.creer_serveur("127.0.0.1", 0, self.chemin_base)
        self.url = f"http://127.0.0.1:{self.serveur.server_address[1]}"
        threading.Thread(target=self.serveur.serve_forever, daemon=True).start()

    def tearDown(self):
        self.serveur.shutdown()
        self.serveur.server_close()
        self.dossier.cleanup()
        config.MESURES_DEMO = self._mesures_demo

    def requete(self, chemin, corps=None, brut=None):
        donnees = brut if brut is not None else (json.dumps(corps).encode() if corps is not None else None)
        req = urllib.request.Request(self.url + chemin, data=donnees, headers={"Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=5) as r:
                return r.status, json.loads(r.read())
        except urllib.error.HTTPError as e:
            return e.code, json.loads(e.read())

    def plants(self):
        with base.ouvrir(self.chemin_base) as connexion:
            return base.lire_plants(connexion, config.PLANTS_PAR_DEFAUT)

    def test_etat_vide(self):
        self.assertEqual(self.requete("/api/etat"), (200, {"profil": {}, "cultures": {"A": None, "B": None}}))

    def test_profil_enregistre_et_refuse(self):
        statut, d = self.requete("/api/profil", {"temperature": "tempere", "temps": "semaine", "lumiere": "est_ouest"})
        self.assertEqual((statut, d["profil"]["lumiere"]), (200, "est_ouest"))
        self.assertEqual(self.requete("/api/etat")[1]["profil"]["temps"], "semaine")
        for mauvais in ({"temperature": "tiede"}, {"couleur": "vert"}, [1, 2]):
            self.assertEqual(self.requete("/api/profil", mauvais)[0], 400, mauvais)
        self.assertEqual(self.requete("/api/profil", brut=b"pas du json")[0], 400)

    def test_culture_salade_ou_radis_suit_le_plant_envoye_a_l_esp32(self):
        statut, d = self.requete("/api/cultures", {"bac": "A", "etape": "semis", "plante": "radis",
                                                   "variete": "  Cherry   Belle ", "date": "2026-11-13"})
        self.assertEqual(statut, 200)
        self.assertEqual(d["cultures"]["A"], {"etape": "semis", "plante": "radis", "variete": "Cherry Belle", "date": "2026-11-13"})
        self.assertEqual(self.plants(), {"A": "radis", "B": "radis"})
        # GET /api/config envoie le plant du bac A (contrat v0).
        with urllib.request.urlopen(self.url + "/api/config", timeout=5) as r:
            self.assertEqual(json.loads(r.read())["plant"], "radis")

    def test_plante_hors_d31_et_bac_vide_reviennent_au_plant_par_defaut(self):
        self.requete("/api/cultures", {"bac": "A", "etape": "semis", "plante": "radis"})
        statut, d = self.requete("/api/cultures", {"bac": "A", "etape": "en_cours", "plante": "basilic", "stade": "developpes"})
        self.assertEqual((statut, d["cultures"]["A"]["stade"]), (200, "developpes"))
        self.assertEqual(self.plants()["A"], "salade")
        self.requete("/api/cultures", {"bac": "B", "etape": "semis", "plante": "salade"})
        statut, d = self.requete("/api/cultures", {"bac": "B", "plante": None})
        self.assertEqual((statut, d["cultures"]["B"]), (200, None))
        self.assertEqual(self.plants()["B"], "radis")

    def test_compatible_avec_post_api_plants(self):
        self.requete("/api/plants", {"bac": "A", "plant": "radis"})
        self.requete("/api/cultures", {"bac": "A", "etape": "semis", "plante": "salade"})
        with base.ouvrir(self.chemin_base) as connexion:
            cles = [l["cle"] for l in connexion.execute("SELECT cle FROM reglages WHERE cle LIKE 'plant_bac_%'")]
        self.assertEqual(cles, ["plant_bac_a"])          # une seule clé, même casse que base.py
        self.assertEqual(self.plants()["A"], "salade")

    def test_culture_autre_et_refus(self):
        self.assertEqual(self.requete("/api/cultures", {"bac": "A", "etape": "semis", "plante": "autre"})[0], 400)
        statut, d = self.requete("/api/cultures", {"bac": "A", "etape": "semis", "plante": "autre", "plante_libre": "Oseille"})
        self.assertEqual((statut, d["cultures"]["A"]["plante_libre"]), (200, "Oseille"))
        for corps in ({"bac": "C", "etape": "semis", "plante": "radis"},
                      {"bac": "A", "etape": "recolte", "plante": "radis"},
                      {"bac": "A", "etape": "semis", "plante": "Radis!"},
                      {"bac": "A", "etape": "semis", "plante": "radis", "date": "13/11/2026"},
                      {"bac": "A", "etape": "en_cours", "plante": "radis", "stade": "vieux"},
                      {"bac": "A", "etape": "semis", "plante": "radis", "variete": "x" * 61}):
            self.assertEqual(self.requete("/api/cultures", corps)[0], 400, corps)

    def test_demo_tant_que_la_base_est_vide_puis_vrais_releves(self):
        d = self.requete("/api/releves/dernier")[1]
        self.assertEqual(d["source"], "demo")
        self.assertRegex(d["releve"]["horodatage"], r"^\d{4}-\d\d-\d\dT\d\d:\d\d:00Z$")
        h = self.requete("/api/historique")[1]
        self.assertEqual((h["source"], len(h["points"])), ("demo", 97))
        self.assertEqual(set(h["points"][0]), {"horodatage", *application.COLONNES_COURBES})
        self.assertEqual(self.requete("/api/releves", EXEMPLE_CONTRAT)[0], 200)
        d = self.requete("/api/releves/dernier")[1]
        self.assertEqual((d["source"], d["releve"]["sol_a_humidite_pct"]), ("serre", 46.5))
        self.assertEqual(self.requete("/api/historique")[1]["source"], "serre")

    def test_releve_simule_jour_et_nuit(self):
        nuit = application.releve_simule(datetime(2026, 12, 1, 22, 0, tzinfo=timezone.utc))
        midi = application.releve_simule(datetime(2026, 12, 1, 11, 45, tzinfo=timezone.utc))
        self.assertEqual((nuit["lumiere_lux"], nuit["voyant_lumiere"]), (0, "ok"))
        self.assertGreater(midi["lumiere_lux"], 2000)
        self.assertEqual(application.heure_paris(datetime(2026, 7, 1, 11, 0, tzinfo=timezone.utc)).hour, 13)

    def test_page_sans_requete_exterieure(self):
        for f in serveur.DOSSIER_PAGE.glob("*.*"):
            if f.suffix in (".html", ".css", ".js"):
                texte = f.read_text(encoding="utf-8")
                self.assertIsNone(re.search(r"(src|href|url)\s*[=(]\s*[\"']?(https?:)?//", texte), f.name)
        germain = (serveur.DOSSIER_PAGE / "germain.js").read_text(encoding="utf-8")
        self.assertNotIn("fetch(", germain)
        self.assertIn("pas une intelligence artificielle", germain)


if __name__ == "__main__":
    unittest.main()
