"""Application Pousse-toi : profil de contraintes, cultures par bac, démo.

Trois souhaits de la cliente (D-32), servis par serveur.py :
  - semis ou culture en cours, bac par bac ;
  - plante et variété ;
  - profil de contraintes (température, temps, lumière, absences), à partir
    duquel la page calcule ses recommandations (page/recommandation.js).
Profil et cultures sont gardés dans la table `reglages` (clés `profil` et
`culture_bac_<bac>`, valeurs JSON). Choisir la salade ou le radis met aussi à
jour `plant_bac_<bac>`, que GET /api/config envoie à l'ESP32.

Tant que la base n'a reçu aucun relevé, la page affiche des mesures simulées,
signalées « Démo » (config.MESURES_DEMO).
Bibliothèque standard uniquement (D-33).
"""
import json
import math
import re
from datetime import date, datetime, timedelta, timezone

import base
import config

IDENTIFIANT = re.compile(r"^[a-z0-9_]{1,40}$")
FORMAT_UTC = "%Y-%m-%dT%H:%M:%SZ"
COLONNES_COURBES = ("sol_a_humidite_pct", "sol_b_humidite_pct", "air_temperature_c",
                    "air_humidite_pct", "lumiere_lux", "arrosage_ml", "ventilateur_actif")


class Refus(ValueError):
    """Requête de la page refusée (réponse 400)."""


# --- Réglages ------------------------------------------------------------
def _lire(connexion, cle):
    ligne = connexion.execute("SELECT valeur FROM reglages WHERE cle = ?", (cle,)).fetchone()
    return json.loads(ligne["valeur"]) if ligne else None


def _ecrire(connexion, cle, valeur):
    connexion.execute(
        "INSERT INTO reglages (cle, valeur) VALUES (?, ?) "
        "ON CONFLICT(cle) DO UPDATE SET valeur = excluded.valeur",
        (cle, json.dumps(valeur, ensure_ascii=False)))


def _effacer(connexion, cle):
    connexion.execute("DELETE FROM reglages WHERE cle = ?", (cle,))


def lire_etat(connexion):
    return {
        "profil": _lire(connexion, "profil") or {},
        "cultures": {bac: _lire(connexion, f"culture_bac_{bac.lower()}") for bac in config.PLANTS_PAR_DEFAUT},
    }


def ecrire_profil(connexion, profil):
    _ecrire(connexion, "profil", profil)


def ecrire_culture(connexion, bac, culture):
    """culture None : bac vidé. Le plant envoyé à l'ESP32 suit le choix quand
    la serre le connaît (D-31) ; sinon il revient au plant par défaut (D-26)."""
    if culture is None:
        _effacer(connexion, f"culture_bac_{bac.lower()}")
    else:
        _ecrire(connexion, f"culture_bac_{bac.lower()}", culture)
    if culture is not None and culture["plante"] in config.PLANTS_DISPONIBLES:
        base.ecrire_plant(connexion, bac, culture["plante"])
    else:
        _effacer(connexion, f"plant_bac_{bac.lower()}")


# --- Validation ----------------------------------------------------------
def _texte_court(valeur, nom):
    if valeur in (None, ""):
        return None
    if not isinstance(valeur, str):
        raise Refus(f"{nom} : texte attendu")
    valeur = " ".join(valeur.split())
    if len(valeur) > config.LONGUEUR_TEXTE_MAX:
        raise Refus(f"{nom} : {config.LONGUEUR_TEXTE_MAX} caractères au plus")
    return valeur or None


def valider_profil(donnees):
    if not isinstance(donnees, dict):
        raise Refus("objet JSON attendu")
    inconnues = set(donnees) - set(config.PROFIL_CHOIX)
    if inconnues:
        raise Refus(f"clé inconnue : {', '.join(sorted(inconnues))}")
    profil = {}
    for cle, choix in config.PROFIL_CHOIX.items():
        valeur = donnees.get(cle)
        if valeur is None:
            continue
        if valeur not in choix:
            raise Refus(f"{cle} : {', '.join(choix)} attendu")
        profil[cle] = valeur
    return profil


