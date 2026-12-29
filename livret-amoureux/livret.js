"use strict";
/* Crée le livret PDF dans le navigateur, sans rien envoyer.
   1. Les 16 pages sont mises en page en HTML, hors écran (feuilles.css).
   2. Chaque page est redessinée dans un canvas : le résultat est le même sur tous les téléphones,
      alors que l'impression du navigateur dépend du format de papier et n'existe pas partout.
   3. Les images sont réunies dans un fichier PDF au format A5.
   Textes : _data/livret_pages.yml et _data/duo.yml. */
const $ = id => document.getElementById(id);
const el = (balise, classe, ...enfants) => { const e = document.createElement(balise); if (classe) e.className = classe; e.append(...enfants.filter(x => x != null)); return e; };

/* ===================== 1. Les pages ===================== */
function construire(c){
  const T = DUO[c.langue], L = PAGES[c.langue], M = creerMoteur(c.langue, T), { a, b } = c, t = M.aujourdhui();
  const { JOUR, remplir:dire, isoler } = M;
  const nb = n => String(n).replace(/\B(?=(\d{3})+$)/g, "\u00a0");
  const r = M.calculer(a, b), po = M.portrait(a, b), sa = M.saison(a.date), sb = M.saison(b.date);
  const ca = M.ENCRES[sa], cb = M.ENCRES[sb];
  const racine = el("div", "feuilles");
  racine.setAttribute("aria-hidden", "true"); racine.dir = T.dir; racine.lang = c.langue;
  racine.style.setProperty("--ca", ca); racine.style.setProperty("--cb", cb);
  let n = 0;
  const page = (classe, ...e) => { n++; racine.append(el("section", "p " + classe, ...e, /\bnu\b/.test(classe) ? null : el("span", "num", String(n)))); };
  const h2 = s => el("h2", "", s), chapo = s => el("p", "chapo", s), i = classe => el("i", classe);
  const tr = (d, v) => el("div", "", el("dt", "", d), el("dd", "", v));
  const vecus = d => Math.round((t - d) / JOUR);
  const cap = (d, pas) => { const k = (Math.floor(vecus(d) / pas) + 1) * pas; return { n:k, quand:new Date(+d + k * JOUR) }; };

  // 1. Couverture
  const toile = el("canvas"); toile.width = 1240; toile.height = 1364;
  M.dessinerDuo(toile.getContext("2d"), 0, 0, 1240, { ca, cb, na:a.nom, nb:b.nom, part:r.score / 100, rayon:M.rayon(r.score / 100), score:r.score });
  page("nu couv", toile, el("h1", "", L.titre), el("p", "", `${L.cree} ${T.mois_noms[t.getUTCMonth()]} ${t.getUTCFullYear()}`));
  // 2. Dédicace
  page("", h2(L.dedicace), ...(c.mot ? [el("p", "mots", c.mot)] : [chapo(L.vide), el("div", "lignes", ...Array.from({ length:11 }, () => i("")))]));
  // 3. Portrait
  page("nuit", chapo(L.portrait), el("p", "gros", po[0]), el("p", "texte", po[1]), el("div", "duo-ronds", i("rond"), i("rond")),
    el("dl", "traits", tr(T.force, po[2]), tr(T.attention, po[3])));
  // 4 et 5. Chaque personne
  const jourSemaine = d => new Intl.DateTimeFormat(M.LOCALE, { weekday:"long", timeZone:"UTC" }).format(d);
  [[a, sa, "fa"], [b, sb, "fb"]].forEach(([q, s, classe]) => {
    const k = M.chiffre(q.date), cp = cap(q.date, 1000);
    page(classe, i("rond"), el("p", "nom", q.nom), el("p", "texte", L.saisons[s]), el("p", "texte", `${L.chiffre_de} ${k}. ${L.chiffres[k - 1]}`),
      el("dl", "faits", tr(L.naissance, `${jourSemaine(q.date)} ${M.ecrireDate(q.date)}`), tr(L.vecus, dire(L.jours, { n:nb(vecus(q.date)) })),
        tr(L.prochain, `${dire(L.jours, { n:nb(cp.n) })}, ${M.ecrireDate(cp.quand)}`)));
  });
  // 6. Score
  const ecart = Math.abs(Math.round((a.date - b.date) / JOUR));
  page("", h2(L.score), el("p", "gros", r.score + "%"), el("p", "", T.paliers[r.score < 72 ? 0 : r.score < 86 ? 1 : 2]),
    el("ul", "jauges", ...r.details.map(([cle, v, note]) => { const j = el("b"); j.style.width = Math.round(v) + "%";
      return el("li", "", el("div", "", el("span", "", T.ing[cle]), el("span", "", String(Math.round(v)))), el("i", "", j), el("p", "", note)); })),
    el("p", "bas", (ecart ? dire(L.ecart, { n:nb(ecart) }) : L.ecart0) + " " + L.score_note));
  // 7. Calendrier
  const sec = M.dateSecrete(a.date, b.date), jal = M.jalon(a.date, b.date), ev = [];
  const ajout = (quand, titre, note, phare) => ev.push({ quand, titre, note, phare });
  for (const q of [a, b]){
    const cp = cap(q.date, 1000);
    ajout(M.prochain(M.rang(q.date), t), dire(L.d_anniv, { a:isoler(q.nom) }));
    ajout(cp.quand, dire(L.d_cap, { n:nb(cp.n), a:isoler(q.nom) }));
  }
  if (sec.meme) ajout(sec.quand, L.d_jumeau, L.d_jumeau_n, true);
  else {
    ajout(sec.quand, L.d_secret, L.d_secret_n, true);
    ajout(M.prochain((M.rang(sec.quand) + 182) % 365, t), L.d_contre, L.d_contre_n);
  }
  ajout(jal.quand, dire(L.d_duo, { n:nb(jal.n) }), L.d_duo_n);
  if (c.couple){
    const cp = cap(c.couple, 500);
    ajout(M.prochain(M.rang(c.couple), t), L.d_couple); ajout(cp.quand, dire(L.d_ensemble, { n:nb(cp.n) }));
  }
  ev.sort((p, q) => p.quand - q.quand);
  page("fa", h2(L.dates), chapo(L.dates_lead), el("ul", "cal", ...ev.map(e => el("li", e.phare ? "phare" : "", el("time", "", M.ecrireDate(e.quand)),
    el("div", "", el("span", "", e.titre), e.note ? el("small", "", e.note) : null)))));
  // 8 à 10. Douze mois, à partir du mois prochain
  const debut = t.getUTCMonth() + 1;
  for (let k = 0; k < 3; k++) page("", h2(k ? L.mois_suite : L.mois), el("ul", "mois", ...[0, 1, 2, 3].map(x => {
    const m = (debut + k * 4 + x) % 12, idee = L.idees[m];
    return el("li", "", el("p", "", T.mois_noms[m]), el("h3", "", idee[0]), el("p", "", idee[c.ou === "loin" ? 2 : 1]));
  })));
  // 11 à 15
  page("fb", h2(L.questions), chapo(L.questions_lead), el("ol", "qs", ...L.qs.map((q, x) => el("li", "", el("b", "", String(x + 1)), el("span", "", q)))));
  page("nuit", h2(L.messages), chapo(L.messages_lead), el("ul", "ms", ...L.ms.map(m => el("li", "", m))));
  page("", h2(L.bons), chapo(L.bons_lead), el("ul", "bs", ...L.bs.map(v => el("li", "", el("p", "", L.bon), el("h3", "", (c.ou === "loin" && v[1]) || v[0]), el("figure", "", i(""), i(""))))));
  page("fa", h2(L.semaine), chapo(L.semaine_lead), el("ul", "js", ...L.js.map((j, x) => el("li", "", i(""), el("div", "", el("b", "", dire(L.jour, { n:x + 1 })), el("span", "", j))))));
  page("", h2(L.souvenirs), chapo(L.souvenirs_lead), el("ul", "ss", ...L.ss.map(s => el("li", "", s))));
  // 16. Dos
  page("nu dos", el("div", "ronds", i(""), i("")), h2(L.fin), el("small", "", L.fin_note));
  return racine;
}

