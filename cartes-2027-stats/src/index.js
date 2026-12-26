import PAGE_ADMIN from "./admin.html";

// ---------------- Réglages ----------------
const SITES = ["https://hichamakil.ma", "https://www.hichamakil.ma"]; // seules pages autorisées à envoyer des données
const JOURS_CARTES = 30;          // durée de conservation des cartes
const MOIS_STATS = 12;            // durée de conservation des statistiques
const MAX_EVENEMENTS_HEURE = 60;  // par session
const MAX_CARTES_HEURE = 10;      // par session
const MAX_CARTES = 2000;          // au total : la base gratuite est limitée à 500 Mo
const TAILLE_MAX_CARTE = 600_000; // octets
const MDP_MIN = 14;               // caractères du mot de passe admin
const FUSEAU = "Africa/Casablanca";

// ---------------- Listes blanches ----------------
const EVENEMENTS = ["page_view", "language_change", "choose_look", "generate_preview", "download_image", "export_video",
  "share_click", "share_fallback_whatsapp", "copy_link", "click_commerce_whatsapp"];
const LANGUES = ["fr", "ar", "en"];
const LOOKS = ["bleu", "noir", "blanc", "rouge", "vert", "violet"];
const FORMATS = ["post", "story"];
const SORTIES = ["", "image", "video"];
const SOURCES = ["instagram", "facebook", "whatsapp", "tiktok", "google", "share", "site", "direct", "autre"];
const APPAREILS = ["mobile", "ordinateur"];

const TABLES = [
  `CREATE TABLE IF NOT EXISTS evenements (id INTEGER PRIMARY KEY, ts INTEGER NOT NULL, jour TEXT NOT NULL, heure TEXT NOT NULL,
    action TEXT NOT NULL, session TEXT NOT NULL, visiteur TEXT NOT NULL, langue TEXT NOT NULL, look TEXT NOT NULL, format TEXT NOT NULL,
    sortie TEXT NOT NULL, source TEXT NOT NULL, appareil TEXT NOT NULL, navigateur TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS i_jour_action ON evenements (jour, action)`,
  `CREATE INDEX IF NOT EXISTS i_session ON evenements (session, ts)`,
  `CREATE TABLE IF NOT EXISTS cartes (reference TEXT PRIMARY KEY, session TEXT NOT NULL, ts INTEGER NOT NULL, jour TEXT NOT NULL, heure TEXT NOT NULL,
    langue TEXT NOT NULL, look TEXT NOT NULL, format TEXT NOT NULL, publication INTEGER NOT NULL, consentement INTEGER NOT NULL, expiration INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS images (reference TEXT PRIMARY KEY, donnees BLOB NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS essais (ip TEXT NOT NULL, ts INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS secrets (nom TEXT PRIMARY KEY, valeur TEXT NOT NULL)`,
];

let pret; // une seule fois par instance : tables et sel secret
function preparer(env) {
  return pret ??= (async () => {
    await env.DB.batch([...TABLES.map(t => env.DB.prepare(t)),
      env.DB.prepare("INSERT OR IGNORE INTO secrets VALUES ('sel', ?)").bind(crypto.randomUUID() + crypto.randomUUID())]);
    return env.DB.prepare("SELECT valeur FROM secrets WHERE nom = 'sel'").first("valeur");
  })().catch(e => { pret = undefined; throw e; });
}

export default {
  async fetch(req, env) {
    try {
      const url = new URL(req.url), route = `${req.method} ${url.pathname}`;
      if (route === "GET /sante") { await preparer(env); return json({ ok: true, motDePasse: mdpValable(env) }); }
      if (url.pathname === "/evenement" || url.pathname === "/carte") return await recevoir(req, env, url.pathname);
      if (url.pathname === "/admin" || url.pathname.startsWith("/admin/")) return await admin(req, env, url, route);
      return new Response("", { status: 404 });
    } catch (e) {
      console.error(e);
      return json({ ok: false, erreur: "serveur" }, 500);
    }
  },
  async scheduled(_, env) { await preparer(env); await purger(env); },
};

// ================= Réception =================
async function recevoir(req, env, chemin) {
  const origine = req.headers.get("Origin");
  if (!SITES.includes(origine) && !(env.SITE_DE_TEST && origine === env.SITE_DE_TEST)) return json({ ok: false, erreur: "origine" }, 403);
  const cors = { "Access-Control-Allow-Origin": origine, "Vary": "Origin" };
  if (req.method !== "POST") return new Response(null, { status: 405, headers: cors });
  if (Number(req.headers.get("Content-Length") || 0) > TAILLE_MAX_CARTE + 5000) return json({ ok: false, erreur: "taille" }, 413, cors);
  const sel = await preparer(env);
  const r = chemin === "/carte" ? await enregistrerCarte(req, env, sel) : await enregistrerEvenement(req, env, sel);
  return json(r, r.ok ? 200 : r.erreur === "limite" ? 429 : 400, cors);
}
const contexteValable = d => /^[0-9a-f]{24}$/.test(d.session) && LANGUES.includes(d.langue) && LOOKS.includes(d.look) && FORMATS.includes(d.format);

