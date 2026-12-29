"use strict";
/* Calcul et dessin du duo, partagés par la page de compatibilité (duo.js)
   et par le livret PDF (livret-amoureux/livret.js). T : textes de _data/duo.yml. */
// toDataURL et non toBlob : quand le téléphone est chargé, toBlob peut ne jamais répondre.
function imageDe(canvas, type, qualite){
  const [tete, corps] = canvas.toDataURL(type, qualite).split(",");
  if (!corps || !tete.includes(type)) throw new Error("image");
  return new Blob([Uint8Array.from(atob(corps), o => o.charCodeAt(0))], { type });
}
function creerMoteur(LANGUE, T){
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
return { JOUR, ENCRES, PAPIER, ENCRE, MAJEUR, LOCALE, remplir, isoler, date, aujourdhui, lireDate, age, saison, rang, prochain, dateSecrete, jalon, ecrireDate, dans, chiffre, calculer, portrait, ecrire, dessinerDuo, rayon };
}