/* ===================== 2. D'une page HTML à une image ===================== */
const LARGEUR = 1240; // pixels pour 148 mm, soit environ 213 points par pouce
// Un nœud de texte, découpé selon les lignes que le navigateur a formées.
function lignes(noeud){
  const plage = document.createRange(), res = [];
  let pos = 0, ligne = null;
  for (const car of noeud.data){
    plage.setStart(noeud, pos); plage.setEnd(noeud, pos += car.length);
    if (!car.trim()) continue; // les blancs ne décident jamais d'une ligne
    const r = plage.getClientRects()[0];
    if (!r || !r.height) { if (ligne) ligne.fin = pos; continue; }
    const milieu = r.top + r.height / 2;
    if (!ligne || Math.abs(milieu - ligne.milieu) > r.height * .4) res.push(ligne = { debut:pos - car.length, milieu });
    ligne.fin = pos;
  }
  return res.map(l => { plage.setStart(noeud, l.debut); plage.setEnd(noeud, l.fin); return { texte:noeud.data.slice(l.debut, l.fin).replace(/\s*\n\s*/g, " "), r:plage.getBoundingClientRect() }; });
}
function peindre(ctx, e, ox, oy, k){
  const st = getComputedStyle(e), b = e.getBoundingClientRect(), x = b.left - ox, y = b.top - oy;
  const rayon = st.borderTopLeftRadius.endsWith("%") ? b.width * parseFloat(st.borderTopLeftRadius) / 100 : parseFloat(st.borderTopLeftRadius) || 0;
  const forme = (m = 0) => { // rectangle, coins ronds ou cercle
    const l = b.width - 2 * m, h = b.height - 2 * m, r = Math.min(Math.max(0, rayon - m), l / 2, h / 2);
    ctx.beginPath(); ctx.moveTo(x + m + r, y + m);
    for (const [x1, y1, x2, y2] of [[l, 0, l, h], [l, h, 0, h], [0, h, 0, 0], [0, 0, l, 0]]) ctx.arcTo(x + m + x1, y + m + y1, x + m + x2, y + m + y2, r);
    ctx.closePath();
  };
  if (!/^(transparent|rgba\(.*, 0\))$/.test(st.backgroundColor)){
    ctx.globalCompositeOperation = st.mixBlendMode === "multiply" ? "multiply" : "source-over";
    ctx.fillStyle = st.backgroundColor; forme(); ctx.fill(); ctx.globalCompositeOperation = "source-over";
  }
  const cotes = ["Top", "Right", "Bottom", "Left"].map(c => ({ w:st[`border${c}Style`] === "none" ? 0 : parseFloat(st[`border${c}Width`]), s:st[`border${c}Style`], c:st[`border${c}Color`] }));
  const trait = c => { ctx.lineWidth = c.w; ctx.strokeStyle = c.c; ctx.setLineDash(c.s === "dashed" ? [c.w * 4, c.w * 3] : []); };
  if (rayon && cotes[0].w){ trait(cotes[0]); forme(cotes[0].w / 2); ctx.stroke(); }
  else cotes.forEach((c, i) => {
    if (!c.w) return;
    const m = c.w / 2, [x1, y1, x2, y2] = [[0, m, b.width, m], [b.width - m, 0, b.width - m, b.height], [0, b.height - m, b.width, b.height - m], [m, 0, m, b.height]][i];
    trait(c); ctx.beginPath(); ctx.moveTo(x + x1, y + y1); ctx.lineTo(x + x2, y + y2); ctx.stroke();
  });
  ctx.setLineDash([]);
  if (e.tagName === "CANVAS") return ctx.drawImage(e, x, y, b.width, b.height);
  // Un groupe isolé est peint à part : ses ronds se mélangent entre eux, pas avec le fond.
  let cible = ctx;
  if (st.isolation === "isolate"){
    const c = document.createElement("canvas"); c.width = ctx.canvas.width; c.height = ctx.canvas.height;
    cible = c.getContext("2d"); cible.scale(k, k);
  }
  for (const f of e.childNodes){
    if (f.nodeType === 1) peindre(cible, f, ox, oy, k);
    else if (f.nodeType === 3){
      cible.font = `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`; cible.fillStyle = st.color;
      cible.direction = st.direction; cible.textAlign = "left"; cible.textBaseline = "alphabetic";
      const m = cible.measureText("A"), haut = m.fontBoundingBoxAscent, bas = m.fontBoundingBoxDescent;
      for (const { texte, r } of lignes(f)) cible.fillText(texte, r.left - ox, r.top - oy + (r.height - haut - bas) / 2 + haut);
    }
  }
  if (cible !== ctx){ ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(cible.canvas, 0, 0); ctx.restore(); }
}
async function enImages(racine, avance){
  const pages = [...racine.children], images = [], c = document.createElement("canvas");
  c.width = LARGEUR; c.height = Math.round(LARGEUR * 210 / 148);
  const ctx = c.getContext("2d", { alpha:false });
  for (const p of pages){
    avance(images.length + 1);
    await new Promise(ok => setTimeout(ok)); // laisse l'écran se mettre à jour
    const b = p.getBoundingClientRect(), k = LARGEUR / b.width;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    peindre(ctx, p, b.left, b.top, k);
    images.push(imageDe(c, "image/jpeg", .88));
  }
  return { images, l:c.width, h:c.height };
}

