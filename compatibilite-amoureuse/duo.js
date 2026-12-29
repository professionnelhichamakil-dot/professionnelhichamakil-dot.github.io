"use strict";
/* Compatibilité amoureuse. Tout se passe dans le navigateur : aucun envoi de données.
   Les textes viennent de _data/duo.yml (variable T, fournie par _includes/duo.html). */
const $ = id => document.getElementById(id);
const { JOUR, ENCRES, PAPIER, ENCRE, MAJEUR, remplir, isoler, date, lireDate, age, saison, dateSecrete, jalon, ecrireDate, dans, calculer, portrait, ecrire, dessinerDuo, rayon } =
  creerMoteur(LANGUE, T); // moteur.js

/* ===================== Scène ===================== */
const scene = $("scene"), etat = { ca:ENCRES.p, cb:ENCRES.e, na:"", nb:"", part:.12, rayon:.3, score:null };
function peindre(){
  const l = scene.clientWidth, dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (!l) return;
  scene.width = l * dpr; scene.height = l * 1.1 * dpr;
  const ctx = scene.getContext("2d");
  ctx.fillStyle = PAPIER; ctx.fillRect(0, 0, scene.width, scene.height);
  dessinerDuo(ctx, 0, 0, scene.width, etat);
}
let animation = 0;
function rapprocher(score){
  cancelAnimationFrame(animation);
  const fin = () => { Object.assign(etat, { part:score / 100, rayon:rayon(score / 100), score }); peindre(); };
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return fin();
  const depart = performance.now(), p0 = .12;
  (function pas(t){
    const u = Math.min(1, Math.max(0, (t - depart) / 1300)), v = 1 - Math.pow(1 - u, 3);
    if (u >= 1) return fin();
    etat.part = p0 + (score / 100 - p0) * v; etat.rayon = .3 + (rayon(score / 100) - .3) * v; etat.score = Math.round(etat.part * 100);
    peindre(); animation = requestAnimationFrame(pas);
  })(depart);
}

/* Image à partager, 1080 x 1920. Elle ne contient pas les dates de naissance. */
async function creerImage(r){
  const police = [...new Set(["Lalezar", "Readex"])].map(f => document.fonts.load(`40px ${f}`, r.a.nom + r.b.nom + r.portrait[0] + "0%"));
  await Promise.all(police).catch(() => {});
  const c = document.createElement("canvas"); c.width = 1080; c.height = 1920;
  const x = c.getContext("2d");
  x.fillStyle = PAPIER; x.fillRect(0, 0, 1080, 1920);
  dessinerDuo(x, 100, 170, 880, { ...etat, part:r.score / 100, rayon:rayon(r.score / 100), score:r.score, na:r.a.nom, nb:r.b.nom });
  x.direction = T.dir; x.fillStyle = ENCRE;
  ecrire(x, r.portrait[0], 540, 1370, 136, 900);
  x.fillStyle = ENCRE; x.fillRect(0, 1480, 1080, 440);
  x.fillStyle = "#fff"; x.textAlign = "center";
  x.font = "500 42px Readex, sans-serif"; x.fillText(T.secrete, 540, 1580);
  ecrire(x, ecrireDate(r.secrete.quand), 540, 1680, 88, 900);
  x.direction = "ltr"; x.font = "500 36px Readex, sans-serif";
  x.fillText("hichamakil.ma/compatibilite-amoureuse", 540, 1812);
  return imageDe(c, "image/png");
}

