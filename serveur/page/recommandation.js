// Pousse-toi — moteur de recommandation (souhait 3 de la cliente, D-32).
//
// Chaque plante est confrontée à deux familles de critères :
//   - les limites fixes de la serre : hauteur sous le couvercle, 15 cm de terre,
//     pas d'éclairage (D-05) ;
//   - le profil de l'utilisateur : température, lumière, temps, absences.
// Niveau d'un critère : 0 favorable, 1 précaution, 2 déconseillé, 3 impossible.
// Le statut d'une plante est le pire niveau de ses critères, pour sa meilleure
// variété. Fonctions pures : testées par tests/test_recommandation.cjs.
(function (racine, fabrique) {
  if (typeof module === "object" && module.exports) module.exports = fabrique(require("./plantes.js"));
  else racine.RECO = fabrique(racine.PLANTES);
})(this, function (D) {
  "use strict";
  const { SERRE, PROFIL } = D;

  const STATUTS = [
    { id: "conseillee", libelle: "Conseillée", court: "Conseillée" },
    { id: "precaution", libelle: "Possible, avec précautions", court: "Précautions" },
    { id: "deconseillee", libelle: "Déconseillée ici", court: "Déconseillée" },
    { id: "impossible", libelle: "Impossible dans la serre", court: "Impossible" },
  ];
  const POIDS = [0, 1, 10, 100];
  const fr = n => String(n).replace(".", ",");
  const P = c => c.il || "elle";
  const minus = t => t.charAt(0).toLowerCase() + t.slice(1);

  function choix(axe, id) {
    return PROFIL[axe].choix.find(c => c.id === id) || null;
  }

  function estHiver(jour) {
    const mois = (jour || new Date()).getMonth();
    return mois >= 10 || mois <= 1; // novembre à février
  }

  function caracteristiques(plante, variete) {
    return Object.assign({}, plante, (variete && variete.surcharge) || {});
  }

  // --- Limites de la serre ------------------------------------------------
  function critereHauteur(c) {
    const [bas, haut] = c.hauteur, place = SERRE.hauteur_feuillage_cm;
    const taille = `${bas} à ${haut} cm adulte`;
    if (bas > SERRE.hauteur_interieure_cm)
      return { critere: "hauteur", famille: "serre", niveau: 3, texte: `Dépasse la hauteur de la serre : ${taille} pour ${fr(SERRE.hauteur_interieure_cm)} cm intérieurs.` };
    if (bas > place)
      return { critere: "hauteur", famille: "serre", niveau: 2, texte: `Hauteur trop grande : ${taille}, il reste environ ${place} cm au-dessus de la terre.` };
    if (haut > place)
      return { critere: "hauteur", famille: "serre", niveau: 1, texte: `Peut atteindre ${haut} cm : à couper ou pincer pour rester sous le couvercle (environ ${place} cm).` };
    return { critere: "hauteur", famille: "serre", niveau: 0, texte: `Tient sous le couvercle : ${taille}.` };
  }

  function critereRacines(c) {
    const r = c.racines, terre = SERRE.terre_cm;
    if (r > terre + 5)
      return { critere: "racines", famille: "serre", niveau: 2, texte: `Racines de ${r} cm pour environ ${terre} cm de terre.` };
    if (r > terre)
      return { critere: "racines", famille: "serre", niveau: 1, texte: `Racines un peu à l'étroit dans ${terre} cm de terre (${r} cm).` };
    return { critere: "racines", famille: "serre", niveau: 0, texte: `Se contente de ${terre} cm de terre.` };
  }

  // --- Profil -------------------------------------------------------------
  function critereTemperature(c, profil) {
    const piece = choix("temperature", profil.temperature);
    if (!piece) return null;
    const t = piece.centre, { min, opt, max } = c.temp;
    const base = { critere: "temperature", famille: "profil" };
    if (t >= opt[0] && t <= opt[1])
      return { ...base, niveau: 0, texte: `Aime ta température (${minus(piece.libelle)}).` };
    if (t < opt[0])
      return t < min
        ? { ...base, niveau: 2, texte: `Trop froid chez toi : ${P(c)} demande au moins ${min} °C, idéalement ${opt[0]} à ${opt[1]} °C.` }
        : { ...base, niveau: 1, texte: `Un peu frais : ${P(c)} pousse plus lentement sous ${opt[0]} °C.` };
    return t > max
      ? { ...base, niveau: 2, texte: `Trop chaud chez toi : au-dessus de ${max} °C, ${P(c)} ${c.chaud}.` }
      : { ...base, niveau: 1, texte: `Un peu chaud : au-dessus de ${opt[1]} °C, ${P(c)} ${c.chaud}.` };
  }

  function critereLumiere(c, profil, jour) {
    const fenetre = choix("lumiere", profil.lumiere);
    if (!fenetre) return null;
    const hiver = estHiver(jour);
    const dispo = fenetre.niveau - (hiver ? 0.5 : 0);
    const manque = c.lumiere - dispo;
    const ou = fenetre.libelle.replace("Fenêtre ", "une fenêtre ").replace("ou pièce sombre", "ou une pièce sombre");
    const base = { critere: "lumiere", famille: "profil" };
    if (hiver && c.type === "fruit" && c.lumiere >= 3)
      return { ...base, niveau: 2, texte: `En hiver, les jours sont trop courts pour faire des fruits sans éclairage (D-05), même avec ${minus(ou)}. À tenter d'avril à septembre.` };
    if (manque <= 0)
      return { ...base, niveau: 0, texte: `Assez de lumière avec ${minus(ou)}${hiver ? ", même en hiver" : ""}.` };
    if (manque <= 1)
      return { ...base, niveau: 1, texte: `Lumière un peu juste${hiver ? " en hiver" : ""} : pousse plus lente. Garde la serre contre la vitre.` };
    return { ...base, niveau: 2, texte: `Demande ${c.lumiere >= 3 ? "du plein soleil" : "beaucoup de lumière"} : sans éclairage dans la serre (D-05), ${minus(ou)} ne suffit pas${hiver ? " en hiver" : ""}.` };
  }

  function critereTemps(c, profil) {
    const temps = choix("temps", profil.temps);
    if (!temps) return null;
    const base = { critere: "temps", famille: "profil" };
    if (c.entretien <= 1)
      return { ...base, niveau: 0, texte: `La serre arrose seule ; il te reste à ${c.entretien_texte} : quelques minutes par semaine.` };
    const ecart = c.entretien - temps.niveau;
    if (ecart <= 0) return { ...base, niveau: 0, texte: `Ton temps suffit pour ${c.entretien_texte}.` };
    if (ecart === 1) return { ...base, niveau: 1, texte: `Demande un peu plus de temps que prévu : ${c.entretien_texte}.` };
    return { ...base, niveau: 2, texte: `Demande du temps : ${c.entretien_texte}. Peu compatible avec quelques minutes par semaine.` };
  }

  function critereAbsences(c, profil) {
    if (profil.absences !== "longues") return null;
    const base = { critere: "absences", famille: "profil" };
    if (c.fenetre === "courte")
      return { ...base, niveau: 1, texte: `Récolte à faire dans les jours où la plante est prête : ${c.fenetre_texte}. À semer au retour d'une absence.` };
    if (c.entretien >= 3)
      return { ...base, niveau: 1, texte: `Supporte mal plus d'une semaine sans soins (${c.entretien_texte}).` };
    return { ...base, niveau: 0, texte: "Supporte tes absences : la serre arrose seule, réservoir plein." };
  }

  function evaluerVariete(plante, variete, profil, jour) {
    const c = caracteristiques(plante, variete);
    const criteres = [
      critereHauteur(c), critereRacines(c),
      critereTemperature(c, profil), critereLumiere(c, profil, jour),
      critereTemps(c, profil), critereAbsences(c, profil),
    ].filter(Boolean);
    const niveau = Math.max(0, ...criteres.map(k => k.niveau));
    const score = criteres.reduce((s, k) => s + POIDS[k.niveau], 0);
    return { variete: variete ? variete.nom : null, niveau, score, criteres, c };
  }

  // Évalue une plante pour un profil : meilleure variété, variétés à éviter.
  function evaluer(plante, profil, jour) {
    profil = profil || {};
    const base = evaluerVariete(plante, null, profil, jour);
    const varietes = (plante.varietes || []).map(v => evaluerVariete(plante, v, profil, jour));
    const meilleure = varietes.reduce((m, v) => (!m || v.niveau < m.niveau || (v.niveau === m.niveau && v.score < m.score) ? v : m), null);
    // Variété conseillée seulement si elle change le verdict de la plante.
    const varieteConseillee = meilleure && meilleure.niveau < base.niveau ? meilleure : null;
    const retenue = varieteConseillee || base;
    const aEviter = varietes.filter(v => v.niveau >= 2 && v.niveau > retenue.niveau);
    return {
      plante, niveau: retenue.niveau, statut: STATUTS[retenue.niveau],
      score: retenue.score, criteres: retenue.criteres,
      varieteConseillee: varieteConseillee && varieteConseillee.variete,
      aEviter: aEviter.map(v => ({ nom: v.variete, raison: pireCritere(v).texte })),
      varietes, base,
    };
  }

  function pireCritere(evaluation) {
    return evaluation.criteres.reduce((a, b) => (b.niveau > a.niveau ? b : a), evaluation.criteres[0]);
  }

  // Raisons à montrer sur une carte : les freins d'abord, puis les atouts.
  function raisons(evaluation, nombre) {
    const tri = evaluation.criteres.slice().sort((a, b) => b.niveau - a.niveau);
    const freins = tri.filter(k => k.niveau > 0);
    const ordre = ["temps", "lumiere", "temperature", "absences", "racines", "hauteur"];
    const atouts = tri.filter(k => k.niveau === 0).sort((a, b) => ordre.indexOf(a.critere) - ordre.indexOf(b.critere));
    return (evaluation.niveau === 0 ? atouts : freins.concat(atouts)).slice(0, nombre || 3);
  }

  function classer(plantes, profil, jour) {
    return plantes.map(p => evaluer(p, profil, jour)).sort((a, b) =>
      a.niveau - b.niveau || (b.plante.validee ? 1 : 0) - (a.plante.validee ? 1 : 0) || a.score - b.score
      || a.plante.nom.localeCompare(b.plante.nom, "fr"));
  }

  // Évaluation d'une culture choisie (souhaits 1 et 2) : ajoute l'étape.
  function evaluerCulture(plante, culture, profil, jour) {
    const variete = (plante.varietes || []).find(v => v.nom === culture.variete) || null;
    const e = evaluerVariete(plante, variete, profil || {}, jour);
    const c = e.c;
    if (culture.etape === "semis" && c.semis_note)
      e.criteres.push({ critere: "etape", famille: "culture", niveau: 1, texte: c.semis_note });
    if (culture.etape === "en_cours" && c.repiquage === false && culture.stade !== "recolte")
      e.criteres.push({ critere: "etape", famille: "culture", niveau: 1, texte: "Supporte mal le repiquage : s'il est déjà dans le bac, laisse-le en place ; sinon, sème-le directement dans le bac." });
    e.niveau = Math.max(0, ...e.criteres.map(k => k.niveau));
    e.statut = STATUTS[e.niveau];
    return e;
  }

  // Calendrier d'un semis : levée et fenêtre de récolte.
  function calendrier(c, dateSemis) {
    if (!dateSemis) return null;
    const j0 = new Date(dateSemis + "T12:00:00");
    if (isNaN(j0)) return null;
    const plus = n => new Date(j0.getTime() + n * 86400000);
    return {
      semis: j0, leveeDebut: plus(c.levee[0]), leveeFin: plus(c.levee[1]),
      recolteDebut: plus(c.recolte[0]), recolteFin: plus(c.recolte[1]),
      fin: c.recolte[1],
    };
  }

  return { STATUTS, evaluer, evaluerVariete, evaluerCulture, classer, raisons, calendrier, caracteristiques, estHiver, choix };
});