/* ===================== 3. Le fichier PDF ===================== */
async function enPdf({ images, l, h }, titre){
  const parts = [], places = [], octets = s => new TextEncoder().encode(s);
  let taille = 0;
  const ajouter = x => { const o = typeof x === "string" ? octets(x) : x; parts.push(o); taille += o.length; };
  const objet = (n, ...contenu) => { places[n] = taille; ajouter(`${n} 0 obj\n`); contenu.forEach(ajouter); ajouter("\nendobj\n"); };
  const L = (148 / 25.4 * 72).toFixed(2), H = (210 / 25.4 * 72).toFixed(2), N = images.length;
  const hexa = "FEFF" + [...Array(titre.length).keys()].map(i => titre.charCodeAt(i).toString(16).padStart(4, "0")).join("").toUpperCase();
  ajouter("%PDF-1.4\n"); ajouter(new Uint8Array([37, 226, 227, 207, 211, 10]));
  objet(1, "<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /DisplayDocTitle true >> >>");
  objet(2, `<< /Type /Pages /Count ${N} /Kids [${images.map((_, i) => `${4 + 3 * i} 0 R`).join(" ")}] >>`);
  objet(3, `<< /Title <${hexa}> /Creator (hichamakil.ma) >>`);
  for (let i = 0; i < N; i++){
    const n = 4 + 3 * i, jpeg = new Uint8Array(await images[i].arrayBuffer()), dessin = `q ${L} 0 0 ${H} 0 0 cm /I Do Q`;
    objet(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${L} ${H}] /Resources << /XObject << /I ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R >>`);
    objet(n + 1, `<< /Length ${dessin.length} >>\nstream\n${dessin}\nendstream`);
    objet(n + 2, `<< /Type /XObject /Subtype /Image /Width ${l} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`, jpeg, "\nendstream");
  }
  const debut = taille, total = 4 + 3 * N;
  ajouter(`xref\n0 ${total}\n0000000000 65535 f \n` + places.slice(1).map(p => String(p).padStart(10, "0") + " 00000 n \n").join(""));
  ajouter(`trailer\n<< /Size ${total} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${debut}\n%%EOF\n`);
  return new Blob(parts, { type:"application/pdf" });
}

/* ===================== Formulaire ===================== */
const { lireDate, age, MAJEUR, remplir } = creerMoteur(LANGUE, DUO[LANGUE]);
const chiffresLatins = s => s.trim().replace(/[٠-٩]/g, c => c.charCodeAt(0) - 1632);
const champs = k => ["jour-", "mois-", "annee-"].map(c => $(c + k));
const dateDe = k => lireDate(...champs(k).map(c => chiffresLatins(c.value)));
function verifier(k){ // renvoie le premier champ à corriger
  const nom = $("nom-" + k), d = dateDe(k), vide = champs(k).every(c => !c.value.trim());
  const errNom = nom && !nom.value.trim(), errDate = !nom && vide ? "" : !d ? E.date : nom && age(d) < MAJEUR ? E.age : "";
  $("err-" + k).textContent = [errNom ? E.prenom : "", errDate].filter(Boolean).join(" ");
  if (nom) nom.setAttribute("aria-invalid", !!errNom);
  for (const c of champs(k)) c.setAttribute("aria-invalid", !!errDate);
  return errNom ? nom : errDate ? $("jour-" + k) : null;
}
let fichier = null, adresses = [];
function montrer(images, pdf){
  adresses.forEach(u => URL.revokeObjectURL(u));
  const adresse = b => { const u = URL.createObjectURL(b); adresses.push(u); return u; };
  adresses = [];
  $("mes-pages").replaceChildren(...images.map(b => { const i = el("img"); i.width = 1240; i.height = 1759; i.loading = "lazy"; i.alt = ""; i.src = adresse(b); return el("li", "", i); }));
  $("telecharger").href = adresse(pdf);
  fichier = new File([pdf], C.fichier, { type:"application/pdf" });
  $("partager").hidden = !(navigator.canShare && navigator.canShare({ files:[fichier] }));
  $("pret").hidden = false; $("pret-titre").focus({ preventScroll:true });
  $("pret").scrollIntoView({ behavior:matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}
$("creation").addEventListener("submit", async e => {
  e.preventDefault();
  const faute = ["a", "b", "couple"].map(verifier).find(Boolean);
  if (faute) return faute.focus();
  const personne = k => ({ nom:$("nom-" + k).value.trim().replace(/\s+/g, " "), date:dateDe(k) });
  const c = { a:personne("a"), b:personne("b"), couple:dateDe("couple"), mot:$("mot").value.trim(), ou:$("ou").value, langue:$("langue").value };
  let feuilles;
  $("lancer").disabled = true; $("pret").hidden = true;
  try {
    // Le texte témoin charge aussi la police de l'autre alphabet, si un prénom ou la dédicace en a besoin.
    const temoin = "Aé0%" + (c.langue === "ar" ? "أبي" : "") + c.a.nom + c.b.nom + c.mot;
    // Réseau trop lent : au bout de 12 secondes, le livret se fait avec les polices du téléphone.
    $("etat").textContent = remplir(C.en_cours, { n:1 });
    await Promise.race([Promise.allSettled(["400 20px Lalezar", "350 20px Readex", "600 20px Readex"].map(f => document.fonts.load(f, temoin))), new Promise(ok => setTimeout(ok, 12e3))]);
    document.body.append(feuilles = construire(c));
    const rendu = await enImages(feuilles, n => { $("etat").textContent = remplir(C.en_cours, { n }); });
    montrer(rendu.images, await enPdf(rendu, `${PAGES[c.langue].titre} : ${c.a.nom} & ${c.b.nom}`));
    $("etat").textContent = "";
  } catch (x){ console.error(x); $("etat").textContent = C.erreur; }
  finally { feuilles?.remove(); $("lancer").disabled = false; }
});
$("partager").addEventListener("click", () => navigator.share({ files:[fichier] }).catch(() => {}));
// Une modification rend l'ancien fichier faux : on le retire.
$("creation").addEventListener("input", () => { $("pret").hidden = true; });
// Prénoms et dates déjà tapés sur la page de compatibilité, dans ce même onglet.
try {
  const { v } = JSON.parse(sessionStorage.getItem("duo"));
  ["a", "b"].forEach((k, i) => [$("nom-" + k), ...champs(k)].forEach((c, j) => { c.value = v[i][j]; }));
} catch {}
