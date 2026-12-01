// Pousse-toi — application web locale de la Serre Autonome.
// Écrans : Accueil, État de la serre, 01 Mon logement, 02 Ma culture, 03 Cultures pour
// toi, fiche plante, conseils d'un bac. Aucune bibliothèque, aucune ressource
// externe. Profil et cultures gardés par le serveur (SQLite), ou dans le
// navigateur si le serveur ne répond pas.
"use strict";
(function () {
  const { SERRE, PROFIL, PLANTES } = window.PLANTES;
  const R = window.RECO;
  const PAR_ID = Object.fromEntries(PLANTES.map(p => [p.id, p]));
  const AXES = ["temperature", "temps", "lumiere", "absences"];
  const app = document.getElementById("app");

  const etat = {
    profil: {}, cultures: { A: null, B: null },
    releve: null, source: null, ageS: null, config: null, serveur: true,
    bacActif: "A", brouillons: {}, recherche: "",
    historique: null, courbe: "sol", demo: false,
  };

  // --- Outils --------------------------------------------------------------
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const nb = (n, d = 0) => n == null || isNaN(n) ? "—" : Number(n).toLocaleString("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d });
  const dateFR = d => d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });
  const jourMois = d => d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" });
  const heureFR = d => d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" }).replace(":", "h");
  const aujourdhui = () => { const d = new Date(); d.setHours(12, 0, 0, 0); return d; };
  const isoJour = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const profilComplet = () => AXES.every(a => etat.profil[a]);
  const profilVide = () => !AXES.some(a => etat.profil[a]);

  const svg = (d, cls = "ico") => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const ICO = {
    serre: "M5 11v7.5A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V11M19 8.5 12.5 3.5M11 21v-6.5M11 16.5c-2.4 0-3.8-1.5-3.8-4 2.4 0 3.8 1.5 3.8 4ZM11 14.5c0-2.4 1.5-3.9 3.9-4 0 2.4-1.5 3.9-3.9 4Z",
    logement: "M10 13.5V5a2 2 0 1 1 4 0v8.5a4 4 0 1 1-4 0ZM12 9.5v6",
    culture: "M12 21v-9M12 13c-3.5 0-6-2.4-6-6 3.6 0 6 2.4 6 6ZM12 11c0-3.6 2.4-6 6-6 0 3.6-2.4 6-6 6Z",
    pourtoi: "M12 3.5l1.9 4.6 4.9.4-3.7 3.2 1.1 4.8L12 14l-4.2 2.5 1.1-4.8-3.7-3.2 4.9-.4ZM5 20.5h14",
    ok: "M5 12.5l4.5 4.5L19 7.5",
    alerte: "M12 8.5v4.5M12 16.4v.1M10.3 3.9 2.6 17.5A2 2 0 0 0 4.3 20.5h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z",
    non: "M7 7l10 10M17 7 7 17",
    info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 11v5M12 8v.1",
    fleche: "M9 6l6 6-6 6",
    retour: "M15 6l-6 6 6 6",
    feuille: "M5 19c0-8 5-13 14-14-1 9-6 14-14 14ZM5 19l8-8",
    racine: "M12 9c3.3 0 5 2.2 5 5s-2.2 5-5 7c-2.8-2-5-4.2-5-7s1.7-5 5-5ZM12 9V3.5M12 6.5c-1.8-2-3.8-2.2-5-1.2M12 6.5c1.8-2 3.8-2.2 5-1.2",
    aromatique: "M12 21V8M12 12c-3 0-5-2-5-5 3 0 5 2 5 5ZM12 9.5c0-3 2-5 5-5 0 3-2 5-5 5ZM12 17c-2.5 0-4-1.5-4-4 2.5 0 4 1.5 4 4ZM12 15.5c0-2.5 1.5-4 4-4 0 2.5-1.5 4-4 4Z",
    fruit: "M12 8c4.4 0 7 2.8 7 6.2S16 21 12 21s-7-3.4-7-6.8S7.6 8 12 8ZM12 8V4M9 6.3l3 1.7 3-1.7",
    accueil: "M4 11.5 12 4l8 7.5V19a2 2 0 0 1-2 2h-3.5v-6h-5v6H6a2 2 0 0 1-2-2Z",
    goutte: "M12 3.5c3.5 4.4 6 7.6 6 10.6a6 6 0 0 1-12 0c0-3 2.5-6.2 6-10.6Z",
    ventilo: "M12 10.5c0-3.5 1-6 3.5-6 2 0 2.5 2.5.5 4.5M13.5 12c3.5 0 6 1 6 3.5 0 2-2.5 2.5-4.5.5M12 13.5c0 3.5-1 6-3.5 6-2 0-2.5-2.5-.5-4.5M10.5 12c-3.5 0-6-1-6-3.5 0-2 2.5-2.5 4.5-.5M12 13.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z",
    voyants: "M6 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM18 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z",
    local: "M7 11V8a5 5 0 0 1 10 0v3M5.5 11h13v9h-13ZM12 14.5v2",
  };
  const icoNiveau = n => svg(n === 0 ? ICO.ok : n === 1 ? ICO.alerte : ICO.non);
  const marque = (cls = "marque", taille = 34) => `<svg class="${cls}" viewBox="0 0 100 100" width="${taille}" height="${taille}" aria-hidden="true"><path d="M20 46 V76 Q20 84 28 84 H72 Q80 84 80 76 V46 M80 39 L50 15"/><path class="pousse" d="M45 84 V52 M45 60 C35 60 29 53 28 42 C38 42 45 49 45 60 Z M45 52 C45 41 51 33 62 31 C63 42 57 51 45 52 Z"/></svg>`;

  function toast(texte) {
    const t = document.getElementById("toast");
    t.textContent = texte; t.classList.add("vu");
    clearTimeout(toast.minuteur); toast.minuteur = setTimeout(() => t.classList.remove("vu"), 1800);
  }

  // --- Données -------------------------------------------------------------
  async function api(chemin, corps) {
    const options = corps ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) } : { cache: "no-store" };
    const reponse = await fetch(chemin, options);
    const donnees = await reponse.json().catch(() => ({}));
    if (!reponse.ok) throw Object.assign(new Error(donnees.erreur || "Erreur " + reponse.status), { refus: true });
    return donnees;
  }
  const local = {
    lire() { try { return JSON.parse(localStorage.getItem("pousse-toi") || "{}"); } catch (e) { return {}; } },
    ecrire() { try { localStorage.setItem("pousse-toi", JSON.stringify({ profil: etat.profil, cultures: etat.cultures })); } catch (e) { /* stockage plein ou interdit */ } },
  };

  async function charger() {
    try {
      const d = await api("/api/etat");
      etat.profil = d.profil || {}; etat.cultures = Object.assign({ A: null, B: null }, d.cultures);
      etat.serveur = true;
    } catch (e) {
      const d = local.lire();
      etat.profil = d.profil || {}; etat.cultures = Object.assign({ A: null, B: null }, d.cultures);
      etat.serveur = false;
    }
    await Promise.all([chargerReleve(), chargerConfig(), chargerHistorique()]);
  }
  async function chargerHistorique() {
    try { etat.historique = await api("/api/historique"); } catch (e) { etat.historique = null; }
  }
  async function chargerReleve() {
    try {
      const d = await api("/api/releves/dernier");
      etat.releve = d.releve; etat.source = d.source; etat.ageS = d.age_s;
    } catch (e) { etat.releve = null; etat.source = null; }
  }
  async function chargerConfig() {
    try { etat.config = await api("/api/config"); }
    catch (e) { etat.config = { seuils: { sol_humidite_min_pct: 40, air_temperature_min_c: 8, air_temperature_max_c: 25, air_humidite_max_pct: 80, lumiere_min_lux: 2000 }, arrosage: { debit_ml_min: 85, dose_ml: 100, delai_entre_doses_min: 60 }, source: "d30" }; }
  }

  async function sauverProfil() {
    if (etat.demo) return;
    local.ecrire();
    if (!etat.serveur) return toast("Enregistré sur cet appareil");
    try { await api("/api/profil", etat.profil); toast("Enregistré"); }
    catch (e) { toast(e.refus ? e.message : "Serveur injoignable : enregistré sur cet appareil"); }
  }
  async function sauverCulture(bac, culture) {
    etat.cultures[bac] = culture;
    if (etat.demo) return true;
    local.ecrire();
    if (!etat.serveur) return true;
    try { await api("/api/cultures", Object.assign({ bac }, culture || { plante: null })); return true; }
    catch (e) { toast(e.refus ? e.message : "Serveur injoignable : enregistré sur cet appareil"); return !e.refus; }
  }

  // --- Libellés ------------------------------------------------------------
  function nomCulture(c) {
    if (!c) return null;
    return c.plante === "autre" ? c.plante_libre : (PAR_ID[c.plante] ? PAR_ID[c.plante].nom : c.plante);
  }
  function resumeProfil() {
    const morceaux = AXES.map(a => R.choix(a, etat.profil[a])).filter(Boolean).map(c => c.libelle.charAt(0).toLowerCase() + c.libelle.slice(1));
    return morceaux.length ? morceaux.join(" · ") : "Profil non renseigné";
  }
  const libelleStade = { jeunes: "Jeunes plants", developpes: "Plants développés", recolte: "En récolte" };
  const famille = { serre: "Serre", profil: "Chez toi", culture: "Ta culture" };

  // --- Gabarits communs ----------------------------------------------------
  function pastilleSource() {
    if (etat.releve && etat.source !== "demo") return `<span class="pastille direct">En direct</span>`;
    if (etat.source === "demo") return `<span class="pastille demo" title="Valeurs simulées : aucun relevé du serveur de la serre">Démo</span>`;
    return `<span class="pastille neutre">Hors ligne</span>`;
  }
  function enteteMobile() {
    return `<div class="entete-mobile"><a class="logo" href="#/accueil">${marque()}<span class="logo-texte"><b>POUSSE TOI</b><small>SERRE AUTONOME</small></span></a>${pastilleSource()}</div>`;
  }
  function entete({ surtitre, titre, chapo, etape }) {
    return `<header class="entete-page">
      <p class="surtitre">${surtitre}</p><h1>${titre}</h1>${chapo ? `<p class="chapo">${chapo}</p>` : ""}
      ${etape ? `<div class="etapes" aria-label="Étape ${etape} sur 3">${[1, 2, 3].map(i => `<span class="${i <= etape ? "fait" : ""}"></span>`).join("")}</div>` : ""}
    </header>`;
  }
  function raisonsHTML(criteres) {
    return `<ul class="raisons">${criteres.map(k => `<li><span class="n${k.niveau}">${icoNiveau(k.niveau)}</span><span><span class="fam">${famille[k.famille] || ""}</span>${esc(k.texte)}</span></li>`).join("")}</ul>`;
  }
  const pastilleStatut = n => `<span class="pastille ${R.STATUTS[n].id}">${R.STATUTS[n].court}</span>`;
  const piedMobile = () => `<footer class="pied-mobile"><p class="mono">PROJET AP5 · 2026-2027</p><p>Axel Fournier · Lucas Broda · Valentin Delattre · Julien Delattre · Lucas Manche</p><p class="mono"><b>JUNIA</b> — ÉCOLE D'INGÉNIEURS</p></footer>`;

  // --- Écran : État de la serre -------------------------------------------
  const GESTES = {
    eau: { nom: "Eau", c: "var(--eau)",
      alerte: s => `La terre d'un bac est sous ${s.sol_humidite_min_pct} % d'humidité. La serre arrose seule : vérifie seulement que le réservoir contient de l'eau.`,
      critique: () => "La serre a atteint sa limite d'arrosage du jour et la terre reste sèche. Remplis le réservoir et vérifie que le tuyau arrive bien dans le bac." },
    lumiere: { nom: "Lumière", c: "var(--lumiere)",
      alerte: s => `La serre reçoit moins de ${nb(s.lumiere_min_lux)} lux en journée. Rapproche-la d'une fenêtre ou dégage la fenêtre : la serre n'a pas d'éclairage.`,
      critique: () => "La lumière manque depuis longtemps. Place la serre devant la fenêtre la plus claire du logement." },
    chaleur: { nom: "Chaleur", c: "var(--chaleur)",
      alerte: s => `La température sort de la plage ${s.air_temperature_min_c} à ${s.air_temperature_max_c} °C. Éloigne la serre d'un radiateur ou du soleil direct, ou rapproche-la d'une pièce chauffée s'il fait froid.`,
      critique: () => "Il fait trop chaud malgré le ventilateur. Ouvre le couvercle et mets la serre à l'ombre." },
  };

  function jauge(pct, seuil) {
    const v = pct == null ? 0 : Math.max(0, Math.min(100, pct));
    const a = Math.PI * (1 - seuil / 100), x1 = 80 + 60 * Math.cos(a), y1 = 82 - 60 * Math.sin(a), x2 = 80 + 80 * Math.cos(a), y2 = 82 - 80 * Math.sin(a);
    const sec = pct != null && pct < seuil;
    return `<div class="jauge"><svg viewBox="0 0 160 92" role="img" aria-label="Humidité ${pct == null ? "inconnue" : nb(pct) + " %"}, arrosage sous ${seuil} %">
      <defs><linearGradient id="gj" x1="0" x2="1"><stop offset="0" stop-color="#B9CDB2"/><stop offset="1" stop-color="#3E6E4F"/></linearGradient></defs>
      <path d="M10 82 A70 70 0 0 1 150 82" pathLength="100" fill="none" stroke="rgba(52,58,40,.09)" stroke-width="10" stroke-linecap="round"/>
      ${pct == null ? "" : `<path class="arc" d="M10 82 A70 70 0 0 1 150 82" pathLength="100" fill="none" stroke="${sec ? "var(--eau)" : "url(#gj)"}" stroke-width="10" stroke-linecap="round" stroke-dasharray="${v} 100"/>`}
      <line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#B8653F" stroke-width="2" stroke-linecap="round"/>
    </svg><p class="valeur">${pct == null ? "—" : nb(pct)}<small>%</small></p></div>`;
  }

  function ecranEtat() {
    const r = etat.releve, s = (etat.config || {}).seuils || {};
    const voyants = ["eau", "lumiere", "chaleur"].map(k => ({ k, v: r ? r["voyant_" + k] : null }));
    const gestes = voyants.filter(x => x.v === "alerte" || x.v === "critique");
    let titre, chapo;
    if (!r) { titre = "Serre <b>injoignable</b>."; chapo = "Le serveur de la serre ne répond pas. Les voyants de la serre restent la référence : ils fonctionnent sans téléphone."; }
    else {
      titre = gestes.length ? `<b>${gestes.length === 1 ? "Un geste" : gestes.length + " gestes"}</b> à faire.` : "Tout va <b>bien</b>.";
      const quand = new Date(r.horodatage);
      chapo = etat.source === "demo"
        ? `Valeurs simulées pour la démonstration : aucun relevé de la serre reçu pour l'instant. Relevé type de ${heureFR(quand)}.`
        : `Dernier relevé à ${heureFR(quand)} (heure de Paris)${etat.ageS != null ? `, il y a ${etat.ageS < 120 ? "moins de 2 minutes" : Math.round(etat.ageS / 60) + " minutes"}` : ""}.`;
    }
    const retard = r && etat.source !== "demo" && etat.ageS > 900;
    const bacs = SERRE.bacs.map(bac => {
      const pct = r ? r[`sol_${bac.toLowerCase()}_humidite_pct`] : null, c = etat.cultures[bac];
      return `<a class="carte lien" href="${c ? "#/conseils/" + bac : "#/culture"}" data-bac="${bac}">
        <div class="bac-tete"><div><p class="etiquette">Bac ${bac} · humidité du sol</p><p class="bac-nom">${c ? esc(nomCulture(c)) + (c.variete ? ` <span class="petit">· ${esc(c.variete)}</span>` : "") : "Aucune culture choisie"}</p></div>${svg(ICO.fleche, "ico fleche")}</div>
        ${jauge(pct, s.sol_humidite_min_pct || 40)}
        <div class="bac-pied"><span>Arrosage auto sous ${s.sol_humidite_min_pct || 40} %</span><span>Pompe ${bac}</span></div></a>`;
    }).join("");
    const lux = r ? r.lumiere_lux : null, seuilLux = s.lumiere_min_lux || 2000;
    const tuiles = `
      <div class="carte tuile"><p class="etiquette">Température</p><p class="valeur">${nb(r && r.air_temperature_c, 1)}<small>°C</small></p><p class="sous">Plage de la serre ${s.air_temperature_min_c} à ${s.air_temperature_max_c} °C</p></div>
      <div class="carte tuile"><p class="etiquette">Humidité de l'air</p><p class="valeur">${nb(r && r.air_humidite_pct)}<small>%</small></p><p class="sous">Ventilateur au-dessus de ${s.air_humidite_max_pct} %</p></div>
      <div class="carte tuile"><p class="etiquette">Lumière</p><p class="valeur">${nb(lux)}<small>lux</small></p>
        <div class="barre-niveau" aria-hidden="true"><i style="width:${Math.min(100, (lux || 0) / (seuilLux * 2.5) * 100)}%"></i><span class="seuil" style="left:40%"></span></div>
        <p class="sous">Seuil de jour : ${nb(seuilLux)} lux · pas d'éclairage</p></div>
      <div class="carte tuile"><p class="etiquette">Ventilateur · eau</p><p class="valeur">${r ? (r.ventilateur_actif ? "En marche" : "Arrêté") : "—"}</p><p class="sous">${r && r.arrosage_ml != null ? nb(r.arrosage_ml) + " ml versés au dernier relevé" : "Eau versée : pas de mesure"}</p></div>`;
    const cultures = SERRE.bacs.map(bac => {
      const c = etat.cultures[bac];
      let statut = "";
      if (c && PAR_ID[c.plante] && !profilVide()) statut = pastilleStatut(R.evaluerCulture(PAR_ID[c.plante], c, etat.profil).niveau);
      return `<a class="carte lien culture-ligne" href="${c ? "#/conseils/" + bac : "#/culture"}" data-bac="${bac}">
        <span class="bac-lettre">${bac}</span>
        <span><b style="color:var(--encre);font-weight:650">${c ? esc(nomCulture(c)) : "Bac libre"}</b><br><span class="petit">${c ? (c.etape === "semis" ? "Semis" + (c.date ? " du " + dateFR(new Date(c.date + "T12:00:00")) : "") : libelleStade[c.stade] || "Culture en cours") : "Choisir ce que tu cultives"}</span></span>
        <span style="display:flex;gap:10px;align-items:center">${statut}${svg(ICO.fleche, "ico fleche")}</span></a>`;
    }).join("");
    return `${enteteMobile()}
      <section class="heros">
        <div class="entete-page"><p class="surtitre">État de la serre <i>·</i> ${dateFR(new Date())}</p><h1>${titre}</h1><p class="chapo">${chapo}</p>
          <div class="actions sur-bureau" style="margin-top:18px">${pastilleSource()}${!etat.serveur ? `<span class="pastille neutre">Réglages gardés sur cet appareil</span>` : ""}</div></div>
        <div class="voyants cascade">${voyants.map(({ k, v }) => `<div class="carte voyant ${v || ""}" style="--c:${GESTES[k].c}"><div class="led"></div><p class="nom">${GESTES[k].nom}</p><p class="etat">${v === "alerte" ? "Allumé" : v === "critique" ? "Clignote" : v === "ok" ? "Éteint" : "Pas de mesure"}</p></div>`).join("")}</div>
      </section>
      ${retard ? `<div class="bandeau" style="margin-top:22px">${svg(ICO.alerte)}<span><b>Aucun nouveau relevé depuis ${Math.round(etat.ageS / 60)} minutes.</b> Vérifie que la serre est branchée et que le Wi-Fi fonctionne.</span></div>` : ""}
      ${gestes.length ? `<section class="section"><div class="section-tete"><p class="surtitre">Gestes à faire</p></div><div class="gestes">${gestes.map(({ k, v }) => `<div class="carte geste" style="--c:${GESTES[k].c}"><span><b>${GESTES[k].nom} · ${v === "critique" ? "urgent" : "à faire"}</b>${esc(GESTES[k][v](s))}</span></div>`).join("")}</div></section>` : ""}
      ${profilComplet() ? "" : `<section class="section"><div class="carte cta">${marque("marque marque-fond", 220)}<p class="surtitre">Trois étapes · deux minutes</p><h2 style="margin:10px 0 8px">Dis-nous où vit ta serre,<br>on te dit quoi y cultiver.</h2><p class="chapo" style="max-width:46ch">Température, lumière, temps disponible, absences : les recommandations tiennent compte de ton logement et des limites de la serre.</p><div class="actions"><a class="btn btn-plein" href="#/logement">Commencer ${svg(ICO.fleche)}</a></div></div></section>`}
      <section class="section"><div class="section-tete"><p class="surtitre">Les deux bacs</p><span class="compte">UNE POMPE PAR BAC · D-35</span></div><div class="grille g2">${bacs}</div></section>
      <section class="section"><div class="section-tete"><p class="surtitre">Air et lumière</p></div><div class="grille g4 cascade">${tuiles}</div></section>
      <section class="section revele"><div class="carte" id="carte-courbe">${blocCourbe()}</div></section>
      <section class="section"><div class="section-tete"><p class="surtitre">Mes cultures</p><a class="compte" href="#/culture">MODIFIER</a></div><div class="grille g2">${cultures}</div></section>
      ${piedMobile()}`;
  }

  // --- Écran 01 : Mon logement --------------------------------------------
  function ecranLogement() {
    const questions = AXES.map((axe, i) => {
      const q = PROFIL[axe];
      return `<fieldset class="question"><legend><span class="q-tete"><span class="q-num">0${i + 1}</span><h2>${q.titre}</h2></span></legend>
        <p class="q-aide">${q.aide}</p>
        <div class="choix ${q.choix.length === 3 ? "c3" : "c2"}">${q.choix.map(c => `<label class="option"><input type="radio" name="${axe}" value="${c.id}" ${etat.profil[axe] === c.id ? "checked" : ""}><span class="rond"></span><span><b>${c.libelle}</b><small>${c.detail}</small></span></label>`).join("")}</div></fieldset>`;
    }).join("");
    return `${enteteMobile()}
      ${entete({ surtitre: "Étape 01 <i>/ 03</i> — Mon logement", titre: "Mon <b>logement</b>", chapo: "Quatre questions pour te conseiller les cultures qui iront bien chez toi. La serre fait le reste : arrosage, ventilation, voyants.", etape: 1 })}
      <form id="form-profil" onsubmit="return false">${questions}</form>
      <section class="section"><div class="carte"><p class="etiquette">Déjà pris en compte : les limites de la serre</p>
        <div class="reglages"><div><span class="etiquette">Hauteur</span><b>46,4 cm</b><span class="petit">intérieurs, environ 31 cm au-dessus de la terre</span></div><div><span class="etiquette">Terre</span><b>≈ 15 cm</b><span class="petit">par bac</span></div><div><span class="etiquette">Éclairage</span><b>Aucun</b><span class="petit">la lumière vient de la fenêtre (D-05)</span></div><div><span class="etiquette">Bacs</span><b>A et B</b><span class="petit">une pompe chacun (D-35)</span></div></div></div></section>
      <div class="barre-action"><a class="btn btn-ligne" href="#/pour-toi" id="lien-reco">${compteReco()}</a><a class="btn btn-plein" href="#/culture">Continuer ${svg(ICO.fleche)}</a></div>`;
  }
  function compteReco() {
    if (profilVide()) return "Voir les cultures";
    const n = R.classer(PLANTES, etat.profil).filter(e => e.niveau === 0).length;
    return `${n} conseillée${n > 1 ? "s" : ""}`;
  }

  // --- Écran 02 : Ma culture ----------------------------------------------
  function brouillon(bac) {
    if (!etat.brouillons[bac]) {
      const c = etat.cultures[bac];
      etat.brouillons[bac] = c ? Object.assign({}, c) : { etape: "semis", plante: null, date: isoJour(aujourdhui()) };
      if (!etat.brouillons[bac].date) etat.brouillons[bac].date = isoJour(aujourdhui());
    }
    return etat.brouillons[bac];
  }

  function ecranCulture() {
    const bac = etat.bacActif, b = brouillon(bac);
    const classement = R.classer(PLANTES, etat.profil);
    const vide = profilVide();
    const q = etat.recherche.trim().toLowerCase();
    const filtre = classement.filter(e => !q || e.plante.nom.toLowerCase().includes(q) || (e.plante.varietes || []).some(v => v.nom.toLowerCase().includes(q)));
    const plante = PAR_ID[b.plante];
    const puces = filtre.map(e => `<button type="button" class="puce" data-action="plante" data-id="${e.plante.id}" aria-pressed="${b.plante === e.plante.id}"><span class="point ${vide ? "nx" : "n" + e.niveau}"></span>${esc(e.plante.nom)}</button>`).join("")
      + `<button type="button" class="puce" data-action="plante" data-id="autre" aria-pressed="${b.plante === "autre"}"><span class="point nx"></span>Autre…</button>`;
    let varietes = "";
    if (plante) {
      const evals = plante.varietes.map(v => ({ v, e: R.evaluerVariete(plante, v, etat.profil) }));
      const connue = plante.varietes.some(v => v.nom === b.variete);
      varietes = `<div class="question"><label class="titre-champ" for="variete">Variété <span>(facultatif)</span></label>
        <div class="puces">${evals.map(({ v, e }) => `<button type="button" class="puce" data-action="variete" data-nom="${esc(v.nom)}" aria-pressed="${b.variete === v.nom}" title="${esc(v.note)}"><span class="point ${vide ? "nx" : "n" + e.niveau}"></span>${esc(v.nom)}</button>`).join("")}</div>
        <input id="variete" class="champ" style="margin-top:12px" maxlength="60" placeholder="Autre variété, ex. ${esc(plante.varietes[0].nom.toLowerCase())}" value="${connue ? "" : esc(b.variete || "")}" autocomplete="off">
        ${b.variete && connue ? `<p class="petit" style="margin-top:8px">${esc(plante.varietes.find(v => v.nom === b.variete).note)}</p>` : ""}</div>`;
    } else if (b.plante === "autre") {
      varietes = `<div class="question"><label class="titre-champ" for="plante-libre">Nom de la plante</label><input id="plante-libre" class="champ" maxlength="60" placeholder="ex. oseille" value="${esc(b.plante_libre || "")}" autocomplete="off">
        <label class="titre-champ" for="variete" style="margin-top:18px">Variété <span>(facultatif)</span></label><input id="variete" class="champ" maxlength="60" placeholder="si tu la connais" value="${esc(b.variete || "")}" autocomplete="off"></div>`;
    }
    const quand = b.etape === "semis"
      ? `<div class="question"><label class="titre-champ" for="date-semis">Date du semis <span>(prévue ou faite)</span></label><input id="date-semis" type="date" class="champ" value="${esc(b.date || "")}" style="max-width:260px"></div>`
      : `<fieldset class="question"><legend><h2 style="margin-bottom:12px">Où en sont tes plants ?</h2></legend><div class="choix c3">${Object.entries(libelleStade).map(([id, lib]) => `<label class="option"><input type="radio" name="stade" value="${id}" ${b.stade === id ? "checked" : ""}><span class="rond"></span><span><b>${lib}</b><small>${{ jeunes: "Moins de 3 ou 4 feuilles", developpes: "Plants bien installés", recolte: "Prêts ou presque à récolter" }[id]}</small></span></label>`).join("")}</div></fieldset>`;
    return `${enteteMobile()}
      ${entete({ surtitre: "Étape 02 <i>/ 03</i> — Ma culture", titre: "Ma <b>culture</b>", chapo: "Indique ce que tu cultives, bac par bac : la serre adapte ses conseils à ta plante et à son stade.", etape: 2 })}
      <div class="question"><div class="segment" role="group" aria-label="Bac">${SERRE.bacs.map(x => `<button type="button" data-action="bac" data-bac="${x}" aria-pressed="${x === bac}">Bac ${x}<span class="s-sous">${etat.cultures[x] ? esc(nomCulture(etat.cultures[x])) : "libre"}</span></button>`).join("")}</div>
        <p class="petit" style="margin-top:10px">Une pompe par bac (D-35) : chaque bac peut accueillir une culture différente.</p></div>
      <fieldset class="question"><legend><span class="q-tete"><span class="q-num">01</span><h2>Où en es-tu ?</h2></span></legend>
        <div class="choix c2" style="margin-top:14px">
          <label class="option"><input type="radio" name="etape" value="semis" ${b.etape === "semis" ? "checked" : ""}><span class="rond"></span><span><b>Je sème</b><small>Graines à semer ou semées il y a peu</small></span></label>
          <label class="option"><input type="radio" name="etape" value="en_cours" ${b.etape === "en_cours" ? "checked" : ""}><span class="rond"></span><span><b>J'ai déjà des plants</b><small>Culture en cours, plants achetés ou levés</small></span></label>
        </div></fieldset>
      <div class="question"><div class="q-tete"><span class="q-num">02</span><h2>Plante</h2></div>
        <p class="q-aide">${vide ? "Renseigne <a href=\"#/logement\">ton logement</a> pour voir d'un coup d'œil ce qui te convient." : "Classées de la plus conseillée à la moins conseillée pour ton logement."}</p>
        <input id="recherche" class="champ" type="search" placeholder="Chercher une plante ou une variété" value="${esc(etat.recherche)}" autocomplete="off" style="margin-bottom:14px" aria-label="Chercher une plante">
        <div class="puces" id="puces">${puces}</div>
        ${vide ? "" : `<div class="legende"><span><i class="point n0"></i>Conseillée</span><span><i class="point n1"></i>Précautions</span><span><i class="point n2"></i>Déconseillée</span><span><i class="point n3"></i>Impossible</span></div>`}</div>
      ${varietes}
      ${b.plante ? `<div class="q-tete question" style="margin-bottom:-20px"><span class="q-num">03</span><h2>${b.etape === "semis" ? "Quand ?" : "Stade"}</h2></div>${quand}` : ""}
      <section class="section" id="verdict">${verdictCulture(b)}</section>
      <div class="barre-action">${etat.cultures[bac] ? `<button type="button" class="btn btn-ligne" data-action="vider">Vider le bac ${bac}</button>` : ""}<button type="button" class="btn btn-plein" data-action="enregistrer" ${b.plante && (b.plante !== "autre" || b.plante_libre) ? "" : "disabled"}>${b.plante ? "Voir les conseils " + svg(ICO.fleche) : "Choisis une plante"}</button></div>`;
  }

  function verdictCulture(b) {
    const change = `<div class="carte"><p class="etiquette" style="color:var(--mousse)">Ce que ça change</p><p style="margin-top:8px;font-size:14px">${b.etape === "semis"
      ? "Semis : la terre doit rester plus humide tant que les plantules ont moins de 3 ou 4 feuilles. Les conseils suivent le calendrier depuis la date du semis."
      : "Plants déjà en place : conseils et seuils de la plante adulte, selon le stade indiqué."} <span class="petit">La serre applique pour l'instant les mêmes seuils provisoires aux deux bacs (D-30) ; le réglage par plante et par étape est prévu de janvier à mars 2027.</span></p></div>`;
    if (!b.plante) return change;
    if (b.plante === "autre") return `<div class="grille g2"><div class="carte verdict n1"><div class="bac-tete"><h3>${esc(b.plante_libre || "Plante hors catalogue")}</h3><span class="pastille neutre">Hors catalogue</span></div><p style="margin-top:10px;font-size:14px">Pas de recommandation automatique pour cette plante. Vérifie qu'elle reste sous environ ${SERRE.hauteur_feuillage_cm} cm, se contente de ${SERRE.terre_cm} cm de terre et d'une lumière de fenêtre, sans éclairage.</p></div>${change}</div>`;
    const plante = PAR_ID[b.plante], e = R.evaluerCulture(plante, b, etat.profil);
    const tri = e.criteres.slice().sort((x, y) => y.niveau - x.niveau);
    return `<div class="grille g2"><div class="carte verdict n${e.niveau}"><div class="bac-tete"><div><p class="etiquette">Pour toi${profilVide() ? " · limites de la serre seulement" : ""}</p><h3 style="margin-top:6px">${esc(plante.nom)}${b.variete ? ` · ${esc(b.variete)}` : ""}</h3></div>${pastilleStatut(e.niveau)}</div>${raisonsHTML(tri)}
      ${e.niveau >= 2 ? `<p class="petit" style="margin-top:14px">Tu peux quand même la cultiver : les conseils en tiendront compte. <a href="#/pour-toi">Voir les cultures conseillées</a></p>` : ""}</div>${change}</div>`;
  }

  // --- Écran 03 : Cultures pour toi ---------------------------------------
  function cartePlante(e) {
    const p = e.plante;
    const note = e.varieteConseillee
      ? `<p class="variete-note">${e.niveau >= 2 ? "Au mieux, en variété" : "Choisis la variété"} <b>${esc(e.varieteConseillee)}</b>${e.aEviter.length ? ` ; évite ${e.aEviter.map(v => esc(v.nom)).join(", ")}.` : "."}</p>`
      : e.aEviter.length ? `<p class="variete-note">À éviter : <b>${e.aEviter.map(v => esc(v.nom)).join(", ")}</b> — ${esc(e.aEviter[0].raison.charAt(0).toLowerCase() + e.aEviter[0].raison.slice(1))}</p>` : "";
    return `<article class="carte plante n${e.niveau}">
      <div class="plante-tete"><span class="plante-ico">${svg(ICO[p.type])}</span><div style="flex:1;min-width:0"><p class="plante-nom">${esc(p.nom)}</p><p class="plante-resume">${esc(p.resume)}</p></div></div>
      <div class="meta">${pastilleStatut(e.niveau)}${p.validee ? `<span class="badge-d31" title="Culture validée par la cliente (D-31), réglages de la serre prévus pour elle">Validée D-31</span>` : ""}</div>
      ${note}${raisonsHTML(R.raisons(e, 3))}
      <div class="actions"><button type="button" class="btn btn-plein btn-petit" data-action="choisir" data-id="${p.id}" data-variete="${esc(e.varieteConseillee || "")}">Cultiver</button><a class="btn btn-ligne btn-petit" href="#/plante/${p.id}">Fiche</a></div>
    </article>`;
  }

  function ecranPourToi() {
    const classement = R.classer(PLANTES, etat.profil);
    const groupes = [
      { titre: "Conseillées", liste: classement.filter(e => e.niveau === 0) },
      { titre: "Possibles, avec précautions", liste: classement.filter(e => e.niveau === 1) },
      { titre: "Déconseillées ici", liste: classement.filter(e => e.niveau >= 2) },
    ];
    const hiver = R.estHiver();
    return `${enteteMobile()}
      ${entete({ surtitre: "Étape 03 <i>/ 03</i> — Cultures pour toi", titre: "Cultures <b>pour toi</b>", chapo: `${esc(resumeProfil())} · <a href="#/logement">modifier</a>`, etape: 3 })}
      <div class="grille" style="margin-top:24px">
        ${profilComplet() ? "" : `<div class="bandeau">${svg(ICO.info)}<span><b>Profil incomplet.</b> Seules les limites de la serre ${profilVide() ? "sont" : "et tes réponses sont"} prises en compte. <a href="#/logement">Répondre aux questions</a></span></div>`}
        ${hiver ? `<div class="bandeau vert">${svg(ICO.info)}<span><b>C'est l'hiver.</b> Les jours sont courts et la serre n'a pas d'éclairage (D-05) : la lumière est la première limite. Les plantes à fruits attendent le printemps.</span></div>` : ""}
      </div>
      ${groupes.map(g => g.liste.length ? `<section class="section"><div class="section-tete"><h2>${g.titre}</h2><span class="compte">${g.liste.length} PLANTE${g.liste.length > 1 ? "S" : ""}</span></div><div class="grille g3 cascade">${g.liste.map(cartePlante).join("")}</div></section>` : "").join("")}
      <p class="note-maquette">Salade à couper et radis : cultures validées par la cliente (D-31), pour lesquelles la serre est réglée. Les autres fiches sont des valeurs de travail, à valider par Lucas Manche (agronomie) ; le catalogue complet est prévu de janvier à mars 2027 (D-32). Hauteur sous le couvercle estimée à ${SERRE.hauteur_feuillage_cm} cm (46,4 cm intérieurs moins environ 15 cm de terre).</p>
      ${piedMobile()}`;
  }

  // --- Fiche plante --------------------------------------------------------
  function ecranPlante(id) {
    const p = PAR_ID[id];
    if (!p) return ecranIntrouvable();
    const e = R.evaluer(p, etat.profil);
    const lum = { 1: "Douce", 1.5: "Fenêtre claire", 2: "Bonne lumière", 3: "Plein soleil" }[p.lumiere];
    return `${enteteMobile()}
      <a class="compte" href="#/pour-toi" style="display:inline-flex;align-items:center;gap:6px">${svg(ICO.retour, "ico fleche")} CULTURES POUR TOI</a>
      ${entete({ surtitre: `Fiche plante <i>·</i> ${{ feuille: "légume-feuille", racine: "légume-racine", aromatique: "aromatique", fruit: "légume-fruit" }[p.type]}`, titre: esc(p.nom), chapo: esc(p.resume) })}
      <div class="actions" style="margin-top:16px">${pastilleStatut(e.niveau)}${p.validee ? `<span class="badge-d31">Validée D-31</span>` : `<span class="pastille neutre">Fiche à valider</span>`}</div>
      <section class="section"><div class="chiffres">
        <div><span class="etiquette">Hauteur adulte</span><b>${p.hauteur[0]}–${p.hauteur[1]} cm</b></div>
        <div><span class="etiquette">Racines</span><b>${p.racines} cm</b></div>
        <div><span class="etiquette">Température idéale</span><b>${p.temp.opt[0]}–${p.temp.opt[1]} °C</b></div>
        <div><span class="etiquette">Lumière</span><b>${lum}</b></div>
        <div><span class="etiquette">Levée</span><b>${p.levee[0]}–${p.levee[1]} j</b></div>
        <div><span class="etiquette">Récolte</span><b>${p.recolte[0]}–${p.recolte[1]} j</b></div></div></section>
      <section class="section grille g2">
        <div class="carte verdict n${e.niveau}"><p class="etiquette">Pour toi${profilVide() ? " · limites de la serre seulement" : ""}</p><h3 style="margin-top:6px">${e.statut.libelle}${e.varieteConseillee ? ` · en variété ${esc(e.varieteConseillee)}` : ""}</h3>${raisonsHTML(e.criteres.slice().sort((a, b) => b.niveau - a.niveau))}</div>
        <div class="carte"><p class="etiquette">Variétés</p><table class="table" style="margin-top:12px"><thead><tr><th>Variété</th><th>Pour toi</th></tr></thead><tbody>
          ${e.varietes.map(v => `<tr><td><b>${esc(v.variete)}</b><br><span class="petit">${esc(p.varietes.find(x => x.nom === v.variete).note)}</span></td><td>${pastilleStatut(v.niveau)}</td></tr>`).join("")}</tbody></table></div>
      </section>
      <section class="section grille g3">
        <div class="carte"><p class="etiquette">Semis · ${esc(p.profondeur)}</p><ol class="liste" style="margin-top:14px">${p.semis.map(t => `<li>${esc(t)}</li>`).join("")}</ol></div>
        <div class="carte"><p class="etiquette">Culture</p><ol class="liste" style="margin-top:14px">${p.culture.map(t => `<li>${esc(t)}</li>`).join("")}</ol></div>
        <div class="carte"><p class="etiquette">Récolte</p><p style="margin-top:14px;font-size:14.5px">${esc(p.recolte_texte)}</p></div>
      </section>
      ${p.signes.length ? `<section class="section"><div class="carte"><p class="etiquette">Signes à surveiller</p><table class="table" style="margin-top:12px"><tbody>${p.signes.map(([s, g]) => `<tr><td style="width:40%"><b>${esc(s)}</b></td><td>${esc(g)}</td></tr>`).join("")}</tbody></table></div></section>` : ""}
      <div class="barre-action"><button type="button" class="btn btn-plein" data-action="choisir" data-id="${p.id}" data-variete="${esc(e.varieteConseillee || "")}">Cultiver dans le bac ${etat.bacActif}</button></div>
      ${piedMobile()}`;
  }

  // --- Conseils d'un bac ---------------------------------------------------
  function phaseSemis(cal, j) {
    const t = aujourdhui();
    if (t < cal.semis) return { id: "avant", texte: `Semis prévu le ${dateFR(cal.semis)}.` };
    if (t < cal.leveeDebut) return { id: "levee", texte: `J+${j} · levée attendue entre le ${jourMois(cal.leveeDebut)} et le ${jourMois(cal.leveeFin)}.` };
    if (t < cal.recolteDebut) return { id: "croissance", texte: `J+${j} · en croissance, première récolte vers le ${dateFR(cal.recolteDebut)}.` };
    if (t <= cal.recolteFin) return { id: "recolte", texte: `J+${j} · c'est le moment de récolter, jusqu'au ${dateFR(cal.recolteFin)} environ.` };
    return { id: "tard", texte: `J+${j} · la fenêtre de récolte est passée depuis le ${dateFR(cal.recolteFin)}.` };
  }

  function frise(cal) {
    const total = cal.fin * 1.12, t0 = cal.semis.getTime(), pos = d => Math.max(0, Math.min(100, (d.getTime() - t0) / (total * 86400000) * 100));
    const auj = pos(aujourdhui());
    return `<div class="frise" role="img" aria-label="Calendrier : semis le ${dateFR(cal.semis)}, levée du ${dateFR(cal.leveeDebut)} au ${dateFR(cal.leveeFin)}, récolte du ${dateFR(cal.recolteDebut)} au ${dateFR(cal.recolteFin)}">
      <div class="axe"></div>
      <div class="plage levee" style="left:${pos(cal.leveeDebut)}%;width:${pos(cal.leveeFin) - pos(cal.leveeDebut)}%"></div>
      <div class="plage recolte" style="left:${pos(cal.recolteDebut)}%;width:${pos(cal.recolteFin) - pos(cal.recolteDebut)}%"></div>
      ${aujourdhui() >= cal.semis ? `<div class="auj" style="left:${auj}%"><span>AUJ.</span></div>` : ""}
    </div>
    <div class="frise-legende">
      <span><i style="background:var(--encre)"></i><b>Semis</b>${jourMois(cal.semis)}</span>
      <span><i style="background:var(--eau)"></i><b>Levée</b>${jourMois(cal.leveeDebut)} – ${jourMois(cal.leveeFin)}</span>
      <span><i style="background:var(--mousse)"></i><b>Récolte</b>${jourMois(cal.recolteDebut)} – ${jourMois(cal.recolteFin)}</span>
    </div>`;
  }

  function conseilsProfil(c) {
    const p = etat.profil, liste = [], hiver = R.estHiver(), s = (etat.config || {}).seuils || {};
    if ((p.lumiere === "nord" || (p.lumiere === "est_ouest" && hiver)) && c.lumiere >= 1.5)
      liste.push("Colle la serre à la vitre la plus claire. Si le voyant lumière s'allume en journée, c'est le geste attendu : la serre n'a pas d'éclairage (D-05).");
    if (p.temperature === "chaud" && c.temp.opt[1] < 22)
      liste.push(`Éloigne la serre du radiateur. Le ventilateur démarre au-dessus de ${s.air_temperature_max_c || 25} °C (seuil provisoire D-30), mais il ne descend pas sous la température de la pièce.`);
    if (p.temperature === "froid" && c.temp.opt[0] >= 15)
      liste.push(`Ta pièce est fraîche pour cette plante : la croissance sera lente. Le voyant chaleur s'allume sous ${s.air_temperature_min_c || 8} °C.`);
    if (p.temps === "semaine") liste.push("Une visite par semaine suffit : un coup d'œil aux trois voyants, le niveau du réservoir, la récolte.");
    if (p.absences === "longues") liste.push("Avant de partir plus d'une semaine : remplis le réservoir. La serre arrose seule, au plus 500 ml par jour et par bac (recommandation de D-30).");
    else if (p.absences === "quelques_jours") liste.push("Avant un week-end ou quelques jours d'absence : vérifie que le réservoir est plein.");
    return liste;
  }

  function ecranConseils(bac) {
    const c = etat.cultures[bac];
    if (!c) { etat.bacActif = bac; location.hash = "#/culture"; return ""; }
    const p = PAR_ID[c.plante], s = (etat.config || {}).seuils || {}, a = (etat.config || {}).arrosage || {};
    const variete = p && (p.varietes || []).find(v => v.nom === c.variete);
    const car = p ? R.caracteristiques(p, variete) : null;
    let calendrier = "", phase = null, chapo;
    if (c.etape === "semis") {
      const cal = car && c.date ? R.calendrier(car, c.date) : null;
      if (cal) {
        const j = Math.round((aujourdhui() - cal.semis) / 86400000);
        phase = phaseSemis(cal, j); chapo = phase.texte;
        calendrier = `<section class="section"><div class="carte"><p class="etiquette">Calendrier du semis</p><p style="margin-top:8px;color:var(--encre)">${esc(phase.texte)}</p>${frise(cal)}<p class="petit" style="margin-top:22px">Durées indicatives depuis le semis${variete ? `, variété ${esc(variete.nom)}` : ""} ; elles s'allongent en hiver, avec moins de lumière.</p></div></section>`;
      } else chapo = c.date ? `Semis du ${dateFR(new Date(c.date + "T12:00:00"))}.` : "Semis.";
    } else {
      chapo = `Culture en cours · ${libelleStade[c.stade] || "stade non précisé"}.`;
      calendrier = `<section class="section"><div class="carte"><p class="etiquette">Stade de la culture</p><div class="stades">${Object.entries(libelleStade).map(([id, lib]) => `<div class="${c.stade === id ? "ici" : ""}">${lib}</div>`).join("")}</div></div></section>`;
    }
    const e = p ? R.evaluerCulture(p, c, etat.profil) : null;
    let aFaire = [];
    if (p) {
      if (c.etape === "semis" && (!phase || ["avant", "levee"].includes(phase.id))) aFaire = p.semis;
      else if (phase && ["recolte", "tard"].includes(phase.id) || c.stade === "recolte") aFaire = [p.recolte_texte].concat(p.culture.slice(0, 1));
      else aFaire = (c.stade === "jeunes" ? [p.semis[p.semis.length - 1]] : []).concat(p.culture);
      aFaire = aFaire.concat(conseilsProfil(car));
    } else aFaire = conseilsProfil({ lumiere: 2, temp: { opt: [15, 20] } });
    const semisJeune = c.etape === "semis" || c.stade === "jeunes";
    return `${enteteMobile()}
      <a class="compte" href="#/etat" style="display:inline-flex;align-items:center;gap:6px">${svg(ICO.retour, "ico fleche")} ÉTAT DE LA SERRE</a>
      ${entete({ surtitre: `Bac ${bac} <i>·</i> conseils`, titre: `${esc(nomCulture(c))}${c.variete ? ` <b>${esc(c.variete)}</b>` : ""}`, chapo: esc(chapo) })}
      <div class="actions" style="margin-top:16px">${e ? pastilleStatut(e.niveau) : `<span class="pastille neutre">Hors catalogue</span>`}<span class="pastille neutre">${c.etape === "semis" ? "Semis" : "Culture en cours"}</span>${p && p.validee ? `<span class="badge-d31">Validée D-31</span>` : ""}</div>
      ${p && !p.validee ? `<div class="bandeau" style="margin-top:22px">${svg(ICO.info)}<span>La serre est réglée pour la salade à couper et le radis (D-30, D-31). Pour ${esc(p.nom.toLowerCase())}, les seuils restent ceux de la salade et du radis : surveille la terre et les signes ci-dessous.</span></div>` : ""}
      ${calendrier}
      <section class="section grille g2">
        <div class="carte"><p class="etiquette">${phase && phase.id === "recolte" ? "À faire maintenant" : "Conseils pour ce stade"}</p><ol class="liste" style="margin-top:14px">${aFaire.map(t => `<li>${esc(t)}</li>`).join("")}</ol></div>
        ${e ? `<div class="carte verdict n${e.niveau}"><p class="etiquette">Pour toi</p><h3 style="margin-top:6px">${e.statut.libelle}</h3>${raisonsHTML(e.criteres.slice().sort((x, y) => y.niveau - x.niveau))}</div>` : ""}
      </section>
      <section class="section"><div class="carte"><div class="bac-tete"><p class="etiquette">Réglages de la serre · bac ${bac}</p><span class="pastille neutre">${etat.config && etat.config.source === "serre" ? "Lus sur la serre" : "Provisoires D-30"}</span></div>
        <div class="reglages">
          <div><span class="etiquette">Arrosage</span><b>sous ${s.sol_humidite_min_pct} %</b><span class="petit">humidité du sol</span></div>
          <div><span class="etiquette">Dose</span><b>${a.dose_ml} ml</b><span class="petit">puis ${a.delai_entre_doses_min} min d'attente</span></div>
          <div><span class="etiquette">Air</span><b>${s.air_temperature_min_c}–${s.air_temperature_max_c} °C</b><span class="petit">ventilateur au-delà</span></div>
          <div><span class="etiquette">Lumière</span><b>${nb(s.lumiere_min_lux)} lux</b><span class="petit">minimum en journée</span></div>
        </div>
        <p class="petit" style="margin-top:14px">${semisJeune ? "Semis et jeunes plants : la terre doit rester plus humide tant que les plantules ont moins de 3 ou 4 feuilles. " : ""}Seuils communs aux deux bacs pour l'instant (D-30, P-08 ouvert) ; seuils par plante et par étape prévus de janvier à mars 2027.</p></div></section>
      ${p && p.signes.length ? `<section class="section"><div class="carte"><p class="etiquette">Signes à surveiller</p><table class="table" style="margin-top:12px"><tbody>${p.signes.map(([si, g]) => `<tr><td style="width:40%"><b>${esc(si)}</b></td><td>${esc(g)}</td></tr>`).join("")}</tbody></table></div></section>` : ""}
      <div class="barre-action"><button type="button" class="btn btn-ligne" data-action="modifier" data-bac="${bac}">Modifier</button>${p ? `<a class="btn btn-plein" href="#/plante/${p.id}">Fiche complète</a>` : ""}</div>
      ${piedMobile()}`;
  }

  function ecranIntrouvable() {
    return `${enteteMobile()}${entete({ surtitre: "Page introuvable", titre: "Rien <b>ici</b>.", chapo: "Cette page n'existe pas." })}<div class="actions"><a class="btn btn-plein" href="#/etat">Revenir à l'état de la serre</a></div>`;
  }

  // --- Courbes des 24 dernières heures -------------------------------------
  const HEURE = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
  const TITRES_COURBE = { sol: "Humidité du sol des deux bacs", temp: "Température de l'air", lux: "Lumière reçue" };
  function blocCourbe() {
    const src = etat.historique && etat.historique.source === "demo" ? "Valeurs simulées" : "Relevés de la serre";
    return `<div class="bac-tete" style="flex-wrap:wrap;gap:14px"><div><p class="etiquette">Dernières 24 heures · ${src}</p><h3 style="margin-top:4px">${TITRES_COURBE[etat.courbe]}</h3></div>
      <div class="onglets-courbe" role="group" aria-label="Courbe affichée">${[["sol", "Sol"], ["temp", "Air"], ["lux", "Lumière"]].map(([id, lib]) => `<button type="button" data-action="courbe" data-c="${id}" aria-pressed="${etat.courbe === id}">${lib}</button>`).join("")}</div></div>
      ${courbe(etat.courbe)}`;
  }
  function courbe(type) {
    const pts = (etat.historique && etat.historique.points) || [];
    if (pts.length < 2) return `<p class="petit" style="margin-top:14px">Pas encore assez de mesures pour tracer 24 heures.</p>`;
    const s = (etat.config || {}).seuils || {};
    const W = 640, H = 220, G = 40, D = 10, Hh = 14, B = 26;
    const temps = pts.map(p => new Date(p.horodatage).getTime()), t0 = temps[0], t1 = temps[temps.length - 1];
    const X = t => G + (t - t0) / ((t1 - t0) || 1) * (W - G - D);
    const maxLux = Math.ceil(Math.max(6000, ...pts.map(p => p.lumiere_lux || 0)) / 1000) * 1000;
    const c = {
      sol: { min: 0, max: 100, pas: 25, series: [["sol_a_humidite_pct", "var(--mousse)", "Bac A"], ["sol_b_humidite_pct", "var(--terre)", "Bac B"]], seuil: [s.sol_humidite_min_pct, `Arrosage sous ${s.sol_humidite_min_pct} %`] },
      temp: { min: 0, max: 35, pas: 10, series: [["air_temperature_c", "var(--chaleur)", "Température"]], bande: [s.air_temperature_min_c, s.air_temperature_max_c] },
      lux: { min: 0, max: maxLux, pas: maxLux / 4, series: [["lumiere_lux", "var(--lumiere)", "Lumière"]], seuil: [s.lumiere_min_lux, `Seuil de jour ${nb(s.lumiere_min_lux)} lux`], aire: true },
    }[type];
    const Y = v => Hh + (1 - (v - c.min) / (c.max - c.min)) * (H - Hh - B);
    let g = "";
    for (let v = c.min; v <= c.max + 1e-9; v += c.pas) g += `<line class="grille-l" x1="${G}" x2="${W - D}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}"/><text x="${G - 8}" y="${(Y(v) + 3).toFixed(1)}" text-anchor="end">${nb(v)}</text>`;
    let heurePrec = null;
    pts.forEach((p, i) => {
      const h = Number(HEURE.format(new Date(temps[i])).slice(0, 2));
      if (heurePrec !== null && h !== heurePrec && h % 6 === 0) g += `<line class="grille-l" x1="${X(temps[i]).toFixed(1)}" x2="${X(temps[i]).toFixed(1)}" y1="${Hh}" y2="${H - B}" stroke-dasharray="2 4"/><text x="${X(temps[i]).toFixed(1)}" y="${H - 6}" text-anchor="middle">${String(h).padStart(2, "0")} h</text>`;
      heurePrec = h;
    });
    if (c.bande) g += `<rect class="bande" x="${G}" width="${W - G - D}" y="${Y(c.bande[1]).toFixed(1)}" height="${(Y(c.bande[0]) - Y(c.bande[1])).toFixed(1)}" rx="4"/>`;
    if (c.seuil && c.seuil[0] != null) g += `<line class="seuil-l" x1="${G}" x2="${W - D}" y1="${Y(c.seuil[0]).toFixed(1)}" y2="${Y(c.seuil[0]).toFixed(1)}"/>`;
    const traces = c.series.map(([cle, couleur]) => {
      let d = "", leve = true;
      pts.forEach((p, i) => { const v = p[cle]; if (v == null) { leve = true; return; } d += `${leve ? "M" : "L"}${X(temps[i]).toFixed(1)} ${Y(v).toFixed(1)}`; leve = false; });
      const aire = c.aire && d ? `<path class="aire" d="${d}L${X(t1).toFixed(1)} ${Y(0).toFixed(1)}L${X(t0).toFixed(1)} ${Y(0).toFixed(1)}Z" fill="${couleur}" fill-opacity=".14"/>` : "";
      return `${aire}<path class="trace" pathLength="1" d="${d}" stroke="${couleur}"/>`;
    }).join("");
    const legende = c.series.map(([, couleur, lib]) => `<span><i style="background:${couleur}"></i>${lib}</span>`).join("")
      + (c.seuil ? `<span><i style="background:var(--terre);height:2px"></i>${c.seuil[1]}</span>` : "")
      + (c.bande ? `<span><i style="background:var(--sauge);height:10px"></i>Plage de la serre ${c.bande[0]} à ${c.bande[1]} °C</span>` : "");
    return `<svg class="courbe" viewBox="0 0 ${W} ${H}" role="img" aria-label="${TITRES_COURBE[type]} sur 24 heures">${g}${traces}</svg><div class="legende-courbe">${legende}</div>`;
  }

  // --- Accueil ---------------------------------------------------------------
  const lettres = (mot, depart = 0) => [...mot].map((l, i) => `<span class="l" style="--i:${depart + i}">${l}</span>`).join("");
  function illustration() {
    const salade = [175, 200, 225, 250, 274].map((x, i) => `<g class="plant" style="--i:${i}"><path transform="translate(${x} 293)" fill="${["#6E9A73", "#3E6E4F", "#8DB387"][i % 3]}" d="M0 0C-15-5-18-22-7-31C-3-19-1-10 0 0ZM0 0C15-5 18-22 7-31C3-19 1-10 0 0ZM0 0C-6-14-3-33 0-38C3-33 6-14 0 0Z"/></g>`).join("");
    const radis = [322, 346, 370, 394, 418].map((x, i) => `<g class="plant" style="--i:${i + 5}"><g transform="translate(${x} 293)"><circle cx="0" cy="2" r="5.5" fill="#C9536B"/><path fill="${i % 2 ? "#3E6E4F" : "#6E9A73"}" d="M0 0C-11-4-15-19-9-25C-5-15-1-8 0 0ZM0 0C11-4 15-19 9-25C5-15 1-8 0 0Z"/></g></g>`).join("");
    return `<svg viewBox="0 0 520 440" role="img" aria-label="Illustration de la serre : caisse en bois, deux bacs de salade et de radis, arrosage, ventilateur et trois voyants">
      <defs>
        <linearGradient id="i-vitre" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity=".38"/><stop offset="1" stop-color="#D9E8EE" stop-opacity=".12"/></linearGradient>
        <linearGradient id="i-bois" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#D8AD7D"/><stop offset="1" stop-color="#BE8C5C"/></linearGradient>
        <linearGradient id="i-rayon" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F6DE9E"/><stop offset="1" stop-color="#F6DE9E" stop-opacity="0"/></linearGradient>
      </defs>
      <polygon class="rayon" points="60,40 122,30 410,320 270,350" fill="url(#i-rayon)"/>
      <polygon class="rayon r2" points="70,100 124,86 440,300 340,350" fill="url(#i-rayon)"/>
      <polygon class="rayon r3" points="40,130 116,124 310,370 210,380" fill="url(#i-rayon)"/>
      <g class="flotte"><rect x="16" y="12" width="106" height="130" rx="10" fill="#EEF3F1" stroke="#C99A6B" stroke-width="5"/><path d="M69 14V140M18 77H120" stroke="#C99A6B" stroke-width="4"/><circle cx="44" cy="42" r="12" fill="#EFC368"/></g>
      <ellipse class="ombre-sol" cx="300" cy="408" rx="205" ry="14"/>
      <rect x="120" y="150" width="360" height="236" rx="4" fill="url(#i-bois)"/>
      <rect x="142" y="158" width="316" height="206" fill="#EADFCB"/>
      <rect x="124" y="336" width="14" height="18" rx="2" fill="#6B5A4A"/>
      <path class="air" d="M146 346C230 330 360 250 452 188" stroke="#97B6C4" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      <path d="M210 158V262M390 158V262" stroke="#93B4C3" stroke-width="3" stroke-linecap="round"/>
      <circle class="goutte" cx="210" cy="268" r="3.6" fill="#4A84A6"/><circle class="goutte g2" cx="210" cy="268" r="3.2" fill="#4A84A6"/><circle class="goutte g3" cx="390" cy="268" r="3.4" fill="#4A84A6"/>
      ${salade}${radis}
      <rect x="156" y="294" width="140" height="62" rx="9" fill="#7A6450"/><rect x="160" y="290" width="132" height="10" rx="4" fill="#5B4636"/>
      <rect x="304" y="294" width="140" height="62" rx="9" fill="#7A6450"/><rect x="308" y="290" width="132" height="10" rx="4" fill="#5B4636"/>
      <rect x="282" y="262" width="6" height="36" rx="2" fill="#2B5039"/><rect x="430" y="262" width="6" height="36" rx="2" fill="#2B5039"/>
      <text x="226" y="334" text-anchor="middle" class="etiquette-illus" style="fill:#F4EFE5">BAC A</text><text x="374" y="334" text-anchor="middle" class="etiquette-illus" style="fill:#F4EFE5">BAC B</text>
      <rect x="142" y="158" width="316" height="206" fill="url(#i-vitre)" stroke="#FFFFFF" stroke-opacity=".85" stroke-width="2"/>
      <path d="M168 172L222 352M188 172L236 330" stroke="#FFFFFF" stroke-opacity=".38" stroke-width="5" stroke-linecap="round"/>
      <rect x="120" y="364" width="360" height="22" fill="#B7865A"/>
      <circle cx="276" cy="375" r="4.5" fill="#4A84A6" opacity=".35"/><circle class="led-a" cx="300" cy="375" r="4.5" fill="#D49524"/><circle cx="324" cy="375" r="4.5" fill="#C4553A" opacity=".35"/>
      <circle cx="148" cy="394" r="9" fill="#4B4239"/><circle cx="452" cy="394" r="9" fill="#4B4239"/>
      <circle cx="469" cy="186" r="9" fill="#F1E8D8" stroke="#A9825A" stroke-width="1.5"/>
      <g class="helice"><path d="M469 186l0-6.5M469 186l5.6 3.3M469 186l-5.6 3.3" stroke="#6F675D" stroke-width="2.6" stroke-linecap="round"/></g>
      <g class="couvercle-anim"><rect x="114" y="137" width="372" height="17" rx="4" fill="#DDB585"/><rect x="114" y="150" width="372" height="4" fill="#B7865A"/></g>
      <g class="flotte" style="animation-delay:-2s"><path d="M469 176V120" stroke="#7E867D" stroke-width="1.2" stroke-dasharray="3 3"/><text x="469" y="112" text-anchor="middle" class="etiquette-illus">VENTILATEUR 12 V</text></g>
      <g class="flotte" style="animation-delay:-4s"><text x="300" y="430" text-anchor="middle" class="etiquette-illus">EAU · LUMIÈRE · CHALEUR</text></g>
    </svg>`;
  }
  function ecranAccueil() {
    const r = etat.releve, s = (etat.config || {}).seuils || {};
    const allume = k => r && (r["voyant_" + k] === "alerte" || r["voyant_" + k] === "critique");
    const feuilles = Array.from({ length: 9 }, (_, i) => `<i style="left:${(i * 11.3 + 4) % 100}%;animation-duration:${16 + (i * 7) % 12}s;animation-delay:-${(i * 3.7) % 16}s;width:${10 + (i % 4) * 4}px;height:${10 + (i % 4) * 4}px"></i>`).join("");
    const equipe = [["Axel Fournier", "Matériel : capteurs, actionneurs, énergie"], ["Lucas Broda", "Firmware : fonctions vitales"], ["Valentin Delattre", "Serveur : application web locale"], ["Julien Delattre", "Scrum Master : organisation, budget"], ["Lucas Manche", "Product Owner : vision, agronomie"]];
    const avatar = window.GERMAIN ? window.GERMAIN.avatar("mini-germain") : "";
    return `<div class="accueil">
      <div class="feuilles" aria-hidden="true">${feuilles}</div>
      ${enteteMobile()}
      <section class="accueil-heros">
        <div>
          ${marque("marque marque-accueil", 84)}
          <h1 class="sr">Pousse-toi, la Serre Autonome</h1>
          <span class="mot" aria-hidden="true">${lettres("POUSSE")}</span>
          <span class="mot deux" aria-hidden="true">${lettres("TOI", 6)}</span>
          <div class="filet"></div>
          <p class="slogan">Cultiver autrement. <span>Penser demain.</span></p>
          <p class="chapo">Une serre d'intérieur en bois de récupération qui arrose, ventile et te prévient par trois voyants. Dis-lui où elle vit et ce que tu veux cultiver : elle te conseille. Sans Cloud, sans abonnement.</p>
          <div class="actions"><a class="btn btn-plein" href="#/logement">Commencer ${svg(ICO.fleche, "ico fl")}</a><button type="button" class="btn btn-ligne btn-germain" data-action="demo">${avatar}Visite guidée avec Germain</button></div>
        </div>
        <div class="illus">${illustration()}</div>
      </section>

      <section class="section revele"><div class="chiffres-cles">
        <div class="chiffre-cle"><b><span data-compte="46.4" data-dec="1">0</span><small>cm</small></b><span>de hauteur intérieure, sous le couvercle</span></div>
        <div class="chiffre-cle"><b><span data-compte="2">0</span><small>bacs</small></b><span>une pompe chacun : deux cultures différentes</span></div>
        <div class="chiffre-cle"><b><span data-compte="3">0</span><small>voyants</small></b><span>eau, lumière, chaleur, lisibles sans téléphone</span></div>
        <div class="chiffre-cle"><b><span data-compte="0">0</span><small>abonnement</small></b><span>tout reste chez toi, sur le réseau local</span></div>
      </div></section>

      <section class="section"><div class="section-tete revele"><h2>Trois étapes pour bien démarrer</h2><span class="compte">DEUX MINUTES</span></div>
        <div class="grille g3">
          <a class="carte lien etape-carte revele" href="#/logement"><span class="ico-grand">${svg(ICO.logement)}</span><span class="num">01</span><h3>Mon logement</h3><p>Température de la pièce, lumière, temps disponible, absences : tes contraintes, une fois pour toutes.</p></a>
          <a class="carte lien etape-carte revele" style="--d:.1s" href="#/culture"><span class="ico-grand">${svg(ICO.culture)}</span><span class="num">02</span><h3>Ma culture</h3><p>Semis ou plants déjà en place, la plante et sa variété, bac par bac.</p></a>
          <a class="carte lien etape-carte revele" style="--d:.2s" href="#/pour-toi"><span class="ico-grand">${svg(ICO.pourtoi)}</span><span class="num">03</span><h3>Cultures pour toi</h3><p>Ce qui ira bien chez toi, ce qui demandera des précautions, et ce qui est déconseillé, avec la raison.</p></a>
        </div></section>

      <section class="section"><div class="section-tete revele"><h2>Ce que fait la serre, toute seule</h2></div>
        <div class="grille g2">
          <div class="carte fonction revele"><span class="ico-rond">${svg(ICO.goutte)}</span><div><h3>Arrosage dosé, bac par bac</h3><p>Une pompe par bac arrose quand la terre descend sous ${s.sol_humidite_min_pct || 40} % d'humidité. Volume = durée × débit, mesuré pour chaque pompe.</p></div></div>
          <div class="carte fonction revele" style="--d:.08s"><span class="ico-rond">${svg(ICO.ventilo)}</span><div><h3>Ventilation traversante</h3><p>L'air entre en bas d'une paroi et sort par le ventilateur en haut de l'autre, au-dessus de ${s.air_temperature_max_c || 25} °C ou ${s.air_humidite_max_pct || 80} % d'humidité.</p></div></div>
          <div class="carte fonction revele" style="--d:.16s"><span class="ico-rond">${svg(ICO.voyants)}</span><div><h3>Trois voyants, un buzzer</h3><p>Eau, lumière, chaleur : l'état se lit en passant devant la serre. Quand la lumière manque, elle te demande de la déplacer, sans lampe.</p></div></div>
          <div class="carte fonction revele" style="--d:.24s"><span class="ico-rond">${svg(ICO.local)}</span><div><h3>Tout reste chez toi</h3><p>Cette page est servie par la serre elle-même. Aucun Cloud, aucun compte, aucune notification hors du logement.</p></div></div>
        </div></section>

      <section class="section revele"><a class="carte lien bande-direct" href="#/etat">
        <div><p class="etiquette">En ce moment dans la serre${etat.source === "demo" ? " · démo" : ""}</p><h2 style="margin-top:6px;font-weight:300;font-size:24px">${r ? (["eau", "lumiere", "chaleur"].some(allume) ? "Un geste t'attend." : "Tout va bien.") : "Serre injoignable."}</h2></div>
        <div class="mini-voyants">${[["eau", "Eau", "var(--eau)"], ["lumiere", "Lumière", "var(--lumiere)"], ["chaleur", "Chaleur", "var(--chaleur)"]].map(([k, l, c]) => `<span><i class="${allume(k) ? "on" : ""}" style="--c:${c}"></i>${l}</span>`).join("")}</div>
        <span class="btn btn-ligne btn-petit">Voir l'état ${svg(ICO.fleche, "ico fl")}</span></a></section>

      <section class="section"><div class="section-tete revele"><h2>L'équipe</h2><span class="compte">JUNIA · AP5</span></div>
        <div class="equipe">${equipe.map(([n, role], i) => `<div class="membre revele" style="--d:${i * .07}s"><span class="init">${n.split(" ").map(m => m[0]).join("")}</span><b>${n}</b><span>${role}</span></div>`).join("")}</div></section>

      <footer class="signature revele">${marque("marque", 46)}<p class="mot-petit">POUSSE TOI</p><p>Cultiver autrement. Penser demain.</p><p class="ecole"><b>JUNIA</b> — ÉCOLE D'INGÉNIEURS</p></footer>
    </div>`;
  }

  // --- Animations après affichage -------------------------------------------
  const MOUVEMENT_REDUIT = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function compter(racine) {
    racine.querySelectorAll("[data-compte]").forEach(el => {
      const fin = Number(el.dataset.compte), dec = Number(el.dataset.dec || 0);
      if (MOUVEMENT_REDUIT) { el.textContent = nb(fin, dec); return; }
      const t0 = performance.now(), duree = 1400;
      const pas = t => { const u = Math.min(1, (t - t0) / duree); el.textContent = nb(fin * (1 - Math.pow(1 - u, 3)), dec); if (u < 1) requestAnimationFrame(pas); };
      requestAnimationFrame(pas);
    });
  }
  let observateur = null;
  function apresRendu() {
    const elements = app.querySelectorAll(".revele");
    if (!("IntersectionObserver" in window) || MOUVEMENT_REDUIT) { elements.forEach(el => { el.classList.add("vu"); compter(el); }); return; }
    if (observateur) observateur.disconnect();
    observateur = new IntersectionObserver(entrees => entrees.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.classList.add("vu"); compter(e.target); observateur.unobserve(e.target);
    }), { threshold: .12, rootMargin: "0px 0px -30px 0px" });
    elements.forEach(el => observateur.observe(el));
  }

  // --- Navigation ----------------------------------------------------------
  const PAGES = [
    { id: "accueil", titre: "Accueil", long: "Accueil", ico: ICO.accueil, num: "" },
    { id: "etat", titre: "État", long: "État de la serre", ico: ICO.serre, num: "" },
    { id: "logement", titre: "Logement", long: "Mon logement", ico: ICO.logement, num: "01" },
    { id: "culture", titre: "Culture", long: "Ma culture", ico: ICO.culture, num: "02" },
    { id: "pour-toi", titre: "Pour toi", long: "Cultures pour toi", ico: ICO.pourtoi, num: "03" },
  ];
  function route() {
    const [, page = "accueil", param] = (location.hash || "#/accueil").split("/");
    return { page: page || "accueil", param };
  }
  function rendreNav(page) {
    const actif = { plante: "pour-toi", conseils: "etat" }[page] || page;
    document.getElementById("nav").innerHTML = PAGES.map(p => `<a href="#/${p.id}" ${p.id === actif ? 'aria-current="page"' : ""}>${svg(p.ico)}<span>${p.long}</span><span class="num">${p.num}</span></a>`).join("");
    document.getElementById("onglets").innerHTML = PAGES.map(p => `<a href="#/${p.id}" ${p.id === actif ? 'aria-current="page"' : ""}>${svg(p.ico)}<span>${p.titre}</span></a>`).join("");
  }
  let derniereRoute = "";
  function rendre() {
    const { page, param } = route(), cle = page + "/" + (param || "");
    const garderDefilement = cle === derniereRoute, y = window.scrollY;
    const ecrans = { accueil: ecranAccueil, etat: ecranEtat, logement: ecranLogement, culture: ecranCulture, "pour-toi": ecranPourToi, plante: () => ecranPlante(param), conseils: () => ecranConseils((param || "A").toUpperCase()) };
    const html = (ecrans[page] || ecranIntrouvable)();
    if (!html) return;
    app.innerHTML = html; rendreNav(page);
    document.title = (PAGES.find(p => p.id === page) || { long: page === "plante" && PAR_ID[param] ? PAR_ID[param].nom : "Conseils" }).long + " · Pousse-toi";
    if (garderDefilement) { window.scrollTo(0, y); app.querySelectorAll(".revele").forEach(el => { el.classList.add("vu"); compter(el); }); }
    else { window.scrollTo(0, 0); if (derniereRoute) app.focus({ preventScroll: true }); apresRendu(); }
    derniereRoute = cle;
    document.dispatchEvent(new CustomEvent("pousse:rendu", { detail: { page, param } }));
  }

  // --- Événements ----------------------------------------------------------
  app.addEventListener("change", ev => {
    const t = ev.target, { page } = route();
    if (page === "logement" && AXES.includes(t.name)) {
      etat.profil[t.name] = t.value; sauverProfil();
      const lien = document.getElementById("lien-reco"); if (lien) lien.textContent = compteReco();
      return;
    }
    if (page === "culture") {
      const b = brouillon(etat.bacActif);
      if (t.name === "etape") { b.etape = t.value; if (t.value === "semis" && !b.date) b.date = isoJour(aujourdhui()); return rendre(); }
      if (t.name === "stade") { b.stade = t.value; return majVerdict(); }
      if (t.id === "date-semis") { b.date = t.value; return majVerdict(); }
    }
  });
  app.addEventListener("input", ev => {
    const t = ev.target;
    if (route().page !== "culture") return;
    const b = brouillon(etat.bacActif);
    if (t.id === "recherche") {
      etat.recherche = t.value;
      const pos = t.selectionStart; rendre();
      const champ = document.getElementById("recherche"); champ.focus(); champ.setSelectionRange(pos, pos);
      return;
    }
    if (t.id === "variete") {
      b.variete = t.value.trim() || null;
      app.querySelectorAll('[data-action="variete"]').forEach(x => x.setAttribute("aria-pressed", "false"));
      return majVerdict();
    }
    if (t.id === "plante-libre") { b.plante_libre = t.value.trim() || null; majVerdict(); majBouton(); }
  });
  function majVerdict() { const v = document.getElementById("verdict"); if (v) v.innerHTML = verdictCulture(brouillon(etat.bacActif)); }
  function majBouton() {
    const b = brouillon(etat.bacActif), btn = app.querySelector('[data-action="enregistrer"]');
    if (!btn) return;
    btn.disabled = !(b.plante && (b.plante !== "autre" || b.plante_libre));
  }
  async function enregistrer(bac) {
    const b = brouillon(bac);
    if (!b.plante || (b.plante === "autre" && !b.plante_libre)) return false;
    const culture = { etape: b.etape, plante: b.plante };
    if (b.plante === "autre") culture.plante_libre = b.plante_libre;
    if (b.variete) culture.variete = b.variete;
    if (b.etape === "semis" && b.date) culture.date = b.date;
    if (b.etape === "en_cours" && b.stade) culture.stade = b.stade;
    if (!(await sauverCulture(bac, culture))) return false;
    delete etat.brouillons[bac]; toast(`Bac ${bac} enregistré`); location.hash = "#/conseils/" + bac;
    return true;
  }

  app.addEventListener("click", async ev => {
    const el = ev.target.closest("[data-action]");
    if (!el) return;
    const action = el.dataset.action;
    if (action === "bac") { etat.bacActif = el.dataset.bac; return rendre(); }
    if (action === "plante") {
      const b = brouillon(etat.bacActif);
      if (b.plante !== el.dataset.id) { b.plante = el.dataset.id; b.variete = null; }
      return rendre();
    }
    if (action === "variete") {
      const b = brouillon(etat.bacActif);
      b.variete = b.variete === el.dataset.nom ? null : el.dataset.nom;
      return rendre();
    }
    if (action === "choisir") {
      const b = brouillon(etat.bacActif);
      b.plante = el.dataset.id; b.variete = el.dataset.variete || null;
      location.hash = "#/culture";
      return;
    }
    if (action === "courbe") {
      etat.courbe = el.dataset.c;
      const carte = document.getElementById("carte-courbe"); if (carte) carte.innerHTML = blocCourbe();
      return;
    }
    if (action === "demo") { if (window.GERMAIN) window.GERMAIN.visite(); return; }
    if (action === "modifier") { etat.bacActif = el.dataset.bac; delete etat.brouillons[el.dataset.bac]; location.hash = "#/culture"; return; }
    if (action === "vider") {
      const bac = etat.bacActif;
      if (!confirm(`Vider le bac ${bac} ? La culture enregistrée sera oubliée.`)) return;
      if (await sauverCulture(bac, null)) { delete etat.brouillons[bac]; toast(`Bac ${bac} vidé`); rendre(); }
      return;
    }
    if (action === "enregistrer") await enregistrer(etat.bacActif);
  });

  window.addEventListener("hashchange", rendre);

  // --- Interface pour Germain, le guide (germain.js) ---------------------------
  let sauvegardeDemo = null;
  function modeDemo(actif) {
    if (actif && !etat.demo) {
      sauvegardeDemo = JSON.parse(JSON.stringify({ profil: etat.profil, cultures: etat.cultures, bacActif: etat.bacActif, courbe: etat.courbe }));
      Object.assign(etat, { demo: true, profil: {}, cultures: { A: null, B: null }, brouillons: {}, recherche: "", bacActif: "A" });
    } else if (!actif && etat.demo) {
      Object.assign(etat, sauvegardeDemo, { demo: false, brouillons: {}, recherche: "" });
      sauvegardeDemo = null;
    }
  }
  let pret;
  window.POUSSE = {
    etat, R, PLANTES, PAR_ID, SERRE, PROFIL, AXES, GESTES,
    rendre, route, toast, nomCulture, profilVide, profilComplet, brouillon, enregistrer, modeDemo, resumeProfil,
    aller(hash) { if (location.hash === hash) rendre(); else location.hash = hash; },
    definirProfil(axe, valeur) { etat.profil[axe] = valeur; sauverProfil(); },
    get pret() { return pret; },
  };

  // --- Démarrage -----------------------------------------------------------
  function intro() {
    const el = document.getElementById("intro");
    let vue = false; try { vue = sessionStorage.getItem("intro") === "1"; sessionStorage.setItem("intro", "1"); } catch (e) { /* navigation privée */ }
    if (vue || MOUVEMENT_REDUIT) { el.remove(); return; }
    setTimeout(() => el.classList.add("fini"), 2500);
    setTimeout(() => el.remove(), 3300);
    el.addEventListener("click", () => el.classList.add("fini"));
  }

  intro();
  pret = charger().then(() => {
    rendre();
    setInterval(async () => {
      await Promise.all([chargerReleve(), chargerHistorique()]);
      if (route().page === "etat" && !etat.demo) rendre();
    }, 60000);
  });
})();