async function enregistrerEvenement(req, env, sel) {
  const texte = await req.text(); if (texte.length > 2000) return { ok: false, erreur: "taille" };
  let d; try { d = JSON.parse(texte); } catch { return { ok: false, erreur: "champs" }; }
  if (!d || !contexteValable(d) || !EVENEMENTS.includes(d.evenement) || !SORTIES.includes(d.sortie) || !SOURCES.includes(d.source) || !APPAREILS.includes(d.appareil)) return { ok: false, erreur: "champs" };
  const m = maintenant(), session = await hacher(sel, "s" + d.session);
  // l'adresse IP n'est jamais enregistrée : seulement une empreinte avec un sel secret
  const visiteur = await hacher(sel, "v" + (req.headers.get("CF-Connecting-IP") || "") + "|" + (req.headers.get("User-Agent") || ""));
  const navigateur = /^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8}){0,2}$/.test(d.navigateur) ? d.navigateur : "";
  const r = await env.DB.prepare(`INSERT INTO evenements (ts, jour, heure, action, session, visiteur, langue, look, format, sortie, source, appareil, navigateur)
    SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13 WHERE (SELECT COUNT(*) FROM evenements WHERE session = ?5 AND ts > ?1 - 3600) < ?14`)
    .bind(m.ts, m.jour, m.heure, d.evenement, session, visiteur, d.langue, d.look, d.format, d.sortie, d.source, d.appareil, navigateur, MAX_EVENEMENTS_HEURE).run();
  return r.meta.changes ? { ok: true } : { ok: false, erreur: "limite" };
}

async function enregistrerCarte(req, env, sel) {
  let f; try { f = await req.formData(); } catch { return { ok: false, erreur: "champs" }; }
  const d = Object.fromEntries(["session", "langue", "look", "format", "publication", "consentement"].map(c => [c, String(f.get(c) ?? "")]));
  if (d.consentement !== "oui") return { ok: false, erreur: "consentement" }; // jamais d'image sans accord
  const image = f.get("image");
  if (!contexteValable(d) || !image || typeof image === "string" || image.size > TAILLE_MAX_CARTE || image.size < 1000) return { ok: false, erreur: "champs" };
  const octets = await image.arrayBuffer(), debut = new Uint8Array(octets, 0, 3);
  if (debut[0] !== 0xFF || debut[1] !== 0xD8 || debut[2] !== 0xFF) return { ok: false, erreur: "image" }; // un vrai JPEG
  const m = maintenant(), session = await hacher(sel, "s" + d.session);
  const reference = [...crypto.getRandomValues(new Uint8Array(5))].map(o => o.toString(16).padStart(2, "0")).join("").toUpperCase();
  const [r] = await env.DB.batch([
    env.DB.prepare(`INSERT INTO cartes SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?3, ?10
      WHERE (SELECT COUNT(*) FROM cartes) < ?11 AND (SELECT COUNT(*) FROM cartes WHERE session = ?2 AND ts > ?3 - 3600) < ?12`)
      .bind(reference, session, m.ts, m.jour, m.heure, d.langue, d.look, d.format, d.publication === "oui" ? 1 : 0, m.ts + JOURS_CARTES * 86400, MAX_CARTES, MAX_CARTES_HEURE),
    env.DB.prepare("INSERT INTO images SELECT ?1, ?2 WHERE EXISTS (SELECT 1 FROM cartes WHERE reference = ?1)").bind(reference, octets),
  ]);
  return r.meta.changes ? { ok: true, reference } : { ok: false, erreur: "limite" };
}

// ================= Suppression automatique, chaque nuit =================
async function purger(env) {
  const m = maintenant(), limite = new Date(); limite.setMonth(limite.getMonth() - MOIS_STATS);
  await env.DB.batch([
    env.DB.prepare("DELETE FROM images WHERE reference IN (SELECT reference FROM cartes WHERE expiration <= ?)").bind(m.ts),
    env.DB.prepare("DELETE FROM cartes WHERE expiration <= ?").bind(m.ts),
    env.DB.prepare("DELETE FROM evenements WHERE jour < ?").bind(maintenant(limite).jour),
    env.DB.prepare("DELETE FROM essais WHERE ts < ?").bind(m.ts - 86400),
  ]);
}

