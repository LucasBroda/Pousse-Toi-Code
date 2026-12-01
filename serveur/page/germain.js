// Pousse-toi — Germain, le jardinier guide.
//
// Un personnage en bas à droite de la page, qui :
//   - répond aux questions courantes à partir de réponses préparées et des
//     données de l'application (catalogue, profil, relevé, seuils) ;
//   - fait une visite guidée complète de l'application, en remplissant un
//     profil et une culture de démonstration, puis rend les vrais réglages.
// Ce n'est pas une intelligence artificielle : tout tourne dans la page, sans
// Internet ni service extérieur (D-06).
"use strict";
(function () {
  const P = window.POUSSE;
  if (!P) return;
  const norm = t => String(t).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’']/g, " ");
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const attendre = ms => new Promise(r => setTimeout(r, ms));
  const q = sel => document.querySelector(sel);
  const ico = d => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const MOUVEMENT_REDUIT = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // --- Le personnage -------------------------------------------------------
  function avatar(cls) {
    return `<svg class="${cls || ""}" viewBox="0 0 100 100" aria-hidden="true">
      <g class="g-corps">
        <path d="M17 104C19 82 33 72 50 72S81 82 83 104Z" fill="#E9DCC3"/>
        <path d="M32 104V83Q50 89 68 83V104Z" fill="#3E6E4F"/>
        <path d="M36 82L40 73M64 82L60 73" stroke="#2B5039" stroke-width="3" stroke-linecap="round"/>
        <rect x="43" y="90" width="14" height="9" rx="2.5" fill="#2B5039"/>
        <path d="M50 90V83" stroke="#6E9A73" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M50 85C47 85 45.4 83 45.4 80.4 48 80.4 50 82 50 85ZM50 84C50 81.4 51.6 79.8 54.2 79.8 54.2 82.4 52.6 84 50 84Z" fill="#6E9A73"/>
        <g class="g-bras"><path d="M75 88C84 82 88 73 87 65" stroke="#E9DCC3" stroke-width="7.5" stroke-linecap="round" fill="none"/><circle cx="87" cy="61.5" r="5.2" fill="#E8B48C"/></g>
        <circle cx="50" cy="52" r="20.5" fill="#EDBE95"/>
        <ellipse cx="38.5" cy="57" rx="3.8" ry="2.6" fill="#E48F72" opacity=".45"/><ellipse cx="61.5" cy="57" rx="3.8" ry="2.6" fill="#E48F72" opacity=".45"/>
        <path d="M31.5 56C32 67 40.5 74 50 74S68 67 68.5 56C63 63 57 64.5 50 64.5S37 63 31.5 56Z" fill="#D8CFC1"/>
        <path d="M42 60.5C45 58.5 48 58.6 50 60 52 58.6 55 58.5 58 60.5 55 62.4 52 62 50 61 48 62 45 62.4 42 60.5Z" fill="#C9BFAF"/>
        <g class="g-yeux"><circle cx="43" cy="50" r="2.4" fill="#22302A"/><circle cx="57" cy="50" r="2.4" fill="#22302A"/></g>
        <path d="M39.5 45.5Q43 44 46 45.3M54 45.3Q57 44 60.5 45.5" stroke="#8A7B68" stroke-width="1.6" fill="none" stroke-linecap="round"/>
        <circle cx="50" cy="55.5" r="2.6" fill="#E3A07E"/>
        <path d="M46.5 64.5Q50 66.5 53.5 64.5" stroke="#22302A" stroke-width="1.6" fill="none" stroke-linecap="round"/>
        <g class="g-chapeau"><ellipse cx="50" cy="35.5" rx="30" ry="6.6" fill="#D6AF66"/><path d="M35 35.5C35 22.5 41 16.5 50 16.5S65 22.5 65 35.5Z" fill="#E6C47E"/><path d="M35.4 30.5H64.6V34.6H35.4Z" fill="#B8653F"/><path d="M60 26C64 21.5 68.5 21.5 71 23.8 67.5 26.2 64 27 60 26Z" fill="#6E9A73"/></g>
      </g></svg>`;
  }

  // --- Interface ------------------------------------------------------------
  const ICO_FERMER = "M7 7l10 10M17 7 7 17", ICO_ENVOI = "M4.5 12h14M13 6.5l5.5 5.5-5.5 5.5";
  const conteneur = document.createElement("div");
  conteneur.innerHTML = `
    <button type="button" class="germain-btn" id="g-btn" aria-label="Ouvrir Germain, le jardinier guide" aria-expanded="false" aria-controls="g-panneau">${avatar("")}<span class="pastille-msg" id="g-pastille"></span></button>
    <div class="germain-bulle" id="g-bulle" role="button" tabindex="-1">Je te fais visiter&nbsp;?<small>Germain, jardinier de la serre</small></div>
    <section class="germain-panneau" id="g-panneau" role="dialog" aria-label="Germain, le jardinier guide">
      <header class="gp-tete">${avatar("av")}<div><b>Germain</b><small>Jardinier de la serre · guide hors ligne</small></div><button type="button" class="fermer" id="g-fermer" aria-label="Fermer">${ico(ICO_FERMER)}</button></header>
      <div class="gp-fil" id="g-fil" aria-live="polite"></div>
      <div class="gp-suggestions" id="g-sugg"></div>
      <form class="gp-saisie" id="g-form"><input id="g-champ" placeholder="Pose ta question, ex. « et la tomate ? »" autocomplete="off" maxlength="200" aria-label="Ta question"><button type="submit" aria-label="Envoyer">${ico(ICO_ENVOI)}</button></form>
    </section>`;
  document.body.append(...conteneur.children);
  const bouton = q("#g-btn"), bulle = q("#g-bulle"), panneau = q("#g-panneau"), fil = q("#g-fil"), sugg = q("#g-sugg"), champ = q("#g-champ");

  let ouvert = false;
  function ouvrir() {
    ouvert = true; panneau.classList.add("ouvert"); bouton.setAttribute("aria-expanded", "true");
    bulle.classList.remove("vu"); q("#g-pastille").hidden = true;
    if (!fil.children.length) accueil();
    setTimeout(() => champ.focus({ preventScroll: true }), 350);
  }
  function fermer() { ouvert = false; panneau.classList.remove("ouvert"); bouton.setAttribute("aria-expanded", "false"); }
  bouton.addEventListener("click", () => (ouvert ? fermer() : ouvrir()));
  bulle.addEventListener("click", ouvrir);
  q("#g-fermer").addEventListener("click", fermer);
  document.addEventListener("keydown", e => { if (e.key === "Escape" && ouvert && !visite.active) fermer(); });
  panneau.addEventListener("click", e => {
    const lien = e.target.closest("a.lien-btn");
    if (lien && window.innerWidth < 720) fermer();
    const b = e.target.closest("[data-g]");
    if (b) agir(b.dataset.g, b.dataset.v);
  });
  q("#g-form").addEventListener("submit", e => {
    e.preventDefault();
    const t = champ.value.trim();
    if (!t) return;
    champ.value = ""; moi(t); repondre(t);
  });

  // Germain salue une fois par session, après quelques secondes.
  (function saluer() {
    let deja = false; try { deja = sessionStorage.getItem("germain") === "1"; sessionStorage.setItem("germain", "1"); } catch (e) { /* privé */ }
    if (deja) { q("#g-pastille").hidden = true; return; }
    setTimeout(() => {
      if (ouvert || visite.active) return;
      bouton.classList.add("salue"); bulle.classList.add("vu");
      setTimeout(() => { bulle.classList.remove("vu"); bouton.classList.remove("salue"); }, 9000);
    }, 4200);
  })();

  // --- Fil de discussion ----------------------------------------------------
  function moi(texte) {
    const d = document.createElement("div"); d.className = "msg moi"; d.textContent = texte; fil.append(d); defiler();
  }
  let fileAttente = Promise.resolve();
  function dire(html, suggestions) {
    fileAttente = fileAttente.then(async () => {
      const ecrit = document.createElement("div"); ecrit.className = "ecrit"; ecrit.innerHTML = "<i></i><i></i><i></i>";
      fil.append(ecrit); defiler();
      await attendre(MOUVEMENT_REDUIT ? 50 : Math.min(1100, 380 + html.length * 2.2));
      ecrit.remove();
      const d = document.createElement("div"); d.className = "msg g"; d.innerHTML = html; fil.append(d); defiler();
      if (suggestions) proposer(suggestions);
    });
    return fileAttente;
  }
  function defiler() { fil.scrollTop = fil.scrollHeight; }
  const SUGG_BASE = [["visite", "Faire la visite guidée", true], ["question", "Que puis-je cultiver ?"], ["question", "Que veulent dire les voyants ?"], ["question", "Comment marche l'arrosage ?"], ["question", "Et la tomate ?"], ["question", "Mes données vont où ?"]];
  function proposer(liste) {
    sugg.innerHTML = liste.map(([g, texte, fort]) => `<button type="button" data-g="${g}" data-v="${esc(texte)}" class="${fort ? "fort" : ""}">${esc(texte)}</button>`).join("");
  }
  function agir(g, v) {
    if (g === "visite") { fermer(); visite.demarrer(false); return; }
    if (g === "visite-auto") { fermer(); visite.demarrer(true); return; }
    moi(v); repondre(v);
  }
  function accueil() {
    dire("Bonjour, moi c'est <b>Germain</b>, le jardinier de la serre.");
    dire("Je connais la serre, les 17 plantes du catalogue et chaque écran de l'application. Je ne suis pas une intelligence artificielle : je fonctionne dans la page, sans Internet, avec des réponses préparées par l'équipe.");
    dire("Je peux te faire visiter toute l'application, ou répondre à tes questions.", [["visite", "Faire la visite guidée", true], ["visite-auto", "Visite automatique"], ...SUGG_BASE.slice(1)]);
  }

  // --- Réponses -------------------------------------------------------------
  const lien = (href, texte) => `<a class="lien-btn" href="${href}">${texte}</a>`;
  const seuils = () => (P.etat.config && P.etat.config.seuils) || { sol_humidite_min_pct: 40, air_temperature_min_c: 8, air_temperature_max_c: 25, air_humidite_max_pct: 80, lumiere_min_lux: 2000 };
  const SYNONYMES = { laitue: "salade", laitues: "salade", mesclun: "salade", fraise: "fraisier", fraises: "fraisier", poivron: "piment", poivrons: "piment", cresson: "pousses", "micro pousses": "pousses", "jeunes pousses": "pousses", haricots: "haricot", courgettes: "courgette" };

  function plantesCitees(texte) {
    const t = " " + norm(texte).replace(/[^a-z0-9 ]/g, " ") + " ";
    const trouvees = [];
    for (const p of P.PLANTES) {
      const cles = [norm(p.nom), p.id, norm(p.nom).split(" ")[0]];
      let variete = null;
      for (const v of p.varietes) { const n = norm(v.nom).replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim(); if (n.length > 3 && t.includes(" " + n.split(" (")[0] + " ")) variete = v; }
      const cite = cles.some(c => c.length > 2 && (t.includes(" " + c + " ") || t.includes(" " + c + "s "))) || Object.entries(SYNONYMES).some(([mot, id]) => id === p.id && t.includes(" " + mot + " "));
      if (cite || variete) trouvees.push({ p, variete });
    }
    return trouvees;
  }

  function avisPlante({ p, variete }) {
    const profil = P.etat.profil, R = P.R;
    const e = variete ? R.evaluerVariete(p, variete, profil) : R.evaluer(p, profil);
    const statut = R.STATUTS[e.niveau];
    const raisons = (variete ? e.criteres.slice().sort((a, b) => b.niveau - a.niveau) : R.raisons(e, 3)).slice(0, 3);
    const nom = variete ? `${p.nom} « ${variete.nom} »` : p.nom;
    let html = `<b>${esc(nom)}</b> : <b>culture ${statut.libelle.toLowerCase()}</b>${P.profilVide() ? " (je ne connais pas encore ton logement, je ne regarde que les limites de la serre)" : " pour toi"}.<ul>${raisons.map(k => `<li>${esc(k.texte)}</li>`).join("")}</ul>`;
    if (!variete && e.varieteConseillee) html += `${e.niveau >= 2 ? "Au mieux" : "Mon conseil"} : la variété <b>${esc(e.varieteConseillee)}</b>.`;
    if (p.validee && e.niveau < 2) html += " C'est une des deux cultures validées avec la cliente, la serre est réglée pour elle.";
    return html + `<br>${lien("#/plante/" + p.id, "Voir la fiche")}`;
  }

  const INTENTIONS = [
    { motifs: /\b(visite|demo|demonstration|tour|montre|guide moi|presente)/, rep: () => { dire("Avec plaisir ! Je mets tes réglages de côté et je te montre tout.", null).then(() => { fermer(); visite.demarrer(false); }); return null; } },
    { motifs: /^(bonjour|salut|coucou|hello|bonsoir|hey)\b/, rep: () => ["Bonjour ! Qu'est-ce qui te ferait plaisir de cultiver ?", SUGG_BASE] },
    { motifs: /\b(merci|super|genial|top|parfait)\b/, rep: () => ["Avec plaisir. Bonne culture !", SUGG_BASE] },
    { motifs: /\b(voyant|voyants|led|clignot|buzzer)/, rep: () => [`Trois voyants à l'avant de la serre, comme sur la vraie : <b>eau</b>, <b>lumière</b>, <b>chaleur</b>, plus un buzzer.<ul><li>Éteint : tout va bien.</li><li>Allumé : un geste à faire, sans urgence.</li><li>Clignotant, avec des bips : c'est urgent.</li></ul>Ils marchent même si le serveur ou le Wi-Fi est coupé. ${lien("#/etat", "Voir l'état de la serre")}`] },
    { motifs: /\b(arros|pompe|reservoir|sec|seche|secheresse|goutte)/, rep: () => { const s = seuils(), a = (P.etat.config || {}).arrosage || {}; return [`La serre arrose seule, <b>bac par bac</b> : une pompe péristaltique par bac. Quand la terre descend sous ${s.sol_humidite_min_pct} % d'humidité, elle verse ${a.dose_ml || 100} ml puis attend ${a.delai_entre_doses_min || 60} min avant de remesurer. Au plus 500 ml par jour et par bac.<br>Ton seul travail : garder de l'eau dans le réservoir. Ces seuils sont encore provisoires (D-30).`]; } },
    { motifs: /\b(lumiere|soleil|sombre|fenetre|eclairage|lampe|lux|nord|sud)\b/, rep: () => [`La serre n'a <b>pas d'éclairage</b>, c'est un choix fait avec la cliente : toute la lumière vient de ta fenêtre. Quand elle reçoit moins de ${(seuils().lumiere_min_lux || 2000).toLocaleString("fr-FR")} lux en journée, le voyant lumière s'allume : rapproche-la de la vitre ou dégage la fenêtre.<br>En hiver, les jours sont courts : préfère les salades, la mâche ou les jeunes pousses.`] },
    { motifs: /\b(chaleur|temperature|froid|chaud|ventil|radiateur|degre)/, rep: () => { const s = seuils(); return [`La serre surveille l'air : plage de ${s.air_temperature_min_c} à ${s.air_temperature_max_c} °C. Au-dessus de ${s.air_temperature_max_c} °C ou ${s.air_humidite_max_pct} % d'humidité, le ventilateur s'allume ; il ne descend pas sous la température de ta pièce. Une pièce à 16-22 °C convient à la plupart des légumes-feuilles.`]; } },
    { motifs: /\b(absen|vacances|partir|pars|voyage|weekend|week end)/, rep: () => ["Avant de partir, remplis le réservoir : la serre arrose seule, au plus 500 ml par jour et par bac. Pour une absence longue, évite les cultures à récolter pile au bon moment, comme le radis : sème-les à ton retour."] },
    { motifs: /\b(semis|semer|seme|levee|graine|graines|repiqu|plants?)\b/, rep: () => [`Dans « Ma culture », tu indiques si tu <b>sèmes</b> (avec la date) ou si tu as <b>déjà des plants</b> (avec leur stade). Pour un semis, je te montre un calendrier : levée, puis fenêtre de récolte. Tant que les plantules ont moins de 3 ou 4 feuilles, la terre doit rester plus humide. ${lien("#/culture", "Ma culture")}`] },
    { motifs: /\b(variete|varietes|sorte)\b/, rep: () => ["La variété compte : une carotte ronde de Paris tient dans 15 cm de terre, une Nantaise non ; une tomate Micro Tom tient sous le couvercle, une tomate cerise non. Choisis-la dans « Ma culture », je l'évalue aussi."] },
    { motifs: /\b(que|quoi|quel|quelle|quelles)\b.*\b(cultiv|plant|seme|semer|faire pousser|pousser)|\b(conseil|recommand|facile|debutant|ideal)/, rep: () => {
      const c = P.R.classer(P.PLANTES, P.etat.profil).filter(e => e.niveau === 0).slice(0, 4);
      const intro = P.profilVide() ? "Sans connaître ton logement, je ne regarde que les limites de la serre. Voici ce qui y pousse le mieux :" : `Chez toi (${esc(P.resumeProfil())}), je te conseille :`;
      const liste = c.length ? `<ul>${c.map(e => `<li><b>${esc(e.plante.nom)}</b>${e.varieteConseillee ? `, variété ${esc(e.varieteConseillee)}` : ""} : ${esc(e.plante.resume)}</li>`).join("")}</ul>` : " rien n'est parfait, mais plusieurs plantes sont possibles avec précautions.";
      return [intro + liste + (P.profilVide() ? lien("#/logement", "Décrire mon logement") : "") + lien("#/pour-toi", "Toutes les recommandations")];
    } },
    { motifs: /\b(etat|mesure|mesures|capteur|humidite|maintenant|en ce moment)\b/, rep: () => {
      const r = P.etat.releve;
      if (!r) return ["Je n'arrive pas à joindre le serveur de la serre. Les voyants de la serre restent la référence."];
      const allumes = ["eau", "lumiere", "chaleur"].filter(k => r["voyant_" + k] && r["voyant_" + k] !== "ok");
      const f = n => n == null ? "—" : Number(n).toLocaleString("fr-FR", { maximumFractionDigits: 1 });
      return [`${P.etat.source === "demo" ? "Valeurs de démonstration : " : ""}bac A à ${f(r.sol_a_humidite_pct)} %, bac B à ${f(r.sol_b_humidite_pct)} %, air à ${f(r.air_temperature_c)} °C, ${f(r.lumiere_lux)} lux. ${allumes.length ? `Voyant${allumes.length > 1 ? "s" : ""} allumé${allumes.length > 1 ? "s" : ""} : ${allumes.map(k => P.GESTES[k].nom.toLowerCase()).join(", ")}.` : "Aucun voyant allumé."} ${lien("#/etat", "Voir l'état")}`];
    } },
    { motifs: /\b(serre|dimension|taille|hauteur|terre|bois|caisse|bac|bacs|roulette)/, rep: () => ["La serre : une caisse en contreplaqué de récupération de 60 × 50 × 50 cm, faces avant et arrière en polycarbonate, couvercle qui s'ouvre par le dessus, quatre roulettes. Dedans : 46,4 cm de hauteur, deux bacs (A et B) avec environ 15 cm de terre chacun, sur billes d'argile et géotextile. La terre ne touche jamais le bois."] },
    { motifs: /\b(internet|cloud|abonnement|donnee|donnees|wifi|wi fi|prive|ia|intelligence|chatgpt|compte)/, rep: () => ["Rien ne sort de chez toi : cette page est servie par la serre elle-même, sur ton réseau local, sans Cloud, sans compte et sans abonnement. Moi non plus je ne suis pas une IA : mes réponses sont écrites à l'avance et tournent dans la page, sans Internet."] },
    { motifs: /\b(equipe|qui|projet|junia|isen|etudiant|cliente|createur)/, rep: () => ["Pousse-toi est le projet AP5 de cinq élèves ingénieurs de JUNIA : Axel Fournier (matériel), Lucas Broda (firmware), Valentin Delattre (serveur et application), Julien Delattre (Scrum Master) et Lucas Manche (Product Owner, agronomie). La cliente a validé la salade à couper et le radis comme premières cultures."] },
  ];

  function repondre(texte) {
    const t = norm(texte);
    const plantes = plantesCitees(texte);
    if (plantes.length && !/\b(visite|demo)\b/.test(t)) {
      plantes.slice(0, 2).forEach((x, i) => dire(avisPlante(x), i === Math.min(plantes.length, 2) - 1 ? [["question", "Que puis-je cultiver ?"], ["question", "Comment marche l'arrosage ?"], ["visite", "Faire la visite guidée", true]] : null));
      return;
    }
    for (const it of INTENTIONS) {
      if (!it.motifs.test(t)) continue;
      const r = it.rep();
      if (r) dire(r[0], r[1] || SUGG_BASE.filter(([, s]) => norm(s) !== t));
      return;
    }
    dire("Je n'ai pas de réponse préparée pour ça. Essaie avec le nom d'une plante (« et le basilic ? »), ou parle-moi des voyants, de l'arrosage, de la lumière, de tes absences…", SUGG_BASE);
  }

  // --- Visite guidée --------------------------------------------------------
  const premier = sel => () => q(sel);
  const carteDe = sel => () => { const el = q(sel); return el ? el.closest(".carte") || el : null; };
  const ETAPES = [
    { route: "#/accueil", cible: premier(".accueil-heros"), texte: "Bienvenue ! Je te montre toute l'application en deux minutes. <b>Tes vrais réglages sont mis de côté</b> pendant la visite et reviennent à la fin." },
    { route: "#/accueil", cible: premier(".illus"), texte: "Voici la serre : une caisse en bois de récupération, <b>deux bacs avec une pompe chacun</b>, un ventilateur qui fait traverser l'air, et trois voyants à l'avant." },
    { route: "#/etat", cible: premier(".voyants"), texte: "L'<b>état de la serre</b>. Les trois voyants sont ceux de la vraie serre : éteint, tout va bien ; allumé, un geste à faire ; clignotant, c'est urgent." },
    { route: "#/etat", cible: () => q(".gestes") || q(".voyants"), texte: () => q(".gestes") ? "Quand un voyant s'allume, je te dis <b>quel geste faire</b>. Pas de lampe dans la serre : s'il manque de lumière, c'est à toi de la rapprocher de la fenêtre." : "Aucun geste à faire en ce moment : quand un voyant s'allume, la page explique quoi faire." },
    { route: "#/etat", cible: () => { const a = q('a.carte[data-bac="A"]'); return a; }, texte: "L'<b>humidité du sol</b> de chaque bac. Le petit trait orange marque le seuil d'arrosage : en dessous, la pompe du bac se déclenche toute seule." },
    { route: "#/etat", cible: premier("#carte-courbe"), texte: "Les <b>24 dernières heures</b> : on voit la terre sécher, puis remonter d'un coup à chaque arrosage. Les onglets montrent aussi l'air et la lumière." },
    { route: "#/logement", cible: premier("#form-profil fieldset:nth-of-type(1)"), action: () => choisirOption("temperature", "tempere"), texte: "<b>Étape 1 : ton logement.</b> Je réponds pour toi : une pièce entre 16 et 22 °C." },
    { route: "#/logement", cible: premier("#form-profil fieldset:nth-of-type(2)"), action: () => choisirOption("temps", "semaine"), texte: "Peu de temps : quelques minutes par semaine. Les plantes à tailler ou à polliniser seront déconseillées." },
    { route: "#/logement", cible: premier("#form-profil fieldset:nth-of-type(3)"), action: () => choisirOption("lumiere", "est_ouest"), texte: "Une fenêtre à l'est ou à l'ouest. Sans éclairage, la lumière compte beaucoup, surtout en hiver." },
    { route: "#/logement", cible: premier("#form-profil fieldset:nth-of-type(4)"), action: () => choisirOption("absences", "quelques_jours"), texte: "Et des absences de quelques jours : la serre arrose seule tant que le réservoir est plein." },
    { route: "#/logement", cible: carteDe(".reglages"), texte: "Les <b>limites de la serre</b> sont toujours prises en compte : 46,4 cm de haut, environ 15 cm de terre, pas de lampe, deux bacs." },
    { route: "#/culture", cible: premier(".segment"), texte: "<b>Étape 2 : ta culture</b>, bac par bac. Une pompe par bac : tu peux cultiver deux plantes différentes." },
    { route: "#/culture", cible: () => { const i = q('input[name="etape"]'); return i ? i.closest("fieldset") : null; }, action: () => cocher('input[name="etape"][value="semis"]'), texte: "Tu fais un <b>semis</b>, ou tu as déjà des plants ? Je choisis « Je sème »." },
    { route: "#/culture", cible: premier("#puces"), action: () => cliquer('[data-action="plante"][data-id="salade"]'), texte: "Les plantes sont classées pour ton logement : <b>vert</b> conseillée, <b>ambre</b> avec précautions, <b>rouge</b> déconseillée. Je prends la salade à couper, validée avec la cliente." },
    { route: "#/culture", cible: () => { const v = q('[data-action="variete"]'); return v ? v.closest(".question") : null; }, action: () => cliquer('[data-action="variete"][data-nom="Feuille de chêne blonde"]', true), texte: "Puis la <b>variété</b>, si tu la connais : feuille de chêne blonde. Chaque variété a aussi sa pastille." },
    { route: "#/culture", cible: premier("#verdict"), texte: "Mon <b>avis</b>, avec les raisons : ce qui va bien chez toi, ce qui tient dans la serre, et ce que ça change pour un semis." },
    { route: "#/conseils/A", avant: () => { const b = P.brouillon("A"); if (!b.plante) Object.assign(b, { etape: "semis", plante: "salade", variete: "Feuille de chêne blonde" }); return P.enregistrer("A"); }, cible: carteDe(".frise"), texte: "Bac A enregistré. Voici le <b>calendrier du semis</b> : levée, puis fenêtre de récolte." },
    { route: "#/conseils/A", cible: carteDe(".liste"), texte: "Les <b>conseils du moment</b>, adaptés à ton logement et au stade de la plante." },
    { route: "#/conseils/A", cible: carteDe(".reglages"), texte: "Et les <b>réglages de la serre</b> pour ce bac : ce sont encore les seuils provisoires, communs aux deux bacs." },
    { route: "#/pour-toi", cible: () => q("main .section .grille"), texte: "<b>Étape 3 : les cultures pour toi.</b> D'abord celles qui iront bien chez toi…" },
    { route: "#/pour-toi", cible: () => { const s = document.querySelectorAll("main .section .grille"); return s[s.length - 1]; }, texte: "…et celles que je <b>déconseille</b>, toujours avec la raison. La tomate, par exemple : trop haute pour la serre et trop gourmande en soleil sans lampe." },
    { route: "#/plante/tomate", cible: premier(".chiffres"), texte: "Chaque plante a sa <b>fiche</b> : taille adulte, racines, température, lumière, durées, variétés et signes à surveiller." },
    { route: "#/accueil", cible: premier("#g-btn"), fin: true, texte: "C'est tout ! <b>Tes réglages sont revenus.</b> Je reste ici, en bas à droite : pose-moi tes questions quand tu veux." },
  ];

  function centre(el) { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }
  function fantome(el) {
    const [x, y] = centre(el), f = document.createElement("div");
    f.className = "clic-fantome"; f.style.left = x + "px"; f.style.top = y + "px";
    document.body.append(f); setTimeout(() => f.remove(), 800);
  }
  async function choisirOption(axe, valeur) {
    const input = q(`input[name="${axe}"][value="${valeur}"]`);
    if (!input || input.checked) return;
    const label = input.closest("label"); fantome(label); await attendre(220);
    label.click();
  }
  async function cocher(sel) {
    const input = q(sel);
    if (!input || input.checked) return;
    fantome(input.closest("label")); await attendre(220); input.closest("label").click();
  }
  async function cliquer(sel, siInactif) {
    const el = q(sel);
    if (!el || (siInactif && el.getAttribute("aria-pressed") === "true") || el.getAttribute("aria-pressed") === "true") return;
    fantome(el); await attendre(220); el.click();
  }
  function attendreRendu(hash) {
    return new Promise(resolve => {
      if (location.hash === hash) { P.rendre(); return setTimeout(resolve, 60); }
      const f = () => { document.removeEventListener("pousse:rendu", f); setTimeout(resolve, 60); };
      document.addEventListener("pousse:rendu", f);
      location.hash = hash;
      setTimeout(f, 1500);
    });
  }

  const visite = {
    active: false, i: 0, auto: false, minuteur: null, elements: null,
    async demarrer(auto) {
      if (this.active) return;
      await P.pret;
      this.active = true; this.auto = !!auto; this.i = 0;
      bulle.classList.remove("vu");
      P.modeDemo(true);
      this.construire();
      await this.aller(0);
    },
    construire() {
      const voile = document.createElement("div"); voile.className = "visite-voile";
      const cible = document.createElement("div"); cible.className = "visite-cible";
      const carte = document.createElement("div"); carte.className = "visite-carte"; carte.setAttribute("role", "dialog"); carte.setAttribute("aria-live", "polite");
      carte.innerHTML = `<div class="vc-tete">${avatar("")}<div><b>Germain</b><small id="vc-pas"></small></div></div><p id="vc-texte"></p>
        <div class="visite-progres"><i id="vc-barre"></i></div>
        <div class="visite-boutons"><button type="button" class="quitter" data-v="quitter">Quitter</button><button type="button" class="auto" data-v="auto" aria-pressed="false">▶ Auto</button>
        <button type="button" class="btn btn-ligne" data-v="prec">Retour</button><button type="button" class="btn btn-plein" data-v="suiv">Suivant</button></div>`;
      document.body.append(voile, cible, carte);
      this.elements = { voile, cible, carte };
      carte.addEventListener("click", e => {
        const b = e.target.closest("[data-v]"); if (!b) return;
        if (b.dataset.v === "quitter") this.terminer(true);
        if (b.dataset.v === "suiv") this.suivant();
        if (b.dataset.v === "prec") this.aller(Math.max(0, this.i - 1));
        if (b.dataset.v === "auto") { this.auto = !this.auto; this.majAuto(); if (this.auto) this.programmer(); else clearTimeout(this.minuteur); }
      });
      this.clavier = e => {
        if (!this.active) return;
        if (e.key === "Escape") this.terminer(true);
        if (e.key === "ArrowRight") this.suivant();
        if (e.key === "ArrowLeft") this.aller(Math.max(0, this.i - 1));
      };
      document.addEventListener("keydown", this.clavier);
      this.surRedim = () => this.placer();
      window.addEventListener("resize", this.surRedim);
      this.majAuto();
    },
    majAuto() { const b = this.elements.carte.querySelector('[data-v="auto"]'); b.setAttribute("aria-pressed", String(this.auto)); b.textContent = this.auto ? "❚❚ Pause" : "▶ Auto"; },
    suivant() { if (this.i >= ETAPES.length - 1) this.terminer(false); else this.aller(this.i + 1); },
    async aller(i) {
      clearTimeout(this.minuteur);
      this.i = i;
      const etape = ETAPES[i], jeton = (this.jeton = {});
      const { carte } = this.elements;
      carte.style.opacity = ".55";
      // Jamais d'action sur les vrais réglages : la démo est rétablie si l'on
      // revient en arrière depuis la dernière étape.
      if (etape.fin) P.modeDemo(false); else if (!P.etat.demo) P.modeDemo(true);
      if (etape.avant) await etape.avant();
      await attendreRendu(etape.route);
      await attendre(MOUVEMENT_REDUIT ? 50 : 380);
      if (jeton !== this.jeton) return;
      q("#vc-pas").textContent = `Étape ${i + 1} sur ${ETAPES.length}`;
      q("#vc-texte").innerHTML = typeof etape.texte === "function" ? etape.texte() : etape.texte;
      q("#vc-barre").style.width = ((i + 1) / ETAPES.length * 100) + "%";
      carte.querySelector('[data-v="suiv"]').textContent = etape.fin ? "Terminer" : "Suivant";
      carte.querySelector('[data-v="prec"]').disabled = i === 0;
      this.cibleCourante = etape.cible;
      this.placer(true);
      carte.style.opacity = "1";
      if (etape.action) {
        await attendre(MOUVEMENT_REDUIT ? 100 : 650);
        if (jeton !== this.jeton) return;
        await etape.action();
        await attendre(180);
        this.placer(false);
      }
      if (this.auto) this.programmer();
    },
    programmer() {
      clearTimeout(this.minuteur);
      const t = q("#vc-texte").textContent.length;
      this.minuteur = setTimeout(() => this.suivant(), 2600 + t * 42);
    },
    placer(defiler) {
      if (!this.active) return;
      const el = this.cibleCourante && this.cibleCourante();
      const { cible, carte } = this.elements;
      const mobile = window.innerWidth < 720, vh = window.innerHeight, vw = window.innerWidth;
      const hCarte = carte.offsetHeight || 200;
      if (!el) { cible.style.cssText = `top:${vh / 2}px;left:${vw / 2}px;width:0;height:0`; carte.style.top = Math.max(12, (vh - hCarte) / 2) + "px"; carte.style.left = Math.max(12, (vw - carte.offsetWidth) / 2) + "px"; return; }
      if (defiler) {
        const r = el.getBoundingClientRect();
        const zone = mobile ? vh - hCarte - 96 : vh;
        const voulu = r.height < zone - 40 ? r.top - (zone - r.height) / 2 : r.top - 70;
        if (el.id !== "g-btn") window.scrollBy(0, voulu);
      }
      const r = el.getBoundingClientRect(), m = 8;
      const top = Math.max(6, r.top - m), bas = Math.min(vh - 6, r.bottom + m);
      cible.style.cssText = `top:${top}px;left:${Math.max(6, r.left - m)}px;width:${Math.min(vw - 12, r.width + 2 * m)}px;height:${Math.max(0, bas - top)}px`;
      let cy, cx;
      if (mobile) { cy = vh - hCarte - 84; cx = (vw - carte.offsetWidth) / 2; }
      else {
        cx = Math.min(vw - carte.offsetWidth - 16, Math.max(16, r.left + r.width / 2 - carte.offsetWidth / 2));
        if (bas + hCarte + 18 < vh) cy = bas + 14;
        else if (top - hCarte - 18 > 0) cy = top - hCarte - 14;
        else { cy = vh - hCarte - 20; cx = r.left > vw / 2 ? 24 : vw - carte.offsetWidth - 24; }
        if (el.id === "g-btn") { cy = r.top - hCarte - 16; cx = vw - carte.offsetWidth - 24; }
      }
      carte.style.top = Math.max(10, cy) + "px"; carte.style.left = Math.max(10, cx) + "px";
    },
    terminer(interrompue) {
      if (!this.active) return;
      clearTimeout(this.minuteur);
      this.active = false; this.jeton = null;
      Object.values(this.elements).forEach(el => el.remove());
      document.removeEventListener("keydown", this.clavier);
      window.removeEventListener("resize", this.surRedim);
      P.modeDemo(false);
      if (interrompue || location.hash !== "#/accueil") P.aller("#/accueil"); else P.rendre();
      P.toast("Visite terminée : tes réglages sont restaurés");
      bouton.classList.add("salue"); setTimeout(() => bouton.classList.remove("salue"), 2600);
    },
  };
  window.addEventListener("scroll", () => { if (visite.active) visite.placer(false); }, { passive: true });

  window.GERMAIN = { avatar, ouvrir, fermer, visite: auto => visite.demarrer(auto), repondre, plantesCitees };
})();