/* ===================== Formulaire ===================== */
const champs = k => ({ nom:$("nom-" + k), jour:$("jour-" + k), mois:$("mois-" + k), annee:$("annee-" + k) });
const F = { a:champs("a"), b:champs("b") };
const chiffresLatins = s => s.trim().replace(/[٠-٩]/g, c => c.charCodeAt(0) - 1632);
function lire(k){
  const f = F[k];
  return { nom:f.nom.value.trim().replace(/\s+/g, " "), date:lireDate(chiffresLatins(f.jour.value), f.mois.value, chiffresLatins(f.annee.value)) };
}
function verifier(k){
  const f = F[k], p = lire(k), mineur = p.date && age(p.date) < MAJEUR;
  const erreurDate = !p.date ? T.err_date : mineur ? T.err_age : "";
  $("err-" + k).textContent = [p.nom ? "" : T.err_prenom, erreurDate].filter(Boolean).join(" ");
  f.nom.setAttribute("aria-invalid", !p.nom);
  for (const c of [f.jour, f.mois, f.annee]) c.setAttribute("aria-invalid", !!erreurDate);
  return !p.nom ? f.nom : erreurDate ? f.jour : null;
}
function rafraichir(){ // les ronds prennent la couleur de la saison dès que la date est complète
  for (const k of ["a", "b"]){
    const p = lire(k), couleur = p.date ? ENCRES[saison(p.date)] : k === "a" ? ENCRES.p : ENCRES.e;
    etat["c" + k] = couleur; etat["n" + k] = p.nom;
    document.documentElement.style.setProperty("--encre-" + k, couleur);
  }
  if (etat.score == null) peindre();
  // Un prénom arabe sur la page française (ou l'inverse) charge sa police à la demande.
  document.fonts.load("40px Lalezar", etat.na + etat.nb).then(f => { if (f.length) peindre(); }, () => {});
}
// Gardé dans cet onglet seulement, pour ne rien retaper en changeant de langue.
function memoriser(resultat){
  try { sessionStorage.setItem("duo", JSON.stringify({ resultat, v:["a", "b"].map(k => Object.values(F[k]).map(c => c.value)) })); } catch {}
}
function restaurer(){
  try {
    const m = JSON.parse(sessionStorage.getItem("duo"));
    ["a", "b"].forEach((k, i) => Object.values(F[k]).forEach((c, j) => { c.value = m.v[i][j]; }));
    return m.resultat;
  } catch { return false; }
}

/* ===================== Résultat ===================== */
let R = null, image = null, adresseIcs = "", ou = "pres";
const position = {};
function reveler(a, b, anime = true){
  const c = calculer(a, b);
  const moi = R = { a, b, ...c, portrait:portrait(a, b), secrete:dateSecrete(a.date, b.date), jalon:jalon(a.date, b.date) };
  $("palier").textContent = T.paliers[c.score < 72 ? 0 : c.score < 86 ? 1 : 2];
  $("duo-nom").textContent = R.portrait[0]; $("duo-texte").textContent = R.portrait[1];
  $("duo-force").textContent = R.portrait[2]; $("duo-attention").textContent = R.portrait[3];
  scene.removeAttribute("aria-hidden"); scene.setAttribute("role", "img");
  scene.setAttribute("aria-label", remplir(T.aria_score, { a:isoler(a.nom), b:isoler(b.nom), s:c.score }));

  $("secrete-date").textContent = ecrireDate(R.secrete.quand); $("secrete-dans").textContent = dans(R.secrete.quand);
  $("secrete-texte").textContent = R.secrete.meme ? T.secrete_meme : T.secrete_texte;
  const n = R.jalon.n / 1000 + (LANGUE === "en" ? "," : "\u00a0") + "000"; // toujours un millier rond
  $("jalon-titre").textContent = remplir(T.jalon, { n }); $("jalon-texte").textContent = remplir(T.jalon_texte, { n });
  $("jalon-date").textContent = ecrireDate(R.jalon.quand); $("jalon-dans").textContent = dans(R.jalon.quand);
  URL.revokeObjectURL(adresseIcs);
  $("agenda").href = adresseIcs = URL.createObjectURL(new Blob([agenda(R.secrete.quand)], { type:"text/calendar" }));

  $("ingredients").replaceChildren(...c.details.map(([cle, valeur, note]) => {
    const li = document.createElement("li"), ligne = document.createElement("div"), jauge = document.createElement("div"), p = document.createElement("p");
    ligne.className = "ligne"; jauge.className = "jauge";
    const nom = document.createElement("span"), v = document.createElement("span"), i = document.createElement("i");
    nom.textContent = T.ing[cle]; v.textContent = Math.round(valeur); i.style.width = Math.round(valeur) + "%"; p.textContent = note;
    ligne.append(nom, v); jauge.append(i); li.append(ligne, jauge, p); return li;
  }));
  for (const cat of Object.keys(T.idees)) position[cat] = c.graine >>> 4;
  afficherIdees();

  $("form").hidden = true; $("resultat").hidden = false; $("page").classList.add("revele"); $("info").textContent = "";
  memoriser(true);
  if (anime){ scrollTo(0, 0); $("duo-nom").focus({ preventScroll:true }); rapprocher(c.score); }
  else { Object.assign(etat, { part:c.score / 100, rayon:rayon(c.score / 100), score:c.score }); peindre(); }
  image = null; creerImage(R).then(b => { if (R === moi) image = b; }, () => {});
}
function agenda(d){
  const j = x => x.toISOString().slice(0, 10).replace(/-/g, "");
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//hichamakil.ma//Duo//FR", "BEGIN:VEVENT", `UID:duo-${j(d)}-${R.graine}@hichamakil.ma`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, "")}`, `DTSTART;VALUE=DATE:${j(d)}`, `DTEND;VALUE=DATE:${j(new Date(+d + JOUR))}`,
    "RRULE:FREQ=YEARLY", `SUMMARY:${T.agenda_titre}`, "END:VEVENT", "END:VCALENDAR", ""].join("\r\n");
}
const liste = cat => T.idees[cat].partout || T.idees[cat][ou];
const valeurs = nom => ({ a:R.a.nom, b:nom, s:R.score, r:100 - R.score });
function afficherIdees(seule){
  for (const el of document.querySelectorAll(".idee")){
    const cat = el.dataset.cat;
    if (seule && seule !== cat) continue;
    const l = liste(cat), idee = l[position[cat] % l.length], texte = idee[idee.length - 1];
    el.querySelector(".idee-titre").textContent = idee.length > 1 ? idee[0] : "";
    el.querySelector(".idee-texte").textContent = remplir(texte, valeurs(isoler(R.b.nom)));
    const wa = el.querySelector(".wa");
    if (wa) wa.href = "https://wa.me/?text=" + encodeURIComponent(remplir(texte, valeurs(R.b.nom)));
  }
}
function telecharger(blob){
  const a = document.createElement("a"), u = URL.createObjectURL(blob);
  a.href = u; a.download = "duo.png"; a.click(); setTimeout(() => URL.revokeObjectURL(u), 2e4);
  $("info").textContent = T.enregistre;
}
async function avecImage(bouton, suite){
  bouton.disabled = true;
  try { await suite(image ||= await creerImage(R)); }
  catch (e){ if (e.name !== "AbortError") $("info").textContent = T.image_erreur; }
  finally { bouton.disabled = false; }
}

