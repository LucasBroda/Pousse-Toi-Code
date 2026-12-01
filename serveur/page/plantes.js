// Pousse-toi — limites de la serre, choix du profil et catalogue des plantes.
//
// Salade à couper et radis sont les cultures validées par la cliente (D-31) :
// la serre est réglée pour elles (seuils provisoires D-30). Les autres fiches
// servent aux recommandations (D-32) et sont À VALIDER par Lucas Manche
// (agronomie) avant le développement de janvier à mars 2027.
//
// Échelles : lumiere 1 = se contente d'une lumière douce, 1.5 = fenêtre claire,
// 2 = bonne lumière, 3 = plein soleil. entretien 1 = la serre suffit,
// 2 = gestes réguliers (pincer, éclaircir, ressemer), 3 = taille, tuteur ou
// pollinisation à la main. Hauteurs et racines en cm, températures en °C,
// durées en jours depuis le semis.
(function (racine, fabrique) {
  const donnees = fabrique();
  if (typeof module === "object" && module.exports) module.exports = donnees;
  else racine.PLANTES = donnees;
})(this, function () {
  "use strict";

  // Limites physiques de la serre (03_architecture.md, D-05, D-32, D-35).
  const SERRE = {
    hauteur_interieure_cm: 46.4,
    terre_cm: 15,
    // Place au-dessus de la terre : 46,4 cm moins environ 15 cm de terre.
    // Estimation, la hauteur exacte des bacs n'est pas relevée.
    hauteur_feuillage_cm: 31,
    eclairage: false,
    bacs: ["A", "B"],
  };

  // Profil de contraintes (souhait 3). Libellés repris de la maquette du 19/11/2026.
  const PROFIL = {
    temperature: {
      titre: "Température de la pièce",
      aide: "Là où sera la serre, en journée, l'hiver.",
      choix: [
        { id: "froid", libelle: "Moins de 16 °C", detail: "Pièce peu chauffée, entrée, véranda", plage: [10, 16], centre: 13 },
        { id: "tempere", libelle: "Entre 16 et 22 °C", detail: "Séjour ou chambre chauffés", plage: [16, 22], centre: 19 },
        { id: "chaud", libelle: "Plus de 22 °C", detail: "Pièce très chauffée, près d'un radiateur", plage: [22, 26], centre: 24 },
      ],
    },
    temps: {
      titre: "Temps que je peux y passer",
      aide: "La serre arrose et ventile seule ; il reste les gestes à la main.",
      choix: [
        { id: "semaine", libelle: "Quelques minutes par semaine", detail: "Un coup d'œil aux voyants, le réservoir", niveau: 1 },
        { id: "plusieurs", libelle: "Quelques minutes, plusieurs fois par semaine", detail: "Couper, éclaircir, pincer", niveau: 2 },
        { id: "jour", libelle: "Quelques minutes par jour", detail: "Tailler, tuteurer, polliniser", niveau: 3 },
      ],
    },
    lumiere: {
      titre: "Lumière près de la serre",
      aide: "La serre n'a pas d'éclairage : tout vient de la fenêtre.",
      choix: [
        { id: "sud", libelle: "Fenêtre plein sud", detail: "Soleil direct une bonne partie du jour", niveau: 3 },
        { id: "est_ouest", libelle: "Fenêtre est ou ouest", detail: "Soleil le matin ou le soir", niveau: 2 },
        { id: "nord", libelle: "Fenêtre nord ou pièce sombre", detail: "Jamais de soleil direct", niveau: 1 },
      ],
    },
    absences: {
      titre: "Mes absences",
      aide: "La serre arrose seule tant que le réservoir contient de l'eau.",
      choix: [
        { id: "rarement", libelle: "Je suis presque toujours là", detail: "Absences d'un jour ou deux" },
        { id: "quelques_jours", libelle: "Je pars parfois quelques jours", detail: "Week-ends, courtes vacances" },
        { id: "longues", libelle: "Je pars souvent plus d'une semaine", detail: "Déplacements, longues vacances" },
      ],
    },
  };

  const PLANTES = [
    {
      id: "salade", nom: "Salade à couper", type: "feuille", validee: true,
      resume: "Repousse après chaque coupe. La culture la plus simple pour la serre.",
      hauteur: [15, 25], racines: 12,
      temp: { min: 5, opt: [12, 20], max: 24 }, chaud: "monte en graine et devient amère",
      lumiere: 1.5, entretien: 1, entretien_texte: "couper les feuilles quand elles sont grandes",
      fenetre: "longue", recolte: [30, 50], levee: [4, 10], profondeur: "0,5 cm",
      repiquage: true,
      varietes: [
        { nom: "Feuille de chêne blonde", note: "Douce, tendre, repousse bien" },
        { nom: "Feuille de chêne rouge", note: "Plus colorée, un peu plus lente" },
        { nom: "Lollo rossa", note: "Frisée rouge, tient bien en intérieur" },
        { nom: "Batavia à couper", note: "Croquante, supporte un peu plus la chaleur", surcharge: { temp: { min: 5, opt: [12, 22], max: 26 } } },
        { nom: "Mesclun", note: "Mélange de jeunes pousses, récolte dès 3 semaines", surcharge: { recolte: [21, 40] } },
      ],
      semis: [
        "Sème en ligne ou à la volée, graines à 0,5 cm de profondeur, à peine recouvertes.",
        "Garde la terre humide jusqu'à la levée : les seuils de semis s'en chargent.",
        "Éclaircis à 5 cm entre plants quand les plantules ont 2 vraies feuilles, ou repique-les à ce stade.",
      ],
      culture: [
        "Laisse la serre gérer l'arrosage : elle arrose sous le seuil d'humidité du bac.",
        "Garde la serre au frais plutôt qu'au chaud : au-dessus de 24 °C, la salade monte en graine.",
      ],
      recolte_texte: "Coupe les grandes feuilles extérieures à 3 cm de la terre ; le cœur repousse. Trois à quatre coupes par semis.",
      signes: [
        ["Tige qui s'allonge, feuilles amères", "Trop chaud : éloigne la serre du radiateur, ouvre le couvercle par temps doux."],
        ["Plantules longues et pâles", "Manque de lumière : rapproche la serre de la fenêtre."],
        ["Feuilles molles malgré une terre humide", "Excès d'eau : signale-le, le seuil d'arrosage est peut-être trop haut."],
      ],
    },
    {
      id: "radis", il: "il", nom: "Radis", type: "racine", validee: true,
      resume: "Récolte en 4 à 6 semaines, se contente de 15 cm de terre.",
      hauteur: [10, 20], racines: 10,
      temp: { min: 4, opt: [10, 20], max: 22 }, chaud: "pousse en feuilles et devient piquant",
      lumiere: 2, entretien: 1, entretien_texte: "récolter à temps",
      fenetre: "courte", fenetre_texte: "au-delà, il devient creux et piquant",
      recolte: [25, 40], levee: [3, 7], profondeur: "1 cm",
      repiquage: false,
      varietes: [
        { nom: "Rond rose à bout blanc", note: "Classique, rapide, idéal en bac" },
        { nom: "18 jours", note: "Demi-long, le plus rapide", surcharge: { recolte: [20, 30], racines: 12 } },
        { nom: "Cherry Belle", note: "Rond rouge, reste ferme plus longtemps" },
        { nom: "Flamboyant", note: "Demi-long, doux", surcharge: { racines: 13 } },
        { nom: "Noir long d'hiver", note: "Racine de 20 à 25 cm, lente", surcharge: { racines: 25, recolte: [60, 90], fenetre: "longue" } },
        { nom: "Daïkon (radis japonais)", note: "Racine de plus de 30 cm", surcharge: { racines: 35, hauteur: [30, 45], recolte: [60, 90], fenetre: "longue" } },
      ],
      semis: [
        "Sème directement dans le bac, graines à 1 cm de profondeur, tous les 3 cm.",
        "Le radis supporte mal le repiquage : ne le sème pas en pot pour le déplacer ensuite.",
        "Éclaircis à 4 ou 5 cm quand les plantules ont leurs premières feuilles.",
      ],
      culture: [
        "Une terre régulièrement humide donne des radis tendres ; la serre arrose sous le seuil du bac.",
        "Garde la serre près de la fenêtre : sans lumière, il fait des feuilles et pas de racine.",
        "Pour en avoir tout le temps, ressème une ligne toutes les deux semaines.",
      ],
      recolte_texte: "Arrache-les quand le haut de la racine dépasse de la terre et fait la taille d'une bille, vers 4 semaines. N'attends pas : ils deviennent creux.",
      signes: [
        ["Beaucoup de feuilles, pas de racine", "Trop chaud ou trop sombre : serre au frais, plus près de la vitre."],
        ["Radis fendus", "Arrosage irrégulier après une période sèche : vérifie le réservoir."],
        ["Radis creux ou piquants", "Récolte trop tardive : arrache-les plus tôt au prochain semis."],
      ],
    },
    {
      id: "mache", nom: "Mâche", type: "feuille",
      resume: "Aime la fraîcheur et la lumière douce de l'hiver.",
      hauteur: [5, 10], racines: 8,
      temp: { min: 0, opt: [8, 16], max: 20 }, chaud: "lève mal et monte en graine",
      lumiere: 1, entretien: 1, entretien_texte: "couper les rosettes",
      fenetre: "longue", recolte: [50, 80], levee: [7, 14], profondeur: "0,5 cm", repiquage: true,
      varietes: [
        { nom: "Verte de Cambrai", note: "Petites feuilles rondes, très rustique" },
        { nom: "À grosse graine", note: "Feuilles plus grandes, pousse plus vite", surcharge: { recolte: [45, 70] } },
        { nom: "Coquille de Louviers", note: "Feuilles creusées en cuillère" },
      ],
      semis: ["Sème à la volée, recouvre de 0,5 cm de terre, tasse légèrement.", "La levée est lente (1 à 2 semaines) : patience."],
      culture: ["Une pièce fraîche lui convient mieux qu'un séjour chauffé.", "Pas besoin de plein soleil : une fenêtre claire suffit."],
      recolte_texte: "Coupe la rosette entière au ras de la terre quand elle a 6 à 8 feuilles.",
      signes: [["Rosettes qui s'allongent", "Trop chaud : la mâche préfère moins de 16 °C."]],
    },
    {
      id: "pousses", il: "la plante", nom: "Jeunes pousses", type: "feuille",
      resume: "Cresson, moutarde, pousses de pois : récolte en 1 à 2 semaines, même avec peu de lumière.",
      hauteur: [5, 12], racines: 4,
      temp: { min: 10, opt: [15, 22], max: 26 }, chaud: "pourrit plus vite",
      lumiere: 1, entretien: 1, entretien_texte: "couper et ressemer chaque semaine",
      fenetre: "courte", fenetre_texte: "à couper dans les quelques jours où elles sont prêtes",
      recolte: [7, 14], levee: [2, 4], profondeur: "en surface", repiquage: false,
      varietes: [
        { nom: "Cresson alénois", note: "Piquant, le plus facile" },
        { nom: "Moutarde", note: "Goût relevé, très rapide" },
        { nom: "Pousses de pois", note: "Sucrées, plus hautes", surcharge: { hauteur: [10, 20], recolte: [12, 20] } },
        { nom: "Pousses de radis", note: "Croquantes et piquantes" },
      ],
      semis: ["Sème serré à la surface de la terre, appuie sans recouvrir (pois : 1 cm).", "Récolte une partie du bac, ressème l'autre la semaine suivante."],
      culture: ["Elles se contentent de la lumière d'une fenêtre, même en hiver."],
      recolte_texte: "Coupe aux ciseaux au-dessus de la terre quand les premières feuilles sont ouvertes.",
      signes: [["Duvet blanc à la base", "Normal pour les poils racinaires ; une odeur de moisi indique un excès d'eau."]],
    },
    {
      id: "roquette", nom: "Roquette", type: "feuille",
      resume: "Pousse vite, goût poivré ; monte en graine au chaud.",
      hauteur: [20, 40], racines: 10,
      temp: { min: 5, opt: [10, 18], max: 24 }, chaud: "monte en graine en quelques jours",
      lumiere: 1.5, entretien: 1, entretien_texte: "couper les feuilles régulièrement",
      fenetre: "courte", fenetre_texte: "elle fleurit vite si on ne la coupe pas",
      recolte: [25, 40], levee: [3, 7], profondeur: "0,5 cm", repiquage: true,
      varietes: [
        { nom: "Roquette cultivée", note: "Grandes feuilles, rapide" },
        { nom: "Roquette sauvage", note: "Plus fine et plus piquante, plus lente, repousse longtemps", surcharge: { hauteur: [15, 30], recolte: [40, 60], fenetre: "longue" } },
      ],
      semis: ["Sème en ligne à 0,5 cm de profondeur.", "Éclaircis à 10 cm."],
      culture: ["Coupe souvent pour retarder la floraison.", "Évite les pièces chaudes."],
      recolte_texte: "Coupe les feuilles de 8 à 10 cm ; la plante repousse.",
      signes: [["Tige florale au centre", "Montée en graine : coupe-la, et garde la serre plus au frais."]],
    },
    {
      id: "epinard", il: "il", nom: "Épinard", type: "feuille",
      resume: "Plante de saison fraîche, à cueillir en jeunes feuilles.",
      hauteur: [15, 25], racines: 15,
      temp: { min: 4, opt: [10, 18], max: 22 }, chaud: "monte en graine",
      lumiere: 1.5, entretien: 1, entretien_texte: "cueillir les feuilles",
      fenetre: "longue", recolte: [40, 60], levee: [7, 14], profondeur: "2 cm", repiquage: false,
      varietes: [
        { nom: "Géant d'hiver", note: "Résiste bien au froid" },
        { nom: "Matador", note: "Feuilles épaisses, montée en graine tardive", surcharge: { temp: { min: 4, opt: [10, 20], max: 24 } } },
        { nom: "En jeunes pousses", note: "Récolte dès 4 semaines", surcharge: { recolte: [25, 35], hauteur: [8, 15] } },
      ],
      semis: ["Sème en place à 2 cm de profondeur, tous les 5 cm.", "Il se repique mal : sème directement dans le bac."],
      culture: ["Garde la terre fraîche et la pièce peu chauffée."],
      recolte_texte: "Cueille les feuilles extérieures une à une.",
      signes: [["Feuilles qui jaunissent", "Terre trop sèche ou trop chaude."]],
    },
    {
      id: "ciboulette", nom: "Ciboulette", type: "aromatique",
      resume: "Aromatique vivace, repousse après chaque coupe.",
      hauteur: [20, 30], racines: 10,
      temp: { min: 2, opt: [12, 22], max: 26 }, chaud: "jaunit",
      lumiere: 1.5, entretien: 1, entretien_texte: "couper les brins",
      fenetre: "longue", recolte: [60, 80], levee: [10, 15], profondeur: "0,5 cm", repiquage: true,
      varietes: [
        { nom: "Ciboulette commune", note: "Fine, goût doux d'oignon" },
        { nom: "Ciboulette de Chine (ail)", note: "Feuilles plates au goût d'ail, plus haute", surcharge: { hauteur: [25, 40] } },
      ],
      semis: ["Sème en touffes de quelques graines à 0,5 cm.", "La levée prend 10 à 15 jours."],
      culture: ["Coupe les fleurs pour garder des brins tendres."],
      recolte_texte: "Coupe les brins à 3 cm de la terre ; ils repoussent en deux semaines.",
      signes: [["Pointes jaunes", "Terre trop sèche ou trop chaude."]],
    },
    {
      id: "persil", il: "il", nom: "Persil", type: "aromatique",
      resume: "Indispensable en cuisine, mais lent à lever et à racine longue.",
      hauteur: [20, 40], racines: 20,
      temp: { min: 5, opt: [12, 22], max: 26 }, chaud: "souffre",
      lumiere: 1.5, entretien: 1, entretien_texte: "cueillir les tiges",
      fenetre: "longue", recolte: [70, 90], levee: [15, 30], profondeur: "1 cm", repiquage: false,
      semis_note: "Levée de 2 à 4 semaines : fais tremper les graines une nuit avant de semer.",
      varietes: [
        { nom: "Frisé", note: "Plus compact", surcharge: { hauteur: [15, 25] } },
        { nom: "Plat géant d'Italie", note: "Plus parfumé, plus haut" },
      ],
      semis: ["Fais tremper les graines une nuit, sème à 1 cm de profondeur.", "Garde la terre humide pendant les 2 à 4 semaines de levée."],
      culture: ["Cueille les tiges extérieures, laisse le cœur."],
      recolte_texte: "Coupe les tiges extérieures à la base.",
      signes: [["Rien ne lève après 3 semaines", "Normal pour le persil ; attends encore une semaine."]],
    },
    {
      id: "coriandre", nom: "Coriandre", type: "aromatique",
      resume: "Très parfumée, mais monte vite en graine.",
      hauteur: [30, 50], racines: 15,
      temp: { min: 5, opt: [12, 20], max: 24 }, chaud: "monte en graine en quelques jours",
      lumiere: 1.5, entretien: 2, entretien_texte: "ressemer toutes les 3 ou 4 semaines",
      fenetre: "courte", fenetre_texte: "elle fleurit vite",
      recolte: [40, 60], levee: [7, 14], profondeur: "1 cm", repiquage: false,
      varietes: [
        { nom: "Coriandre à feuilles", note: "Lente à monter en graine", surcharge: { hauteur: [25, 40] } },
        { nom: "Coriandre commune", note: "Pour les graines plutôt que les feuilles" },
      ],
      semis: ["Écrase légèrement les graines, sème en place à 1 cm."],
      culture: ["Garde la serre au frais ; ressème régulièrement."],
      recolte_texte: "Coupe les feuilles du bas quand la plante a 15 cm.",
      signes: [["Feuilles très fines en haut", "Elle monte en graine : récolte tout et ressème."]],
    },
    {
      id: "basilic", il: "il", nom: "Basilic", type: "aromatique",
      resume: "Veut de la chaleur et du soleil, deux choses rares l'hiver sans éclairage.",
      hauteur: [40, 60], racines: 15,
      temp: { min: 15, opt: [20, 28], max: 32 }, chaud: "souffre",
      lumiere: 3, entretien: 2, entretien_texte: "pincer les tiges pour qu'il ne fleurisse pas",
      fenetre: "longue", recolte: [50, 70], levee: [5, 10], profondeur: "en surface", repiquage: true,
      varietes: [
        { nom: "Grand vert (genovese)", note: "Le classique, haut" },
        { nom: "Fin vert nain", note: "Petites feuilles, boule compacte", surcharge: { hauteur: [15, 25] } },
        { nom: "Pourpre (Dark Opal)", note: "Feuilles violettes", surcharge: { hauteur: [30, 45] } },
        { nom: "Thaï", note: "Goût anisé, supporte mieux la chaleur", surcharge: { hauteur: [30, 45] } },
      ],
      semis: ["Sème en surface sur terre humide, sans recouvrir.", "Il lui faut plus de 20 °C pour lever."],
      culture: ["Pince les têtes au-dessus de la deuxième paire de feuilles.", "Plein soleil : fenêtre sud indispensable."],
      recolte_texte: "Cueille les feuilles du haut en pinçant la tige.",
      signes: [["Feuilles noires", "Trop froid : en dessous de 12 °C, il gèle sur pied."]],
    },
    {
      id: "menthe", nom: "Menthe", type: "aromatique",
      resume: "Facile en plant, mais envahit tout le bac.",
      hauteur: [30, 60], racines: 15,
      temp: { min: 5, opt: [15, 25], max: 30 }, chaud: "souffre",
      lumiere: 1.5, entretien: 2, entretien_texte: "couper souvent, elle étouffe ses voisines",
      fenetre: "longue", recolte: [60, 90], levee: [10, 20], profondeur: "en surface", repiquage: true,
      semis_note: "Semis lent et capricieux : un plant acheté ou une bouture est plus simple.",
      varietes: [
        { nom: "Menthe verte (douce)", note: "La plus courante" },
        { nom: "Menthe poivrée", note: "Plus forte en goût" },
      ],
      semis: ["Préfère une bouture ou un plant acheté : le semis est lent.", "Seule dans son bac : ses racines envahissent tout."],
      culture: ["Coupe souvent pour la garder sous le couvercle."],
      recolte_texte: "Coupe les tiges au-dessus d'une paire de feuilles.",
      signes: [["Tiges qui sortent du bac", "Elle s'étale : coupe les stolons."]],
    },
    {
      id: "carotte", nom: "Carotte", type: "racine",
      resume: "Possible en variété courte ou ronde, pas en carotte longue.",
      hauteur: [20, 30], racines: 20,
      temp: { min: 5, opt: [12, 20], max: 24 }, chaud: "pousse mal",
      lumiere: 2, entretien: 2, entretien_texte: "éclaircir les semis",
      fenetre: "longue", recolte: [70, 100], levee: [10, 20], profondeur: "1 cm", repiquage: false,
      varietes: [
        { nom: "Ronde de Paris", note: "Racine ronde de 4 à 6 cm, idéale en bac", surcharge: { racines: 8, recolte: [60, 80] } },
        { nom: "Chantenay", note: "Courte et trapue, 12 à 15 cm", surcharge: { racines: 15 } },
        { nom: "Nantaise", note: "Longue, 15 à 20 cm" },
        { nom: "Touchon", note: "Longue, 20 cm", surcharge: { racines: 22 } },
      ],
      semis: ["Sème en ligne à 1 cm, mélange les graines à du sable pour semer clair.", "Éclaircis à 4 cm : c'est le geste qui fait de belles racines."],
      culture: ["Terre régulièrement humide pour éviter qu'elles se fendent."],
      recolte_texte: "Arrache quand le collet fait 2 à 3 cm de diamètre.",
      signes: [["Racines fourchues", "Terre trop tassée ou caillouteuse."]],
    },
    {
      id: "fraisier", il: "il", nom: "Fraisier", type: "fruit",
      resume: "Demande soleil et pollinisation à la main en intérieur.",
      hauteur: [15, 30], racines: 20,
      temp: { min: 5, opt: [15, 25], max: 30 }, chaud: "souffre",
      lumiere: 3, entretien: 3, entretien_texte: "polliniser les fleurs au pinceau et couper les stolons",
      fenetre: "longue", recolte: [90, 120], levee: [15, 30], profondeur: "en surface", repiquage: true,
      semis_note: "Semis très long : pars d'un plant.",
      varietes: [
        { nom: "Mara des bois", note: "Remontant, parfumé" },
        { nom: "Fraisier des bois", note: "Petits fruits, supporte la mi-ombre", surcharge: { lumiere: 2, hauteur: [10, 20], entretien: 2 } },
      ],
      semis: ["Pars d'un plant : le semis prend plusieurs mois.", "Le collet doit rester au ras de la terre."],
      culture: ["En intérieur, sans insectes, passe un pinceau de fleur en fleur.", "Coupe les stolons pour garder la force pour les fruits."],
      recolte_texte: "Cueille les fraises bien rouges, avec leur queue.",
      signes: [["Fleurs sans fruits", "Pas de pollinisation : pinceau de fleur en fleur."]],
    },
    {
      id: "tomate", nom: "Tomate", type: "fruit",
      resume: "Trop haute et trop gourmande en soleil pour la serre, sauf variété naine en été.",
      hauteur: [100, 200], racines: 40,
      temp: { min: 12, opt: [20, 27], max: 32 }, chaud: "ne fleurit plus",
      lumiere: 3, entretien: 3, entretien_texte: "tuteurer, tailler et polliniser",
      fenetre: "longue", recolte: [100, 140], levee: [6, 12], profondeur: "0,5 cm", repiquage: true,
      varietes: [
        { nom: "Cerise classique", note: "1,5 m et plus" },
        { nom: "Cœur de bœuf", note: "Plus de 1,8 m", surcharge: { hauteur: [150, 220] } },
        { nom: "Tiny Tim (naine)", note: "30 à 40 cm", surcharge: { hauteur: [30, 40], racines: 20 } },
        { nom: "Micro Tom (naine)", note: "15 à 25 cm, la plus petite", surcharge: { hauteur: [15, 25], racines: 15 } },
      ],
      semis: ["Sème à 0,5 cm au chaud (plus de 20 °C).", "Repique en pot individuel à 2 vraies feuilles."],
      culture: ["Plein soleil, chaleur et pollinisation : secoue les fleurs chaque jour."],
      recolte_texte: "Cueille les fruits bien colorés.",
      signes: [["Tige longue et fine", "Manque de lumière : la serre n'a pas d'éclairage (D-05)."]],
    },
    {
      id: "piment", il: "la plante", nom: "Piment et poivron", type: "fruit",
      resume: "Plantes de chaleur et de plein soleil, cycle très long.",
      hauteur: [40, 80], racines: 25,
      temp: { min: 15, opt: [22, 30], max: 32 }, chaud: "perd ses fleurs",
      lumiere: 3, entretien: 3, entretien_texte: "polliniser et tuteurer",
      fenetre: "longue", recolte: [120, 160], levee: [10, 20], profondeur: "0,5 cm", repiquage: true,
      varietes: [
        { nom: "Poivron", note: "50 à 80 cm" },
        { nom: "Piment d'Espelette", note: "60 à 80 cm", surcharge: { hauteur: [60, 80] } },
        { nom: "Piment ornemental nain", note: "20 à 30 cm, comestible mais très fort", surcharge: { hauteur: [20, 30], racines: 15 } },
      ],
      semis: ["Sème au chaud (25 °C) en janvier-février."],
      culture: ["Plein soleil et chaleur constante."],
      recolte_texte: "Cueille quand le fruit a sa couleur finale.",
      signes: [["Fleurs qui tombent", "Trop froid ou trop sombre."]],
    },
    {
      id: "haricot", il: "il", nom: "Haricot nain", type: "fruit",
      resume: "Même nain, il dépasse la place sous le couvercle.",
      hauteur: [40, 60], racines: 20,
      temp: { min: 12, opt: [18, 25], max: 30 }, chaud: "perd ses fleurs",
      lumiere: 3, entretien: 2, entretien_texte: "cueillir tous les deux jours en pleine récolte",
      fenetre: "courte", fenetre_texte: "les gousses durcissent en quelques jours",
      recolte: [60, 80], levee: [6, 10], profondeur: "3 cm", repiquage: false,
      varietes: [
        { nom: "Contender", note: "Mangetout vert" },
        { nom: "Beurre (jaune)", note: "Gousses jaunes" },
      ],
      semis: ["Sème à 3 cm de profondeur, au chaud."],
      culture: ["Plein soleil."],
      recolte_texte: "Cueille les gousses avant que les grains se voient.",
      signes: [["Gousses dures", "Récolte trop tardive."]],
    },
    {
      id: "courgette", nom: "Courgette", type: "fruit",
      resume: "Un plant occupe un mètre carré : impossible dans un bac de la serre.",
      hauteur: [60, 100], racines: 40,
      temp: { min: 15, opt: [20, 28], max: 32 }, chaud: "souffre",
      lumiere: 3, entretien: 3, entretien_texte: "polliniser et récolter tous les jours",
      fenetre: "courte", fenetre_texte: "les fruits grossissent en 2 jours",
      recolte: [55, 70], levee: [5, 10], profondeur: "2 cm", repiquage: true,
      varietes: [{ nom: "Verte de Milan", note: "Classique" }, { nom: "Ronde de Nice", note: "Fruits ronds" }],
      semis: ["Sème à 2 cm au chaud."], culture: ["Plein soleil, beaucoup de place."],
      recolte_texte: "Cueille à 15 cm.", signes: [],
    },
  ];

  return { SERRE, PROFIL, PLANTES };
});