def valider_culture(donnees):
    """Renvoie (bac, culture) ; culture None pour vider le bac."""
    if not isinstance(donnees, dict):
        raise Refus("objet JSON attendu")
    bac = donnees.get("bac")
    if bac not in config.PLANTS_PAR_DEFAUT:
        raise Refus('bac : "A" ou "B" attendu')
    plante = donnees.get("plante")
    if plante is None:
        return bac, None
    if not isinstance(plante, str) or not IDENTIFIANT.match(plante):
        raise Refus("plante : identifiant attendu (lettres minuscules, chiffres, _)")
    etape = donnees.get("etape")
    if etape not in config.ETAPES:
        raise Refus(f"etape : {', '.join(config.ETAPES)} attendu")
    culture = {"etape": etape, "plante": plante}
    if plante == "autre":
        libre = _texte_court(donnees.get("plante_libre"), "plante_libre")
        if not libre:
            raise Refus("plante_libre : nom de la plante attendu pour « autre »")
        culture["plante_libre"] = libre
    variete = _texte_court(donnees.get("variete"), "variete")
    if variete:
        culture["variete"] = variete
    if etape == "semis":
        jour = donnees.get("date")
        if jour not in (None, ""):
            try:
                date.fromisoformat(jour)
            except (TypeError, ValueError):
                raise Refus("date : format AAAA-MM-JJ attendu") from None
            culture["date"] = jour
    else:
        stade = donnees.get("stade")
        if stade not in (None, ""):
            if stade not in config.STADES:
                raise Refus(f"stade : {', '.join(config.STADES)} attendu")
            culture["stade"] = stade
    return bac, culture


# --- Mesures simulées (démo) ----------------------------------------------
def heure_paris(instant):
    """Heure de Paris sans dépendre de tzdata."""
    annee = instant.year

    def dernier_dimanche(mois):
        jour = datetime(annee, mois, 31, 1, tzinfo=timezone.utc)
        return jour - timedelta(days=(jour.weekday() + 1) % 7)

    ete = dernier_dimanche(3) <= instant < dernier_dimanche(10)
    return instant + timedelta(hours=2 if ete else 1)


def releve_simule(instant=None):
    """Relevé plausible au format de base.dernier, pour la démo."""
    instant = (instant or datetime.now(timezone.utc)).replace(microsecond=0)
    instant -= timedelta(seconds=instant.second % 60, minutes=instant.minute % 5)
    local = heure_paris(instant)
    heure = local.hour + local.minute / 60
    jour = instant.timestamp() / 86400
    lux = 0
    if 8.5 < heure < 17:      # jour court de décembre, fenêtre est ou ouest
        lux = round(5200 * math.sin(math.pi * (heure - 8.5) / 8.5) ** 1.4)
    # La terre sèche en moins d'un jour, puis la pompe du bac la remonte.
    sol_a = 63 - 22 * ((jour / 0.8) % 1)
    sol_b = 60 - 19 * ((jour / 0.62 + 0.4) % 1)
    temp = 18.6 + 1.8 * math.sin(2 * math.pi * (heure - 9) / 24)
    hum = 60 - 6 * math.sin(2 * math.pi * (heure - 9) / 24)
    jour_clair = 9 < heure < 16.5
    brut = lambda pct: round(3190 - (3190 - 900) * pct / 100)   # étalonnage du bac A (19/11)
    return {
        "id": None, "horodatage": instant.strftime(FORMAT_UTC), "recu_le": instant.strftime(FORMAT_UTC),
        "sequence": int(instant.timestamp() // 300) % 100000,
        "sol_a_brut": brut(sol_a), "sol_a_humidite_pct": round(sol_a, 1),
        "sol_b_brut": brut(sol_b), "sol_b_humidite_pct": round(sol_b, 1),
        "air_temperature_c": round(temp, 1), "air_humidite_pct": round(hum, 1), "air_pression_hpa": 1016.4,
        "lumiere_lux": lux, "ventilateur_actif": 1 if temp > 25 else 0, "arrosage_ml": 0,
        "voyant_eau": "ok", "voyant_lumiere": "alerte" if jour_clair and lux < 2000 else "ok", "voyant_chaleur": "ok",
    }


def historique_simule(heures=24, pas_min=15, fin=None):
    fin = (fin or datetime.now(timezone.utc)).replace(second=0, microsecond=0)
    points = []
    for i in range(heures * 60 // pas_min, -1, -1):
        r = releve_simule(fin - timedelta(minutes=i * pas_min))
        points.append({"horodatage": r["horodatage"], **{c: r[c] for c in COLONNES_COURBES}})
    return points