/* ===================== Branchements ===================== */
$("form").addEventListener("input", rafraichir);
$("form").addEventListener("submit", e => {
  e.preventDefault();
  const faute = [verifier("a"), verifier("b")].find(Boolean);
  if (faute) return faute.focus();
  reveler(lire("a"), lire("b"));
});
$("recommencer").addEventListener("click", () => {
  cancelAnimationFrame(animation); R = null;
  for (const c of Object.values(F.b)) c.value = "";
  $("form").hidden = false; $("resultat").hidden = true; $("page").classList.remove("revele");
  scene.setAttribute("aria-hidden", "true"); scene.removeAttribute("role"); scene.removeAttribute("aria-label");
  Object.assign(etat, { part:.12, rayon:.3, score:null });
  memoriser(false); rafraichir(); scrollTo(0, 0); F.b.nom.focus({ preventScroll:true });
});
$("partager").addEventListener("click", e => avecImage(e.currentTarget, async blob => {
  const files = [new File([blob], "duo.png", { type:"image/png" })], text = T.partage_texte + " " + ADRESSE;
  if (navigator.canShare && navigator.canShare({ files })) await navigator.share({ files, text });
  else telecharger(blob);
}));
$("enregistrer").addEventListener("click", e => avecImage(e.currentTarget, async blob => telecharger(blob)));
document.querySelector(".idees").addEventListener("click", async e => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.ou){
    ou = b.dataset.ou;
    for (const x of document.querySelectorAll("[data-ou]")) x.setAttribute("aria-pressed", x === b);
    return afficherIdees();
  }
  const el = b.closest(".idee"), cat = el.dataset.cat;
  if (b.classList.contains("encore")){ position[cat]++; afficherIdees(cat); }
  if (b.classList.contains("copier")){
    try { await navigator.clipboard.writeText(el.querySelector(".idee-texte").textContent.replace(/[\u2068\u2069]/g, "")); b.textContent = T.copie; setTimeout(() => { b.textContent = T.copier; }, 1800); } catch {}
  }
});
for (const a of document.querySelectorAll(".langues a")) a.addEventListener("click", () => memoriser(!!R));
addEventListener("resize", peindre);
document.fonts.ready.then(peindre);

const dejaVu = restaurer();
rafraichir();
if (dejaVu && lire("a").nom && lire("b").nom && lire("a").date && lire("b").date) reveler(lire("a"), lire("b"), false);