// ================= Dashboard privé =================
const PRIVE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff" };

async function admin(req, env, url, route) {
  const sel = await preparer(env);
  if (route === "GET /admin") return new Response(PAGE_ADMIN, { headers: { ...PRIVE, "Content-Type": "text/html; charset=utf-8",
    "Content-Security-Policy": "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self'; connect-src 'self'; form-action 'none'; base-uri 'none'" } });
  if (req.method === "POST" && req.headers.get("Origin") !== url.origin) return json({ erreur: "origine" }, 403, PRIVE);
  if (route === "POST /admin/connexion") return connexion(req, env, sel);
  if (route === "POST /admin/deconnexion") return json({ ok: true }, 200, { ...PRIVE, "Set-Cookie": cookie("", 0) });
  if (!await connecte(req, env, sel)) return json({ erreur: "connexion" }, 401, PRIVE);

  const ref = url.searchParams.get("ref") || "";
  if (route === "GET /admin/donnees") return json(await donnees(env, url), 200, PRIVE);
  if (route === "GET /admin/export") return json(await exporter(env, url), 200, PRIVE);
  if (route === "GET /admin/cartes") {
    const { results } = await env.DB.prepare("SELECT reference, jour, heure, langue, look, format, publication, expiration FROM cartes WHERE expiration > ? ORDER BY ts DESC").bind(maintenant().ts).all();
    return json(results.map(c => ({ ...c, expiration: maintenant(new Date(c.expiration * 1000)).jour })), 200, PRIVE);
  }
  if (route === "GET /admin/image") {
    const image = await env.DB.prepare("SELECT donnees FROM images WHERE reference = ?").bind(ref).first("donnees");
    return image ? new Response(new Uint8Array(image), { headers: { ...PRIVE, "Content-Type": "image/jpeg" } }) : new Response("", { status: 404, headers: PRIVE });
  }
  if (route === "POST /admin/supprimer") {
    await env.DB.batch(["images", "cartes"].map(t => env.DB.prepare(`DELETE FROM ${t} WHERE reference = ?`).bind(ref)));
    return json({ ok: true }, 200, PRIVE);
  }
  if (route === "POST /admin/vider") { await env.DB.prepare("DELETE FROM evenements").run(); return json({ ok: true }, 200, PRIVE); }
  return new Response("", { status: 404, headers: PRIVE });
}

const mdpValable = env => (env.MOT_DE_PASSE_ADMIN || "").length >= MDP_MIN;
const cookie = (valeur, duree) => `__Host-admin=${valeur}; Path=/; Max-Age=${duree}; HttpOnly; Secure; SameSite=Strict`;

async function connexion(req, env, sel) {
  if (!mdpValable(env)) return json({ erreur: "configuration" }, 503, PRIVE);
  const ip = await hacher(sel, "a" + (req.headers.get("CF-Connecting-IP") || "")), { ts } = maintenant();
  const { mdp } = await req.json().catch(() => ({}));
  // l'essai est compté avant la vérification : 5 erreurs maximum en 15 minutes
  const r = await env.DB.prepare("INSERT INTO essais SELECT ?1, ?2 WHERE (SELECT COUNT(*) FROM essais WHERE ip = ?1 AND ts > ?2 - 900) < 5").bind(ip, ts).run();
  if (!r.meta.changes) return json({ erreur: "attente" }, 429, PRIVE);
  // comparaison d'empreintes en temps constant : le mot de passe n'est jamais écrit dans la base
  const [a, b] = await Promise.all([signer(sel, String(mdp ?? "")), signer(sel, env.MOT_DE_PASSE_ADMIN)]);
  if (!crypto.subtle.timingSafeEqual(a, b)) return json({ erreur: "motdepasse" }, 401, PRIVE);
  await env.DB.prepare("DELETE FROM essais WHERE ip = ?").bind(ip).run();
  const fin = String(ts + 12 * 3600);
  return json({ ok: true }, 200, { ...PRIVE, "Set-Cookie": cookie(fin + "." + hexa(await signer(sel + env.MOT_DE_PASSE_ADMIN, "admin" + fin)), 12 * 3600) });
}

