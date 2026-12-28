"use strict";
/* Compatibilité amoureuse. Tout se passe dans le navigateur : aucun envoi de données.
   Les textes viennent de _data/duo.yml (variable T, fournie par _includes/duo.html). */
const $ = id => document.getElementById(id);
const JOUR = 864e5, TAU = Math.PI * 2;
const ENCRES = { h:"#5AA0FF", p:"#FF8DB4", e:"#FFC629", a:"#F2542D" };
const PAPIER = "#F6F3FA", ENCRE = "#1F1637";
const MAJEUR = 18;
const remplir = (texte, valeurs) => texte.replace(/\{(\w)\}/g, (m, c) => c in valeurs ? valeurs[c] : m);
const isoler = nom => "\u2068" + nom + "\u2069"; // un prénom arabe dans une phrase française, et l'inverse

/* ===================== Dates ===================== */
const date = (a, m, j) => new Date(Date.UTC(a, m - 1, j));
function aujourdhui(){ const d = new Date(); return date(d.getFullYear(), d.getMonth() + 1, d.getDate()); }
function lireDate(j, m, a){
  if (!/^\d{1,2}$/.test(j) || !/^\d{1,2}$/.test(m) || !/^\d{4}$/.test(a)) return null;
  const d = date(+a, +m, +j), t = aujourdhui();
  return d.getUTCDate() === +j && d.getUTCMonth() + 1 === +m && d <= t && t.getUTCFullYear() - a <= 120 ? d : null;
}
function age(d, t = aujourdhui()){
  const passe = [t.getUTCMonth() - d.getUTCMonth(), t.getUTCDate() - d.getUTCDate()];
  return t.getUTCFullYear() - d.getUTCFullYear() - (passe[0] < 0 || (passe[0] === 0 && passe[1] < 0) ? 1 : 0);
}
function saison(d){
  const n = (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
  return n < 320 || n >= 1221 ? "h" : n < 621 ? "p" : n < 923 ? "e" : "a";
}
// Rang du jour dans une année de 365 jours ; le 29 février compte comme le 28.
function rang(d){
  const m = d.getUTCMonth(), j = m === 1 ? Math.min(28, d.getUTCDate()) : d.getUTCDate();
  return Math.round((Date.UTC(2001, m, j) - Date.UTC(2001, 0, 1)) / JOUR);
}
function prochain(r, t){ // prochaine fois que ce jour revient, aujourd'hui compris
  const m = new Date(Date.UTC(2001, 0, 1 + r));
  const d = date(t.getUTCFullYear(), m.getUTCMonth() + 1, m.getUTCDate());
  return d < t ? date(t.getUTCFullYear() + 1, m.getUTCMonth() + 1, m.getUTCDate()) : d;
}
function dateSecrete(d1, d2, t = aujourdhui()){
  const [x, y] = [rang(d1), rang(d2)].sort((p, q) => p - q), ecart = y - x;
  if (!ecart) return { quand:prochain((x + 182) % 365, t), meme:true };
  const milieu = ecart <= 182 ? x + Math.floor(ecart / 2) : (y + Math.floor((365 - ecart) / 2)) % 365;
  return { quand:prochain(milieu, t), meme:false };
}
function jalon(d1, d2, t = aujourdhui()){ // prochain millier de jours vécus, en additionnant les deux vies
  const vecus = d => (d - d1) / JOUR + (d - d2) / JOUR;
  const n = Math.ceil(Math.max(vecus(t), 1) / 1000) * 1000;
  return { n, quand:new Date(+t + Math.ceil((n - vecus(t)) / 2) * JOUR) };
}
function ecrireDate(d){
  const j = d.getUTCDate();
  return `${LANGUE === "fr" && j === 1 ? "1er" : j} ${T.mois_noms[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
const LOCALE = { fr:"fr", ar:"ar-MA-u-nu-latn", en:"en-GB" }[LANGUE];
const dans = d => new Intl.RelativeTimeFormat(LOCALE, { numeric:"auto" }).format(Math.round((d - aujourdhui()) / JOUR), "day");

/* ===================== Score ===================== */
function lettres(nom){
  return nom.normalize("NFD").replace(/\p{M}/gu, "").toUpperCase()
    .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/[^\p{L}]/gu, "");
}
const enArabe = s => /\p{Script=Arabic}/u.test(s);
function empreinte(s){ let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); return (h ^ h >>> 13) >>> 0; }
function chiffre(d){
  let n = [...d.toISOString().slice(0, 10).replace(/-/g, "")].reduce((s, c) => s + +c, 0);
  while (n > 9) n = [...String(n)].reduce((s, c) => s + +c, 0);
  return n;
}
/* Le résultat ne dépend pas de l'ordre des deux personnes. */
function calculer(a, b){
  const la = [...lettres(a.nom)], lb = [...lettres(b.nom)];
  const cle = [a, b].map(p => (lettres(p.nom) || p.nom) + p.date.toISOString().slice(0, 10)).sort().join("|");
  const graine = empreinte(cle);
  // Prénoms : lettres communes, puis longueurs proches
  const reste = [...lb], communes = la.filter(c => { const i = reste.indexOf(c); return i >= 0 && reste.splice(i, 1); });
  const alphabets = la.length && lb.length && enArabe(la.join("")) !== enArabe(lb.join(""));
  const long = Math.max(la.length, lb.length);
  const noms = !long || alphabets ? 80 :
    45 + 55 * (.7 * Math.min(1, 2.6 * communes.length / (la.length + lb.length)) + .3 * Math.min(la.length, lb.length) / long);
  // Saisons : jours proches, ou face à face sur le cercle de l'année
  const saisons = 60 + 38 * Math.abs(Math.cos(TAU * (rang(a.date) - rang(b.date)) / 365));
  // Chiffres : somme des chiffres de chaque date, réduite de 1 à 9
  const ca = chiffre(a.date), cb = chiffre(b.date), chiffres = 97 - 5 * Math.abs(ca - cb);
  const hasard = 52 + graine % 48;
  const score = Math.round(.3 * noms + .25 * saisons + .2 * chiffres + .25 * hasard);
  const uniques = [...new Set(communes)].sort();
  return { graine, score, details:[
    ["noms", noms, alphabets ? T.noms_alphabets : uniques.length ? remplir(T.noms_communes, { l:uniques.join(LANGUE === "ar" ? "، " : ", ") }) : T.noms_aucune],
    ["saisons", saisons, remplir(T.saisons_note, { x:T.saisons[saison(a.date)], y:LANGUE === "fr" ? T.saisons[saison(b.date)].toLowerCase() : T.saisons[saison(b.date)] })],
    ["chiffres", chiffres, remplir(T.chiffres_note, { x:ca, y:cb })],
    ["hasard", hasard, T.hasard_note]
  ] };
}
function portrait(a, b){
  const x = saison(a.date), y = saison(b.date);
  return T.portraits[x + y] || T.portraits[y + x];
}

/* ===================== Dessin : deux encres superposées ===================== */
const rvb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
function contraste(c1, c2){ // encre foncée ou blanc, selon le mélange des deux couleurs
  const [r, v, b] = rvb(c1).map((x, i) => Math.pow(x * rvb(c2)[i] / 65025, 2.2));
  return .2126 * r + .7152 * v + .0722 * b > .19 ? ENCRE : "#fff";
}
let grain;
function trous(){ // grain d'impression : petits manques dans l'encre
  if (grain) return grain;
  grain = document.createElement("canvas"); grain.width = grain.height = 220;
  const x = grain.getContext("2d");
  let g = 7; const h = () => (g = Math.imul(g, 48271) % 2147483647 + 0, Math.abs(g) / 2147483647);
  for (let i = 0; i < 2600; i++){ x.fillStyle = `rgba(0,0,0,${.15 + h() * .5})`; const t = .5 + h() * 1.1; x.fillRect(h() * 220, h() * 220, t, t); }
  return grain;
}
let tampon;
function rond(ctx, x, y, r, couleur){
  const c = tampon ||= document.createElement("canvas"), t = Math.ceil(r * 2);
  c.width = c.height = t;
  const k = c.getContext("2d");
  k.fillStyle = couleur; k.beginPath(); k.arc(r, r, r, 0, TAU); k.fill();
  k.globalCompositeOperation = "destination-out"; k.fillStyle = k.createPattern(trous(), "repeat"); k.fillRect(0, 0, t, t);
  ctx.globalCompositeOperation = "multiply"; ctx.drawImage(c, x - r, y - r); ctx.globalCompositeOperation = "source-over";
}
function ecrire(ctx, texte, x, y, taille, max, alignement = "center"){
  ctx.textAlign = alignement; ctx.textBaseline = "alphabetic";
  do ctx.font = `${taille}px Lalezar, Readex, sans-serif`; while (ctx.measureText(texte).width > max && (taille *= .94) > 8);
  ctx.fillText(texte, x, y);
  return taille;
}
/* Le recouvrement des deux ronds est exactement le score : à 80 %, l'écart
   entre les centres vaut 20 % du diamètre. */
function dessinerDuo(ctx, x0, y0, l, e){
  const sens = T.dir === "rtl" ? -1 : 1, h = l * 1.1, R = l * e.rayon;
  const d = R * (1 - e.part) / Math.SQRT2, cx = x0 + l / 2, cy = y0 + h / 2;
  rond(ctx, cx - sens * d, cy - d, R, e.ca);
  rond(ctx, cx + sens * d, cy + d, R, e.cb);
  ctx.fillStyle = ENCRE;
  const debut = sens > 0 ? "left" : "right", fin = sens > 0 ? "right" : "left";
  const bordA = sens > 0 ? x0 : x0 + l, bordB = sens > 0 ? x0 + l : x0;
  ctx.direction = "ltr";
  if (e.na) ecrire(ctx, e.na, bordA, y0 + l * .085, l * .105, l * .8, debut);
  if (e.nb) ecrire(ctx, e.nb, bordB, y0 + h - l * .045, l * .105, l * .8, fin);
  if (e.score != null){
    ctx.fillStyle = contraste(e.ca, e.cb);
    const t = Math.min(1.12 * e.part * R, l * .32);
    ecrire(ctx, e.score + "%", cx, cy + t * .33, t, l);
  }
}
const rayon = part => Math.min(.34, .25 + .12 * part); // les prénoms gardent leur place quand les ronds s'écartent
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
  return new Promise((ok, non) => c.toBlob(b => b ? ok(b) : non(new Error("image")), "image/png"));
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
