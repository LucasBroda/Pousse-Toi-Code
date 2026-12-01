// Tests du moteur de recommandation. Lancement : node --test tests/
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const R = require(path.join(__dirname, "..", "page", "recommandation.js"));
const { PLANTES, SERRE } = require(path.join(__dirname, "..", "page", "plantes.js"));

const HIVER = new Date("2026-12-01T12:00:00");
const ETE = new Date("2027-06-15T12:00:00");
const plante = id => PLANTES.find(p => p.id === id);
const statut = (id, profil, jour = HIVER) => R.evaluer(plante(id), profil, jour).statut.id;
// Profil de la maquette de l'équipe (19/11/2026).
const MAQUETTE = { temperature: "tempere", temps: "semaine", lumiere: "est_ouest", absences: "rarement" };

test("catalogue : identifiants uniques, champs complets, cultures D-31 en tête", () => {
  const ids = PLANTES.map(p => p.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const p of PLANTES) {
    for (const champ of ["nom", "type", "resume", "hauteur", "racines", "temp", "lumiere", "entretien", "entretien_texte", "recolte", "levee", "varietes", "semis", "culture", "recolte_texte"])
      assert.ok(p[champ] !== undefined, `${p.id}.${champ}`);
    assert.match(p.id, /^[a-z0-9_]{1,40}$/);
    assert.ok(p.varietes.length >= 2, p.id);
    if (p.fenetre === "courte") assert.ok(p.fenetre_texte, p.id);
  }
  assert.deepEqual(PLANTES.filter(p => p.validee).map(p => p.id), ["salade", "radis"]);
});

test("limites de la serre reprises de 00_context", () => {
  assert.equal(SERRE.hauteur_interieure_cm, 46.4);
  assert.equal(SERRE.terre_cm, 15);
  assert.equal(SERRE.eclairage, false);
  assert.deepEqual(SERRE.bacs, ["A", "B"]);
});

test("profil de la maquette : salade conseillée, tomate et basilic déconseillés", () => {
  assert.equal(statut("salade", MAQUETTE), "conseillee");
  assert.equal(statut("tomate", MAQUETTE), "deconseillee");
  assert.equal(statut("basilic", MAQUETTE), "deconseillee");
  assert.equal(statut("courgette", MAQUETTE), "impossible");
});

test("hauteur : une tomate classique est impossible, la Micro Tom tient sous le couvercle", () => {
  const e = R.evaluer(plante("tomate"), {}, ETE);
  assert.equal(e.base.niveau, 3);
  assert.equal(e.varieteConseillee, "Micro Tom (naine)");
});

test("racines : radis noir et daïkon à éviter, carotte ronde conseillée", () => {
  const radis = R.evaluer(plante("radis"), MAQUETTE, HIVER);
  assert.deepEqual(radis.aEviter.map(v => v.nom).sort(), ["Daïkon (radis japonais)", "Noir long d'hiver"].sort());
  const carotte = R.evaluer(plante("carotte"), { temperature: "tempere", temps: "plusieurs", lumiere: "sud", absences: "rarement" }, HIVER);
  assert.equal(carotte.varieteConseillee, "Ronde de Paris");
  assert.equal(carotte.statut.id, "conseillee");
});

test("temps : peu de temps déconseille les plantes à tailler et polliniser", () => {
  const peu = { temperature: "tempere", temps: "semaine", lumiere: "sud" };
  const beaucoup = { temperature: "tempere", temps: "jour", lumiere: "sud" };
  const crit = (profil) => R.evaluer(plante("fraisier"), profil, ETE).base.criteres.find(k => k.critere === "temps").niveau;
  assert.equal(crit(peu), 2);
  assert.equal(crit(beaucoup), 0);
});

test("lumière : sans éclairage, l'hiver pénalise ; une fenêtre nord déconseille le radis", () => {
  assert.equal(statut("radis", { lumiere: "nord" }, HIVER), "deconseillee");
  assert.equal(statut("radis", { lumiere: "sud" }, HIVER), "conseillee");
  const fruit = R.evaluer(plante("tomate"), { lumiere: "sud" }, HIVER).criteres.find(k => k.critere === "lumiere");
  assert.equal(fruit.niveau, 2);
  assert.match(fruit.texte, /D-05/);
});

test("température : pièce chaude déconseille radis et mâche, pièce froide déconseille le basilic", () => {
  assert.equal(statut("radis", { temperature: "chaud" }), "deconseillee");
  assert.equal(statut("mache", { temperature: "chaud" }), "deconseillee");
  const basilic = R.evaluer(plante("basilic"), { temperature: "froid" }).criteres.find(k => k.critere === "temperature");
  assert.equal(basilic.niveau, 2);
});

test("absences longues : précaution pour les récoltes à faire à temps", () => {
  const k = R.evaluer(plante("radis"), { absences: "longues" }).base.criteres.find(c => c.critere === "absences");
  assert.equal(k.niveau, 1);
  assert.equal(R.evaluer(plante("salade"), { absences: "longues" }).base.criteres.find(c => c.critere === "absences").niveau, 0);
});

test("profil vide : seules les limites de la serre comptent", () => {
  const e = R.evaluer(plante("salade"), {});
  assert.deepEqual(e.criteres.map(k => k.famille), ["serre", "serre"]);
});

test("culture : étape semis et repiquage", () => {
  const menthe = R.evaluerCulture(plante("menthe"), { etape: "semis" }, MAQUETTE, HIVER);
  assert.ok(menthe.criteres.some(k => k.critere === "etape"));
  const radis = R.evaluerCulture(plante("radis"), { etape: "en_cours", stade: "jeunes" }, MAQUETTE, HIVER);
  assert.ok(radis.criteres.some(k => k.critere === "etape" && /repiquage/.test(k.texte)));
  const salade = R.evaluerCulture(plante("salade"), { etape: "en_cours", stade: "jeunes" }, MAQUETTE, HIVER);
  assert.ok(!salade.criteres.some(k => k.critere === "etape"));
});

test("calendrier d'un semis de radis du 13/11/2026", () => {
  const cal = R.calendrier(plante("radis"), "2026-11-13");
  assert.equal(cal.leveeDebut.toISOString().slice(0, 10), "2026-11-16");
  assert.equal(cal.recolteDebut.toISOString().slice(0, 10), "2026-12-08");
  assert.equal(R.calendrier(plante("radis"), "pas une date"), null);
});

test("classement : statut d'abord, cultures validées D-31 avant les autres à égalité", () => {
  const c = R.classer(PLANTES, MAQUETTE, HIVER);
  for (let i = 1; i < c.length; i++) assert.ok(c[i - 1].niveau <= c[i].niveau);
  assert.equal(c[0].plante.id, "salade");
});

test("textes : accords et aucune mention de l'ancien nom du projet", () => {
  const tous = [];
  const profils = [MAQUETTE, { temperature: "chaud", temps: "semaine", lumiere: "nord", absences: "longues" }, { temperature: "froid", temps: "jour", lumiere: "sud", absences: "quelques_jours" }];
  for (const p of PLANTES) for (const pr of profils) for (const v of R.evaluer(p, pr, HIVER).varietes) tous.push(...v.criteres.map(k => k.texte));
  const texte = tous.join("\n") + JSON.stringify(PLANTES);
  assert.doesNotMatch(texte, /Low-Tech/i);
  assert.doesNotMatch(texte, /radis[^.]*elle/i);
  assert.doesNotMatch(texte, /undefined|NaN/);
});