async function connecte(req, env, sel) { // changer le mot de passe déconnecte tout le monde
  const m = (req.headers.get("Cookie") || "").match(/(?:^|; )__Host-admin=(\d{1,12})\.([0-9a-f]{64})(?:;|$)/);
  if (!m || !mdpValable(env) || Number(m[1]) < maintenant().ts) return false;
  const attendu = new Uint8Array(await signer(sel + env.MOT_DE_PASSE_ADMIN, "admin" + m[1])), recu = Uint8Array.from(m[2].match(/../g), h => parseInt(h, 16));
  return crypto.subtle.timingSafeEqual(attendu, recu);
}

function periode(url) {
  const lire = (nom, defaut) => { const v = url.searchParams.get(nom) || ""; return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : defaut; };
  return [lire("debut", "0000"), lire("fin", "9999")];
}

async function donnees(env, url) {
  const p = periode(url), q = (sql) => env.DB.prepare(sql).bind(...p), ou = "FROM evenements WHERE jour BETWEEN ?1 AND ?2";
  const [actions, uniques, visites, looks, sessions, langues, derniers] = await env.DB.batch([
    q(`SELECT action, COUNT(*) n ${ou} GROUP BY action`),
    q(`SELECT COUNT(DISTINCT visiteur) n ${ou}`),
    q(`SELECT jour, substr(heure, 1, 2) h, source, COUNT(*) n ${ou} AND action = 'page_view' GROUP BY 1, 2, 3`),
    q(`SELECT look, COUNT(*) n ${ou} AND action = 'download_image' GROUP BY look`),
    q(`SELECT SUM(v) visites, SUM(v AND t) visiteTel, SUM(v AND c) visiteCom, SUM(t) tel, SUM(t AND p) telPartage FROM
       (SELECT MAX(action = 'page_view') v, MAX(action = 'download_image') t, MAX(action = 'share_click') p, MAX(action = 'click_commerce_whatsapp') c ${ou} GROUP BY session)`),
    // la langue d'une session est la dernière utilisée (SQLite prend la ligne du MAX)
    q(`SELECT langue, COUNT(*) n FROM (SELECT langue, MAX(id) ${ou} GROUP BY session) GROUP BY langue`),
    q(`SELECT jour, heure, action, langue, look, source, appareil, substr(session, 1, 6) id ${ou} ORDER BY evenements.id DESC LIMIT 100`),
  ]);
  const compte = Object.fromEntries(EVENEMENTS.map(e => [e, 0])), jours = {}, sources = {}, heures = Array(24).fill(0);
  for (const a of actions.results) compte[a.action] = a.n;
  for (const v of visites.results) { jours[v.jour] = (jours[v.jour] || 0) + v.n; sources[v.source] = (sources[v.source] || 0) + v.n; heures[Number(v.h)] += v.n; }
  const s = sessions.results[0], taux = (a, b) => b ? a / b : null, objet = (r, cle) => Object.fromEntries(r.results.map(x => [x[cle], x.n]));
  return { total: Object.values(compte).reduce((a, b) => a + b, 0), compte, visiteurs: uniques.results[0].n, jours, heures, sources, looks: objet(looks, "look"), langues: objet(langues, "langue"),
    taux: { telechargement: taux(s.visiteTel, s.visites), partage: taux(s.telPartage, s.tel), commerce: taux(s.visiteCom, s.visites) },
    derniers: derniers.results.map(x => [x.jour, x.heure, x.action, x.langue, x.look, x.source, x.appareil, x.id]) };
}

async function exporter(env, url) { // par pages de 5000 lignes, le navigateur assemble le CSV
  const { results } = await env.DB.prepare(`SELECT id, jour, heure, action, session, visiteur, langue, look, format, sortie, source, appareil, navigateur
    FROM evenements WHERE id > ?3 AND jour BETWEEN ?1 AND ?2 ORDER BY id LIMIT 5000`).bind(...periode(url), Number(url.searchParams.get("apres")) || 0).all();
  return results;
}

// ================= Outils =================
const enc = new TextEncoder();
const hexa = b => [...new Uint8Array(b)].map(o => o.toString(16).padStart(2, "0")).join("");
async function signer(cle, texte) {
  const k = await crypto.subtle.importKey("raw", enc.encode(cle), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return crypto.subtle.sign("HMAC", k, enc.encode(texte));
}
const hacher = async (sel, texte) => hexa(await signer(sel, texte)).slice(0, 16);
const format = new Intl.DateTimeFormat("en-GB", { timeZone: FUSEAU, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
function maintenant(d = new Date()) {
  const p = Object.fromEntries(format.formatToParts(d).map(x => [x.type, x.value]));
  return { ts: Math.floor(d / 1000), jour: `${p.year}-${p.month}-${p.day}`, heure: `${p.hour}:${p.minute}:${p.second}` };
}
const json = (o, status = 200, headers = {}) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json", ...headers } });
