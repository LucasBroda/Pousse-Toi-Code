# Serveur Serre Autonome (Raspberry Pi Zero 2 W)

Base locale SQLite, réception des relevés de l'ESP32 et application web « Pousse-toi ».
Python 3 et sa bibliothèque standard uniquement : rien à installer, aucune requête vers Internet.

Responsable : Valentin Delattre. Format des échanges : `00_context/04_contrat_esp32_pi.md` (v0).

## Fichiers

| Fichier | Rôle |
|---|---|
| `config.py` | Toutes les valeurs réglables : port, chemin de la base, seuils envoyés à l'ESP32 |
| `serveur.py` | Serveur HTTP sur le port 8000 |
| `releve.py` | Lecture et contrôle d'un relevé JSON |
| `base.py` | Table `releves`, lecture, copie hebdomadaire |
| `application.py` | Application Pousse-toi : profil de contraintes, culture de chaque bac, mesures de démo |
| `page/` | Application web : `index.html`, `style.css`, `app.js` (écrans), `plantes.js` (catalogue), `recommandation.js` (moteur), `germain.js` (guide), `polices/` (Manrope et JetBrains Mono, licence OFL) |
| `simuler_esp32.py` | Envoie de faux relevés pour tester sans la serre |
| `tests/` | Tests automatiques |

## Routes

| Route | Pour | Réponse |
|---|---|---|
| `POST /api/releves` | ESP32 (contrat) | `200 {"ok": true}`, ou `400` si JSON illisible ou horodatage invalide |
| `GET /api/config` | ESP32 (contrat) | Seuils et réglages d'arrosage (valeurs provisoires de D-30) ; `plant` = plant du bac A |
| `GET /` et `GET /<chemin>` | Téléphone | Page web et ses fichiers (`page/`, sous-dossiers compris, rien en dehors) |
| `GET /api/releves/dernier` | Page web | Dernier relevé et son ancienneté en secondes |
| `GET /api/releves?limite=N` | Page web | N derniers relevés, 288 par défaut (24 h), 2016 au plus |
| `GET /api/historique?periode=24h` ou `7j` | Page web | Points des courbes : chaque relevé sur 24 h, moyenne par heure sur 7 jours, fenêtre calée sur le dernier relevé |
| `GET /api/plants` / `POST /api/plants` | Page web | Plant de chaque bac ; `{"bac": "A", "plant": "radis"}` pour le changer |
| `GET /api/etat` | Page web | Profil de contraintes et culture de chaque bac |
| `POST /api/profil` | Page web | `{"temperature": "froid\|tempere\|chaud", "temps": "semaine\|plusieurs\|jour", "lumiere": "sud\|est_ouest\|nord", "absences": "rarement\|quelques_jours\|longues"}` |
| `POST /api/cultures` | Page web | `{"bac": "A", "etape": "semis\|en_cours", "plante": "salade", "variete": "...", "date": "AAAA-MM-JJ", "stade": "jeunes\|developpes\|recolte"}` ; `"plante": null` vide le bac. Salade ou radis met aussi à jour `plant_bac_<bac>` (donc `GET /api/config`) ; une autre plante le remet au plant par défaut |

Application web Pousse-toi (`page/`), qui remplace la page v1 et répond aux trois souhaits de la cliente (D-32) :

- **Ma culture** : semis ou culture en cours, bac par bac ; plante (17 au catalogue) et variété.
- **Mon logement** puis **Cultures pour toi** : profil de contraintes (température, temps, lumière, absences) et recommandations conseillées, avec précautions ou déconseillées, avec la raison, selon les limites de la serre (46,4 cm, environ 15 cm de terre, pas d'éclairage).
- **État de la serre** : voyants, gestes à faire, humidité des bacs avec le seuil, air, lumière, courbes sur 24 h.
- Accueil animé, fiches plantes, conseils par bac (calendrier du semis, seuils D-30 affichés comme provisoires).
- **Germain**, guide en bas à droite : visite guidée de toute l'application (mode démo isolé, rien n'est écrit en base) et réponses préparées. Ce n'est pas une IA : tout est calculé dans la page, sans Internet.

Salade à couper et radis sont les cultures validées (D-31) ; les 15 autres fiches de `page/plantes.js` sont à valider par Lucas Manche. Tant que la base n'a reçu aucun relevé, `/api/releves/dernier` et `/api/historique` renvoient des mesures simulées avec `"source": "demo"`, et la page affiche « Démo » (`MESURES_DEMO` dans `config.py`, `False` pour couper). Les textes provisoires de la page v1 (`textes.js`) sont repris dans `app.js` ; ton : tutoiement, comme la maquette du 19/11/2026 (P-15 à trancher).

Comportement :

- Un champ absent ou mal typé est enregistré à `NULL` et noté dans le journal du serveur ; le reste du relevé est gardé.
- Un relevé renvoyé deux fois par l'ESP32 (même `horodatage` et même `sequence`) n'est enregistré qu'une fois, avec la réponse `200` dans les deux cas.
- Une copie de la base est écrite dans `donnees/sauvegardes/` au démarrage puis tous les 7 jours. Les 4 dernières sont gardées.

## Essai sur un PC

```bash
python serveur.py
```

Dans un autre terminal :

```bash
python simuler_esp32.py --historique 288
```

Puis ouvrir http://localhost:8000.

Tests :

```bash
python -m unittest discover -s tests -v
node --test tests/test_recommandation.cjs   # moteur de recommandation de la page (Node.js, facultatif)
```

## Installation sur le Raspberry Pi

1. Copier le dossier `serveur/` depuis le PC (remplacer `<utilisateur>` et `<nom-d-hote>`) :

   ```bash
   scp -r serveur <utilisateur>@<nom-d-hote>.local:~/serre-autonome/
   ```

2. Essai manuel sur le Pi, puis ouvrir `http://<nom-d-hote>.local:8000` depuis le téléphone :

   ```bash
   cd ~/serre-autonome/serveur && python3 serveur.py
   ```

3. Démarrage automatique :

   ```bash
   sed -i "s/UTILISATEUR/$USER/g" serre-serveur.service
   sudo cp serre-serveur.service /etc/systemd/system/
   sudo systemctl enable --now serre-serveur
   journalctl -u serre-serveur -f
   ```

4. Récupérer une copie de la base sur le PC (une fois par semaine, la carte microSD peut lâcher) :

   ```bash
   scp <utilisateur>@<nom-d-hote>.local:~/serre-autonome/serveur/donnees/sauvegardes/*.db .
   ```

## Points à surveiller

- **Heure du Pi.** Le Pi Zero 2 W n'a pas d'horloge sauvegardée : sans Internet, son heure est fausse après une coupure de courant. Seuls `recu_le` et la date des copies en dépendent. La page calcule l'ancienneté du relevé avec l'heure du téléphone et `horodatage` (DS3231), qui restent justes.
- **Réseau.** Point d'accès Wi-Fi créé par le Pi, proposé pour P-06 : voir `RESEAU.md`.
- **Seuils.** Les valeurs de `config.py` sont celles de D-30, provisoires. P-08 reste ouvert (Lucas Manche).
